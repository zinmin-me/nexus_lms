import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Notification, NotificationType } from './notification.entity';
import { UserRole } from '../user/user.entity';

export interface CreateNotificationPayload {
  userId: string;
  role: UserRole;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  relatedEntityId?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(Notification)
    private readonly notifications: Repository<Notification>,
  ) {}

  // ── Create ──────────────────────────────────────────────────────────

  async create(payload: CreateNotificationPayload): Promise<Notification> {
    const notification = this.notifications.create(payload);
    return this.notifications.save(notification);
  }

  /**
   * Broadcast the same notification to many users at once.
   * Uses a single bulk insert for performance.
   */
  async createMany(payloads: CreateNotificationPayload[]): Promise<void> {
    if (payloads.length === 0) return;
    const entities = payloads.map((p) => this.notifications.create(p));
    await this.notifications.save(entities, { chunk: 100 });
  }

  // ── Read ────────────────────────────────────────────────────────────

  async findByUser(
    userId: string,
    page = 1,
    limit = 20,
    unreadOnly = false,
  ): Promise<PaginatedResult<Notification>> {
    const where: Record<string, unknown> = { userId };
    if (unreadOnly) where.isRead = false;

    const [data, total] = await this.notifications.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.notifications.count({
      where: { userId, isRead: false },
    });
  }

  // ── Update ──────────────────────────────────────────────────────────

  async markAsRead(notificationId: string, userId: string): Promise<Notification> {
    const notification = await this.notifications.findOne({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    notification.isRead = true;
    return this.notifications.save(notification);
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.notifications.update(
      { userId, isRead: false },
      { isRead: true },
    );
  }

  // ── Delete ──────────────────────────────────────────────────────────

  async delete(notificationId: string, userId: string): Promise<void> {
    const result = await this.notifications.delete({
      id: notificationId,
      userId,
    });

    if (result.affected === 0) {
      throw new NotFoundException('Notification not found');
    }
  }

  async deleteAll(userId: string): Promise<void> {
    await this.notifications.delete({ userId });
  }
}
