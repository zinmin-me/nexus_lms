import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationService, CreateNotificationPayload } from './notification.service';
import { NotificationType } from './notification.entity';
import { User, UserRole } from '../user/user.entity';

/**
 * High-level service that translates domain events into
 * notification(s). Each method is fire-and-forget safe –
 * errors are caught and logged so callers are never blocked.
 */
@Injectable()
export class NotificationEventService {
  constructor(
    private readonly notificationService: NotificationService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  // ═══════════════════════════════════════════════════════════════════
  //  Student Events
  // ═══════════════════════════════════════════════════════════════════

  /** Student enrolled in a course (notify student + instructor + admins) */
  async onEnrollmentSuccess(
    studentId: string,
    studentName: string,
    courseId: string,
    courseTitle: string,
    instructorId: string,
  ): Promise<void> {
    await this.safe(async () => {
      // Notify student
      await this.notificationService.create({
        userId: studentId,
        role: UserRole.STUDENT,
        type: NotificationType.ENROLLMENT_SUCCESS,
        title: 'Enrollment Successful',
        message: `You have successfully enrolled in "${courseTitle}".`,
        link: `/student/courses`,
        relatedEntityId: courseId,
      });

      // Notify instructor
      await this.notificationService.create({
        userId: instructorId,
        role: UserRole.INSTRUCTOR,
        type: NotificationType.NEW_ENROLLMENT,
        title: 'New Student Enrolled',
        message: `${studentName || 'A student'} enrolled in your course "${courseTitle}".`,
        link: `/instructor/courses`,
        relatedEntityId: courseId,
      });

      // Notify all admins
      const admins = await this.users.find({
        where: [
          { role: UserRole.ADMIN, isActive: true },
          { role: UserRole.SUPER_ADMIN, isActive: true },
        ],
      });

      if (admins.length > 0) {
        const payloads: CreateNotificationPayload[] = admins.map((admin) => ({
          userId: admin.id,
          role: admin.role,
          type: NotificationType.NEW_ENROLLMENT,
          title: 'New Student Enrollment',
          message: `${studentName || 'A student'} enrolled in "${courseTitle}".`,
          link: `/admin/courses`,
          relatedEntityId: courseId,
        }));

        await this.notificationService.createMany(payloads);
      }
    });
  }

  /** Manual payment approved (notify student) */
  async onPaymentApproved(
    studentId: string,
    amount: number,
    currency: string,
    paymentId: string,
  ): Promise<void> {
    await this.safe(async () => {
      await this.notificationService.create({
        userId: studentId,
        role: UserRole.STUDENT,
        type: NotificationType.PAYMENT_APPROVED,
        title: 'Payment Approved',
        message: `Your top-up of ${amount.toLocaleString()} ${currency} has been approved and credited to your wallet.`,
        link: `/student/wallet`,
        relatedEntityId: paymentId,
      });
    });
  }

  /** Manual payment rejected (notify student) */
  async onPaymentRejected(
    studentId: string,
    amount: number,
    currency: string,
    reason: string,
    paymentId: string,
  ): Promise<void> {
    await this.safe(async () => {
      await this.notificationService.create({
        userId: studentId,
        role: UserRole.STUDENT,
        type: NotificationType.PAYMENT_REJECTED,
        title: 'Payment Rejected',
        message: `Your top-up of ${amount.toLocaleString()} ${currency} was rejected. Reason: ${reason}`,
        link: `/student/wallet/history`,
        relatedEntityId: paymentId,
      });
    });
  }

  /** Course completed by student */
  async onCourseCompleted(
    studentId: string,
    courseTitle: string,
    courseId: string,
  ): Promise<void> {
    await this.safe(async () => {
      await this.notificationService.create({
        userId: studentId,
        role: UserRole.STUDENT,
        type: NotificationType.COURSE_COMPLETED,
        title: 'Course Completed',
        message: `Congratulations! You have completed "${courseTitle}".`,
        link: `/student/courses`,
        relatedEntityId: courseId,
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  Instructor Events
  // ═══════════════════════════════════════════════════════════════════

  /** New course rating received */
  async onNewReview(
    instructorId: string,
    studentName: string,
    courseTitle: string,
    rating: number,
    courseId: string,
  ): Promise<void> {
    await this.safe(async () => {
      await this.notificationService.create({
        userId: instructorId,
        role: UserRole.INSTRUCTOR,
        type: NotificationType.NEW_REVIEW,
        title: 'New Course Review',
        message: `${studentName || 'A student'} gave your course "${courseTitle}" a ${rating}-star review.`,
        link: `/instructor/courses`,
        relatedEntityId: courseId,
      });
    });
  }

  /** Course publish request approved */
  async onCourseApproved(
    instructorId: string,
    courseTitle: string,
    courseId: string,
  ): Promise<void> {
    await this.safe(async () => {
      await this.notificationService.create({
        userId: instructorId,
        role: UserRole.INSTRUCTOR,
        type: NotificationType.COURSE_APPROVED,
        title: 'Course Approved',
        message: `Your course "${courseTitle}" has been approved and is now published.`,
        link: `/instructor/courses`,
        relatedEntityId: courseId,
      });
    });
  }

  /** Course publish request rejected */
  async onCourseRejected(
    instructorId: string,
    courseTitle: string,
    reason: string,
    courseId: string,
  ): Promise<void> {
    await this.safe(async () => {
      await this.notificationService.create({
        userId: instructorId,
        role: UserRole.INSTRUCTOR,
        type: NotificationType.COURSE_REJECTED,
        title: 'Course Rejected',
        message: `Your course "${courseTitle}" was rejected. Reason: ${reason}`,
        link: `/instructor/courses`,
        relatedEntityId: courseId,
      });
    });
  }

  /** Payout processed */
  async onPayoutProcessed(
    instructorId: string,
    amount: number,
    payoutId: string,
  ): Promise<void> {
    await this.safe(async () => {
      await this.notificationService.create({
        userId: instructorId,
        role: UserRole.INSTRUCTOR,
        type: NotificationType.PAYOUT_PROCESSED,
        title: 'Payout Processed',
        message: `Your payout of $${amount.toLocaleString()} has been processed.`,
        link: `/instructor/earnings`,
        relatedEntityId: payoutId,
      });
    });
  }

  /** Payout rejected */
  async onPayoutRejected(
    instructorId: string,
    amount: number,
    reason: string,
    payoutId: string,
  ): Promise<void> {
    await this.safe(async () => {
      await this.notificationService.create({
        userId: instructorId,
        role: UserRole.INSTRUCTOR,
        type: NotificationType.PAYOUT_REJECTED,
        title: 'Payout Rejected',
        message: `Your payout of $${amount.toLocaleString()} was rejected. Reason: ${reason}`,
        link: `/instructor/earnings`,
        relatedEntityId: payoutId,
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  Admin Events
  // ═══════════════════════════════════════════════════════════════════

  /** New manual payment request submitted */
  async onNewPaymentRequest(
    studentName: string,
    amount: number,
    currency: string,
    paymentId: string,
  ): Promise<void> {
    await this.safe(async () => {
      const admins = await this.users.find({
        where: [
          { role: UserRole.ADMIN, isActive: true },
          { role: UserRole.SUPER_ADMIN, isActive: true },
        ],
      });

      const payloads: CreateNotificationPayload[] = admins.map((admin) => ({
        userId: admin.id,
        role: admin.role,
        type: NotificationType.NEW_PAYMENT_REQUEST,
        title: 'New Payment Request',
        message: `${studentName || 'A student'} submitted a ${amount.toLocaleString()} ${currency} payment request.`,
        link: `/admin/payments`,
        relatedEntityId: paymentId,
      }));

      await this.notificationService.createMany(payloads);
    });
  }

  /** New course publish request */
  async onNewPublishRequest(
    instructorName: string,
    courseTitle: string,
    requestId: string,
  ): Promise<void> {
    await this.safe(async () => {
      const admins = await this.users.find({
        where: [
          { role: UserRole.ADMIN, isActive: true },
          { role: UserRole.SUPER_ADMIN, isActive: true },
        ],
      });

      const payloads: CreateNotificationPayload[] = admins.map((admin) => ({
        userId: admin.id,
        role: admin.role,
        type: NotificationType.NEW_PUBLISH_REQUEST,
        title: 'New Publish Request',
        message: `${instructorName || 'An instructor'} requested to publish "${courseTitle}".`,
        link: `/admin/courses`,
        relatedEntityId: requestId,
      }));

      await this.notificationService.createMany(payloads);
    });
  }

  /** New payout request */
  async onNewPayoutRequest(
    instructorName: string,
    amount: number,
    payoutId: string,
  ): Promise<void> {
    await this.safe(async () => {
      const admins = await this.users.find({
        where: [
          { role: UserRole.ADMIN, isActive: true },
          { role: UserRole.SUPER_ADMIN, isActive: true },
        ],
      });

      const payloads: CreateNotificationPayload[] = admins.map((admin) => ({
        userId: admin.id,
        role: admin.role,
        type: NotificationType.NEW_PAYOUT_REQUEST,
        title: 'New Payout Request',
        message: `${instructorName || 'An instructor'} requested a payout of $${amount.toLocaleString()}.`,
        link: `/admin/payouts`,
        relatedEntityId: payoutId,
      }));

      await this.notificationService.createMany(payloads);
    });
  }

  /** New user registered */
  async onNewUserRegistered(
    userName: string,
    userRole: string,
    userId: string,
  ): Promise<void> {
    await this.safe(async () => {
      const admins = await this.users.find({
        where: [
          { role: UserRole.ADMIN, isActive: true },
          { role: UserRole.SUPER_ADMIN, isActive: true },
        ],
      });

      const payloads: CreateNotificationPayload[] = admins.map((admin) => ({
        userId: admin.id,
        role: admin.role,
        type: NotificationType.NEW_USER_REGISTERED,
        title: 'New User Registered',
        message: `${userName || 'A new user'} registered as ${userRole}.`,
        link: `/admin/users`,
        relatedEntityId: userId,
      }));

      await this.notificationService.createMany(payloads);
    });
  }

  // ── Helper ──────────────────────────────────────────────────────────

  /** Fire-and-forget wrapper – logs errors instead of throwing */
  private async safe(fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (err) {
      console.error('[NotificationEventService] Failed to send notification:', err);
    }
  }
}
