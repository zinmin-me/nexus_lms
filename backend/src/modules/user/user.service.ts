import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { User, UserRole } from './user.entity';
import { NotificationEventService } from '../notification/notification-event.service';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly notificationEvents: NotificationEventService,
  ) { }

  findAll() {
    return this.users.find({
      where: { deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
  }

  findByEmail(email: string) {
    return this.users.findOne({ where: { email } });
  }

  findById(id: string) {
    return this.users.findOne({ where: { id } });
  }

  async create(email: string, password: string, fullName: string) {
    const passwordHash: string = await bcrypt.hash(password, 10);
    const trimmedName = fullName.trim();
    const user = this.users.create({
      email,
      passwordHash,
      fullName: trimmedName.length > 0 ? trimmedName : undefined,
      profileImageUrl: '/uploads/profile-images/profile.png',
      authProvider: 'local',
      isEmailVerified: false,
    });
    const saved = await this.users.save(user);

    // Notify admins
    this.notificationEvents.onNewUserRegistered(
      saved.fullName || saved.email,
      saved.role,
      saved.id,
    );

    return saved;
  }

  async createWithProvider(input: {
    email: string;
    fullName: string;
    avatarUrl?: string;
    provider: 'google';
  }): Promise<User> {
    // Google users don't use local passwords, but column is required.
    // Store a random hash so the field is not empty.
    const randomPassword = crypto.randomBytes(32).toString('hex');
    const passwordHash: string = await bcrypt.hash(randomPassword, 10);
    const trimmedName = input.fullName.trim();
    const user = this.users.create({
      email: input.email,
      passwordHash,
      fullName: trimmedName.length > 0 ? trimmedName : undefined,
      profileImageUrl: '/uploads/profile-images/profile.png',
      role: UserRole.STUDENT,
      authProvider: input.provider,
      isEmailVerified: true,
    });
    const saved = await this.users.save(user);

    // Notify admins
    this.notificationEvents.onNewUserRegistered(
      saved.fullName || saved.email,
      saved.role,
      saved.id,
    );

    return saved;
  }

  async createByAdmin(
    email: string,
    password: string,
    fullName?: string,
    role?: UserRole,
    isActive?: boolean,
    reason?: string,
  ) {
    const passwordHash: string = await bcrypt.hash(password, 10);
    const user = this.users.create({
      email,
      passwordHash,
      fullName,
      role: role ?? UserRole.STUDENT,
      isActive: isActive ?? true,
      deactivationReason: isActive === false ? (reason ?? null) : null,
      authProvider: 'local',
      isEmailVerified: true,
    });
    return this.users.save(user);
  }

  async validatePassword(user: User, password: string): Promise<boolean> {
    return await bcrypt.compare(password, user.passwordHash);
  }

  async updateRole(id: string, role: UserRole) {
    const user = await this.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    user.role = role;
    return this.users.save(user);
  }

  async updateStatus(id: string, isActive: boolean, reason?: string) {
    const user = await this.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    user.isActive = isActive;
    user.deactivationReason = isActive ? null : (reason ?? null);
    return this.users.save(user);
  }

  async updatePreferredCurrency(id: string, currency: 'MMK' | 'Baht' | 'USDT') {
    const user = await this.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    user.preferredCurrency = currency;
    return this.users.save(user);
  }

  async updateActiveToken(id: string, token: string) {
    const user = await this.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    user.activeToken = token;
    return this.users.save(user);
  }

  async update(
    id: string,
    email?: string,
    fullName?: string,
    password?: string,
    preferredCurrency?: 'MMK' | 'Baht' | 'USDT',
  ) {
    const user = await this.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    if (email !== undefined) {
      // Check if email is already taken by another user
      const existingUser = await this.findByEmail(email);
      if (existingUser && existingUser.id !== id) {
        throw new Error('Email is already taken');
      }
      user.email = email;
    }
    if (fullName !== undefined) {
      user.fullName = fullName || undefined;
    }
    if (preferredCurrency !== undefined) {
      user.preferredCurrency = preferredCurrency;
    }
    if (password !== undefined && password.trim() !== '') {
      // Hash the new password
      const passwordHash: string = await bcrypt.hash(password, 10);
      user.passwordHash = passwordHash;
    }
    return this.users.save(user);
  }

  async updateProfileImage(id: string, profileImageUrl: string): Promise<User> {
    const user = await this.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    user.profileImageUrl = profileImageUrl;
    return this.users.save(user);
  }
}
