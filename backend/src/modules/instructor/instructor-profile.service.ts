import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, DataSource } from 'typeorm';
import { QueryFailedError } from 'typeorm';
import { InstructorProfile, InstructorStatus, VerificationStatus } from './instructor-profile.entity';
import { User, UserRole } from '../user/user.entity';
import { Course } from '../course/course.entity';
import { Enrollment } from '../enrollment/enrollment.entity';
import { sanitizeHtml } from '../../utils/sanitize';

@Injectable()
export class InstructorProfileService {
  constructor(
    @InjectRepository(InstructorProfile)
    private readonly profiles: Repository<InstructorProfile>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Get or create profile for an instructor.
   * Handles duplicate-key race: if another request creates the profile first, we fetch and return it.
   */
  async getOrCreateProfile(userId: string): Promise<InstructorProfile> {
    let profile = await this.profiles.findOne({
      where: { userId },
      relations: ['user'],
    });

    if (!profile) {
      // Verify user is an instructor
      const user = await this.users.findOne({ where: { id: userId } });
      if (!user || user.role !== UserRole.INSTRUCTOR) {
        throw new BadRequestException('User is not an instructor');
      }

      // Generate unique slug
      const slug = await this.generateUniqueSlug(user.fullName || user.email);

      profile = this.profiles.create({
        userId,
        profileSlug: slug,
        status: InstructorStatus.PENDING,
        verificationStatus: VerificationStatus.PENDING,
      });

      try {
        profile = await this.profiles.save(profile);
      } catch (err) {
        const pgErr = err instanceof QueryFailedError ? (err as { driverError?: { code?: string } }).driverError : null;
        const isDuplicateUserId = pgErr && String(pgErr.code) === '23505';
        if (isDuplicateUserId) {
          const existing = await this.profiles.findOne({
            where: { userId },
            relations: ['user'],
          });
          if (existing) return existing;
        }
        throw err;
      }
    }

    return profile;
  }

  /**
   * Get public profile by slug (student-facing)
   */
  async getPublicProfile(slug: string): Promise<InstructorProfile | null> {
    const profile = await this.profiles.findOne({
      where: {
        profileSlug: slug,
        status: InstructorStatus.APPROVED,
      },
      relations: ['user'],
    });

    if (!profile) {
      return null;
    }

    // Update stats
    await this.updateStats(profile.userId);

    return this.profiles.findOne({
      where: { profileSlug: slug },
      relations: ['user'],
    });
  }

  /**
   * Get profile by user ID (with access control).
   * For own profile (GET /me), auto-create if missing.
   */
  async getProfileByUserId(
    userId: string,
    requesterId: string,
    requesterRole: UserRole,
  ): Promise<InstructorProfile> {
    // Check access: instructor can only see their own, admin can see any
    if (userId !== requesterId && requesterRole !== UserRole.ADMIN && requesterRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('You can only view your own profile');
    }

    let profile = await this.profiles.findOne({
      where: { userId },
      relations: ['user'],
    });

    if (!profile) {
      if (userId === requesterId) {
        profile = await this.getOrCreateProfile(userId);
      } else {
        throw new NotFoundException('Instructor profile not found');
      }
    }

    // Update stats before returning
    await this.updateStats(userId);

    return this.profiles.findOne({
      where: { userId },
      relations: ['user'],
    }) as Promise<InstructorProfile>;
  }

  /**
   * Update profile (instructor can update their own, admin can update any)
   */
  async updateProfile(
    userId: string,
    data: Partial<InstructorProfile>,
    requesterId: string,
    requesterRole: UserRole,
  ): Promise<InstructorProfile> {
    const profile = await this.getOrCreateProfile(userId);

    // Check access
    if (userId !== requesterId && requesterRole !== UserRole.ADMIN && requesterRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('You can only update your own profile');
    }

    // Sanitize rich text fields
    if (data.shortBio !== undefined) {
      data.shortBio = data.shortBio ? sanitizeHtml(data.shortBio) : undefined;
    }
    if (data.aboutMe !== undefined) {
      data.aboutMe = data.aboutMe ? sanitizeHtml(data.aboutMe) : undefined;
    }
    if (data.testimonials !== undefined) {
      data.testimonials = data.testimonials ? sanitizeHtml(data.testimonials) : undefined;
    }

    // Handle slug update
    if (data.profileSlug !== undefined && data.profileSlug !== profile.profileSlug) {
      const existing = await this.profiles.findOne({
        where: { profileSlug: data.profileSlug },
      });
      if (existing && existing.id !== profile.id) {
        throw new ConflictException('Profile slug already exists');
      }
    }

    // Instructors cannot update certain fields
    if (requesterRole === UserRole.INSTRUCTOR) {
      // Remove fields instructors shouldn't modify
      delete (data as any).status;
      delete (data as any).approvedAt;
      delete (data as any).verificationStatus;
      delete (data as any).legalName;
      delete (data as any).identityDocumentReference;
      delete (data as any).taxInformation;
      delete (data as any).agreementSigned;
      delete (data as any).agreementSignedAt;
      delete (data as any).payoutMethod;
      delete (data as any).payoutAccountId;
      delete (data as any).revenueSharePercentage;
      delete (data as any).payoutCurrency;
      delete (data as any).totalEarnings;
      delete (data as any).pendingEarnings;
      delete (data as any).paidOutAmount;
      delete (data as any).lastPayoutDate;
      delete (data as any).coursesCreatedCount;
      delete (data as any).studentsTaughtCount;
      delete (data as any).averageRating;
      delete (data as any).totalReviews;
      delete (data as any).averageCompletionRate;
    }

    // Update profile
    Object.assign(profile, data);
    return this.profiles.save(profile);
  }

  /**
   * Admin: Approve instructor
   */
  async approveInstructor(instructorId: string, adminId: string): Promise<InstructorProfile> {
    const profile = await this.profiles.findOne({
      where: { userId: instructorId },
      relations: ['user'],
    });

    if (!profile) {
      throw new NotFoundException('Instructor profile not found');
    }

    if (profile.status === InstructorStatus.APPROVED) {
      throw new BadRequestException('Instructor is already approved');
    }

    profile.status = InstructorStatus.APPROVED;
    profile.approvedAt = new Date();

    return this.profiles.save(profile);
  }

  /**
   * Admin: Suspend instructor
   */
  async suspendInstructor(instructorId: string): Promise<InstructorProfile> {
    const profile = await this.profiles.findOne({
      where: { userId: instructorId },
    });

    if (!profile) {
      throw new NotFoundException('Instructor profile not found');
    }

    profile.status = InstructorStatus.SUSPENDED;
    return this.profiles.save(profile);
  }

  /**
   * Admin: Verify instructor
   */
  async verifyInstructor(
    instructorId: string,
    verificationStatus: VerificationStatus,
  ): Promise<InstructorProfile> {
    const profile = await this.profiles.findOne({
      where: { userId: instructorId },
    });

    if (!profile) {
      throw new NotFoundException('Instructor profile not found');
    }

    profile.verificationStatus = verificationStatus;
    return this.profiles.save(profile);
  }

  /**
   * Update denormalized stats
   */
  async updateStats(userId: string): Promise<void> {
    const profile = await this.profiles.findOne({ where: { userId } });
    if (!profile) return;

    const [coursesCount, enrollmentsData, courseRatings] = await Promise.all([
      this.courses.count({
        where: { instructorId: userId, deletedAt: IsNull() },
      }),
      this.enrollments
        .createQueryBuilder('enrollment')
        .innerJoin('enrollment.course', 'course')
        .where('course.instructorId = :userId', { userId })
        .andWhere('course.deletedAt IS NULL')
        .andWhere('enrollment.deletedAt IS NULL')
        .select('COUNT(DISTINCT enrollment.studentId)', 'students')
        .getRawOne(),
      this.courses
        .createQueryBuilder('course')
        .where('course.instructorId = :userId', { userId })
        .andWhere('course.deletedAt IS NULL')
        .select('AVG(course.rating)', 'avgRating')
        .addSelect('SUM(course.reviewCount)', 'totalReviews')
        .getRawOne(),
    ]);

    profile.coursesCreatedCount = coursesCount;
    profile.studentsTaughtCount = enrollmentsData?.students
      ? parseInt(String(enrollmentsData.students), 10)
      : 0;
    profile.averageRating = courseRatings?.avgRating
      ? parseFloat(String(courseRatings.avgRating))
      : undefined;
    profile.totalReviews = courseRatings?.totalReviews
      ? parseInt(String(courseRatings.totalReviews), 10)
      : 0;

    // Calculate average completion rate (simplified - would need enrollment progress data)
    // For now, we'll leave it as is or calculate from enrollment progress if available

    await this.profiles.save(profile);
  }

  /**
   * Generate unique slug from name/email
   */
  private async generateUniqueSlug(base: string): Promise<string> {
    let slug = base
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    let uniqueSlug = slug;
    let counter = 1;

    while (true) {
      const existing = await this.profiles.findOne({
        where: { profileSlug: uniqueSlug },
      });

      if (!existing) {
        return uniqueSlug;
      }

      uniqueSlug = `${slug}-${counter}`;
      counter++;
    }
  }

  /**
   * Get all profiles (admin only)
   */
  async getAllProfiles(): Promise<InstructorProfile[]> {
    return this.profiles.find({
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
  }
}
