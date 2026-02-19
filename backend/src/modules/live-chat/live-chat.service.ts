import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { LiveChatRoom, LiveChatRoomType } from './live-chat-room.entity';
import { LiveChatMessage } from './live-chat-message.entity';
import { User, UserRole } from '../user/user.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { Course } from '../course/course.entity';

@Injectable()
export class LiveChatService {
  constructor(
    @InjectRepository(LiveChatRoom)
    private readonly roomRepo: Repository<LiveChatRoom>,
    @InjectRepository(LiveChatMessage)
    private readonly messageRepo: Repository<LiveChatMessage>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepo: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courseRepo: Repository<Course>,
  ) {}

  /**
   * Validate that the room type is allowed for the given roles.
   */
  private validateRoomType(
    userRole: string,
    targetRole: string,
    type: LiveChatRoomType,
  ): void {
    const allowed: Record<LiveChatRoomType, [string, string][]> = {
      [LiveChatRoomType.ADMIN_INSTRUCTOR]: [
        ['admin', 'instructor'],
        ['super_admin', 'instructor'],
        ['instructor', 'admin'],
        ['instructor', 'super_admin'],
      ],
      [LiveChatRoomType.ADMIN_STUDENT]: [
        ['admin', 'student'],
        ['super_admin', 'student'],
        ['student', 'admin'],
        ['student', 'super_admin'],
      ],
      [LiveChatRoomType.STUDENT_INSTRUCTOR]: [
        ['student', 'instructor'],
        ['instructor', 'student'],
      ],
    };

    const pairs = allowed[type];
    const isValid = pairs.some(
      ([a, b]) => userRole === a && targetRole === b,
    );

    if (!isValid) {
      throw new ForbiddenException(
        `Cannot create ${type} room between ${userRole} and ${targetRole}`,
      );
    }
  }

  /**
   * Find or create a chat room between two users.
   * Ensures participant IDs are stored in consistent order.
   */
  async findOrCreateRoom(
    userId: string,
    userRole: string,
    targetUserId: string,
    type: LiveChatRoomType,
    courseId?: string,
  ): Promise<LiveChatRoom> {
    // Verify target user exists
    const targetUser = await this.userRepo.findOne({
      where: { id: targetUserId },
    });
    if (!targetUser) {
      throw new NotFoundException('Target user not found');
    }

    this.validateRoomType(userRole, targetUser.role, type);

    // Sort IDs to ensure consistent storage
    const [p1, p2] =
      userId < targetUserId
        ? [userId, targetUserId]
        : [targetUserId, userId];

    // Try to find existing room
    let room = await this.roomRepo.findOne({
      where: {
        participantOneId: p1,
        participantTwoId: p2,
        type,
        courseId: courseId ?? undefined,
      },
      relations: ['participantOne', 'participantTwo'],
    });

    if (!room) {
      room = this.roomRepo.create({
        participantOneId: p1,
        participantTwoId: p2,
        type,
        courseId: courseId ?? null,
      });
      room = await this.roomRepo.save(room);
      // Reload with relations
      room = await this.roomRepo.findOneOrFail({
        where: { id: room.id },
        relations: ['participantOne', 'participantTwo'],
      });
    }

    return room;
  }

  /**
   * Get all rooms for a user, ordered by last message.
   */
  async getUserRooms(userId: string): Promise<
    (LiveChatRoom & { unreadCount: number; lastMessage?: LiveChatMessage })[]
  > {
    const rooms = await this.roomRepo.find({
      where: [
        { participantOneId: userId },
        { participantTwoId: userId },
      ],
      relations: ['participantOne', 'participantTwo'],
      order: { lastMessageAt: { direction: 'DESC', nulls: 'LAST' } },
    });

    // For each room, get last message and unread count
    const result = await Promise.all(
      rooms.map(async (room) => {
        const [lastMessage, unreadCount] = await Promise.all([
          this.messageRepo.findOne({
            where: { roomId: room.id },
            order: { createdAt: 'DESC' },
          }),
          this.messageRepo.count({
            where: {
              roomId: room.id,
              isRead: false,
              senderId: room.participantOneId === userId
                ? room.participantTwoId
                : room.participantOneId,
            },
          }),
        ]);

        return {
          ...room,
          unreadCount,
          lastMessage: lastMessage ?? undefined,
        };
      }),
    );

    return result;
  }

  /**
   * Get paginated messages for a room.
   */
  async getMessages(
    roomId: string,
    userId: string,
    page = 1,
    limit = 50,
  ): Promise<{ messages: LiveChatMessage[]; total: number; page: number; totalPages: number }> {
    // Verify user is participant
    await this.verifyRoomAccess(roomId, userId);

    const [messages, total] = await this.messageRepo.findAndCount({
      where: { roomId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
      relations: ['sender'],
    });

    return {
      messages: messages.reverse(), // Return in chronological order
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Create and save a message.
   */
  async createMessage(
    roomId: string,
    senderId: string,
    senderRole: string,
    messageText: string,
  ): Promise<LiveChatMessage> {
    // Verify sender is participant
    await this.verifyRoomAccess(roomId, senderId);

    const message = this.messageRepo.create({
      roomId,
      senderId,
      senderRole,
      message: messageText,
    });

    const saved = await this.messageRepo.save(message);

    // Update room's last message timestamp
    await this.roomRepo.update(roomId, {
      lastMessageAt: new Date(),
    });

    // Reload with sender relation
    return this.messageRepo.findOneOrFail({
      where: { id: saved.id },
      relations: ['sender'],
    });
  }

  /**
   * Mark all messages from the other user as read.
   */
  async markAsRead(roomId: string, userId: string): Promise<number> {
    const room = await this.verifyRoomAccess(roomId, userId);

    const otherUserId =
      room.participantOneId === userId
        ? room.participantTwoId
        : room.participantOneId;

    const result = await this.messageRepo.update(
      { roomId, senderId: otherUserId, isRead: false },
      { isRead: true },
    );

    return result.affected ?? 0;
  }

  /**
   * Get total unread message count for a user.
   */
  async getUnreadCount(userId: string): Promise<number> {
    const rooms = await this.roomRepo.find({
      where: [
        { participantOneId: userId },
        { participantTwoId: userId },
      ],
    });

    if (rooms.length === 0) return 0;

    const roomIds = rooms.map((r) => r.id);

    // Count messages not sent by this user that are unread
    const qb = this.messageRepo
      .createQueryBuilder('msg')
      .where('msg.room_id IN (:...roomIds)', { roomIds })
      .andWhere('msg.sender_id != :userId', { userId })
      .andWhere('msg.is_read = false');
    return qb.getCount();
  }

  /**
   * Get available chat partners for a user based on their role.
   */
  async getChatPartners(
    userId: string,
    userRole: string,
  ): Promise<{ id: string; fullName?: string; email: string; role: UserRole; profileImageUrl?: string }[]> {
    // Base allowed users (always include Admins for everyone)
    const admins = await this.userRepo.find({
      where: { role: In([UserRole.ADMIN, UserRole.SUPER_ADMIN]), isActive: true },
      select: ['id', 'fullName', 'email', 'role', 'profileImageUrl'],
    });

    let partners: User[] = [];

    if (userRole === 'admin' || userRole === 'super_admin') {
      // Admins see everyone
      const others = await this.userRepo.find({
        where: { role: In([UserRole.INSTRUCTOR, UserRole.STUDENT]), isActive: true },
        select: ['id', 'fullName', 'email', 'role', 'profileImageUrl'],
      });
      partners = [...others];
    } else if (userRole === 'student') {
      // Student sees: Admins + Instructors of enrolled courses
      const enrolledInstructors = await this.getStudentInstructors(userId);
      partners = [...admins, ...enrolledInstructors];
    } else if (userRole === 'instructor') {
      // Instructor sees: Admins + Students of their courses
      const myStudents = await this.getInstructorStudents(userId);
      partners = [...admins, ...myStudents];
    }

    // Dedup by ID and remove self
    const seen = new Set<string>();
    return partners.filter((u) => {
      if (u.id === userId) return false;
      if (seen.has(u.id)) return false;
      seen.add(u.id);
      return true;
    }).sort((a, b) => (a.fullName || a.email).localeCompare(b.fullName || b.email));
  }

  /* ═══════════════════════════════════════════════════════
     Helpers for Restriction Logic
     ═══════════════════════════════════════════════════════ */

  private async getStudentInstructors(studentId: string): Promise<User[]> {
    const enrollments = await this.enrollmentRepo.find({
      where: { studentId, status: EnrollmentStatus.ACTIVE },
      relations: ['course', 'course.instructor'],
    });

    const map = new Map<string, User>();
    enrollments.forEach((e) => {
      if (e.course?.instructor) {
        map.set(e.course.instructor.id, e.course.instructor);
      }
    });
    return Array.from(map.values());
  }

  private async getInstructorStudents(instructorId: string): Promise<User[]> {
    const courses = await this.courseRepo.find({
      where: { instructorId },
      relations: ['enrollments', 'enrollments.student'],
    });

    const map = new Map<string, User>();
    courses.forEach((c) => {
      c.enrollments?.forEach((e) => {
        if (e.status === EnrollmentStatus.ACTIVE && e.student) {
          map.set(e.student.id, e.student);
        }
      });
    });
    return Array.from(map.values());
  }

  /**
   * Verify the user is a participant in the room.
   */
  async verifyRoomAccess(
    roomId: string,
    userId: string,
  ): Promise<LiveChatRoom> {
    const room = await this.roomRepo.findOne({
      where: { id: roomId },
    });

    if (!room) {
      throw new NotFoundException('Chat room not found');
    }

    if (
      room.participantOneId !== userId &&
      room.participantTwoId !== userId
    ) {
      throw new ForbiddenException('You are not a participant in this room');
    }

    return room;
  }

  /**
   * Get the other participant's ID in a room.
   */
  getOtherParticipantId(room: LiveChatRoom, userId: string): string {
    return room.participantOneId === userId
      ? room.participantTwoId
      : room.participantOneId;
  }
  /**
   * Get current active token for a user.
   */
  async getActiveToken(userId: string): Promise<string | undefined> {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['activeToken'],
    });
    return user?.activeToken;
  }
}
