import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserSession } from './user-session.entity';
import * as crypto from 'crypto';

@Injectable()
export class UserSessionService {
  constructor(
    @InjectRepository(UserSession)
    private readonly sessions: Repository<UserSession>,
  ) {}

  /**
   * Create or update a user session on login
   */
  async createOrUpdateSession(
    userId: string,
    tokenHash: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<UserSession> {
    // Hash the token for storage
    const hashedToken = crypto.createHash('sha256').update(tokenHash).digest('hex');

    // Find existing active session with same token hash (if refreshing)
    let session = await this.sessions.findOne({
      where: {
        userId,
        tokenHash: hashedToken,
        isActive: true,
      },
    });

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

    if (session) {
      // Update existing session
      session.lastActivityAt = now;
      session.ipAddress = ipAddress || session.ipAddress;
      session.userAgent = userAgent || session.userAgent;
      session.expiresAt = expiresAt;
      return this.sessions.save(session);
    } else {
      // Create new session
      session = this.sessions.create({
        userId,
        tokenHash: hashedToken,
        ipAddress,
        userAgent,
        isActive: true,
        expiresAt,
        lastActivityAt: now,
      });
      return this.sessions.save(session);
    }
  }

  /**
   * Update session activity timestamp
   */
  async updateActivity(userId: string, tokenHash: string): Promise<void> {
    const hashedToken = crypto.createHash('sha256').update(tokenHash).digest('hex');
    await this.sessions.update(
      {
        userId,
        tokenHash: hashedToken,
        isActive: true,
      },
      {
        lastActivityAt: new Date(),
      },
    );
  }

  /**
   * Deactivate a session (logout)
   */
  async deactivateSession(userId: string, tokenHash: string): Promise<void> {
    const hashedToken = crypto.createHash('sha256').update(tokenHash).digest('hex');
    await this.sessions.update(
      {
        userId,
        tokenHash: hashedToken,
        isActive: true,
      },
      {
        isActive: false,
      },
    );
  }

  /**
   * Get last login time for a user
   */
  async getLastLogin(userId: string): Promise<Date | null> {
    const session = await this.sessions.findOne({
      where: { userId },
      order: { lastActivityAt: 'DESC' },
    });

    return session?.lastActivityAt || session?.createdAt || null;
  }

  /**
   * Get all active sessions for a user
   */
  async getUserSessions(userId: string): Promise<UserSession[]> {
    return this.sessions.find({
      where: { userId },
      order: { lastActivityAt: 'DESC' },
    });
  }
}
