import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, LessThan, MoreThan, MoreThanOrEqual } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import type { JwtSignOptions } from '@nestjs/jwt';
import * as crypto from 'crypto';
import { UserService } from '../user/user.service';
import { User } from '../user/user.entity';
import { RefreshToken } from './refresh-token.entity';
import { JwtPayload } from './jwt.strategy';
import { UserSessionService } from '../student/user-session.service';
import { EmailOtp } from './email-otp.entity';
import { EmailService } from './email.service';
import { LiveChatGateway } from '../live-chat/live-chat.gateway';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface RefreshTokenPayload {
  sub: string; // userId
  tokenId: string; // refresh token ID
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
    private readonly sessionService: UserSessionService,
    @InjectRepository(EmailOtp)
    private readonly emailOtps: Repository<EmailOtp>,
    private readonly emailService: EmailService,
    private readonly liveChatGateway: LiveChatGateway,
  ) {}

  async validateUser(email: string, password: string): Promise<User> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const isValid = await this.users.validatePassword(user, password);
    if (!isValid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.isEmailVerified) {
      throw new ForbiddenException('Please verify your email before signing in');
    }
    if (!user.isActive) {
      throw new ForbiddenException('Your account has been deactivated.');
    }
    return user;
  }

  async login(user: User, ipAddress?: string, userAgent?: string): Promise<TokenPair> {
    if (!user.isActive) {
      throw new ForbiddenException('Your account has been deactivated.');
    }
    const tokenPair = await this.generateTokenPair(user);
    
    // Store active token in database to enforce single session
    await this.users.updateActiveToken(user.id, tokenPair.accessToken);

    // Force disconnect old sessions
    this.liveChatGateway.disconnectUser(user.id);

    // Create user session for tracking login
    await this.sessionService.createOrUpdateSession(
      user.id,
      tokenPair.accessToken,
      ipAddress,
      userAgent,
    );
    
    return tokenPair;
  }

  async register(
    email: string,
    password: string,
    fullName: string,
  ): Promise<{ message: string }> {
    const existing = await this.users.findByEmail(email);
    if (existing) {
      if (existing.isEmailVerified) {
        throw new BadRequestException('Email is already registered');
      }
      // Existing but not verified: resend OTP
      await this.createAndSendEmailOtp(existing);
      return { message: 'Verification code resent to your email address.' };
    }

    const user = await this.users.create(email, password, fullName);
    await this.createAndSendEmailOtp(user);
    return { message: 'Verification code sent to your email address.' };
  }

  async verifyEmailOtp(
    email: string,
    code: string,
  ): Promise<TokenPair> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.isEmailVerified) {
      // Already verified: just issue tokens
      return this.generateTokenPair(user);
    }

    const now = new Date();
    const otp = await this.emailOtps.findOne({
      where: {
        userId: user.id,
        otpCode: code,
        used: false,
        expiresAt: MoreThanOrEqual(now),
      },
      order: { createdAt: 'DESC' },
    });

    if (!otp) {
      throw new BadRequestException('Invalid or expired verification code');
    }

    otp.used = true;
    await this.emailOtps.save(otp);

    user.isEmailVerified = true;
    await this.users['users'].save(user);

    return this.generateTokenPair(user);
  }

  async resendEmailOtp(email: string): Promise<{ message: string }> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new BadRequestException('User not found');
    }
    if (user.isEmailVerified) {
      throw new BadRequestException('Email is already verified');
    }

    await this.createAndSendEmailOtp(user, true);
    return { message: 'Verification code resent to your email address.' };
  }

  async refreshToken(
    refreshToken: string,
  ): Promise<{ accessToken: string; refreshToken?: string }> {
    // Verify refresh token signature
    let payload: RefreshTokenPayload;
    try {
      payload = this.jwt.verify<RefreshTokenPayload>(refreshToken, {
        secret: this.config.get<string>(
          'app.jwtRefreshSecret',
          'refresh-secret',
        ),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Find token in database
    const tokenEntity = await this.refreshTokens.findOne({
      where: { id: payload.tokenId, userId: payload.sub },
      relations: ['user'],
    });

    if (
      !tokenEntity ||
      tokenEntity.revokedAt ||
      tokenEntity.deletedAt ||
      tokenEntity.expiresAt < new Date()
    ) {
      throw new UnauthorizedException('Refresh token expired or revoked');
    }

    if (!tokenEntity.user.isActive) {
      throw new ForbiddenException('Your account has been deactivated.');
    }

    // Revoke old token
    tokenEntity.revokedAt = new Date();

    // Token rotation: generate new refresh token
    const newRefreshToken = await this.createRefreshTokenEntity(
      tokenEntity.user,
    );
    tokenEntity.replacedByTokenId = newRefreshToken.id;

    await this.refreshTokens.save([tokenEntity, newRefreshToken]);

    // Generate new access token
    const accessToken = this.generateAccessToken(tokenEntity.user);

    return {
      accessToken,
      refreshToken: newRefreshToken.token,
    };
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = this.jwt.verify<RefreshTokenPayload>(refreshToken, {
        secret: this.config.get<string>(
          'app.jwtRefreshSecret',
          'refresh-secret',
        ),
      });

      const tokenEntity = await this.refreshTokens.findOne({
        where: { id: payload.tokenId },
      });

      if (tokenEntity) {
        tokenEntity.revokedAt = new Date();
        await this.refreshTokens.save(tokenEntity);
      }
    } catch {
      // Token is already invalid, ignore
    }
  }

  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.refreshTokens.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  private async generateTokenPair(user: User): Promise<TokenPair> {
    const accessToken = this.generateAccessToken(user);
    const refreshTokenEntity = await this.createRefreshTokenEntity(user);

    return {
      accessToken,
      refreshToken: refreshTokenEntity.token,
    };
  }

  private generateAccessToken(user: User): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const expiresIn = this.config.get<string>('app.jwtExpiresIn', '15m');
    const signOptions: JwtSignOptions = {
      secret: this.config.get<string>('app.jwtSecret', 'changeme'),
      expiresIn: expiresIn as JwtSignOptions['expiresIn'],
    };

    return this.jwt.sign(payload, signOptions);
  }

  private async createRefreshTokenEntity(user: User): Promise<RefreshToken> {
    // Generate random token
    const token = crypto.randomBytes(64).toString('hex');
    const hashedToken = this.hashToken(token);

    const expiresIn = this.config.get<string>('app.jwtRefreshExpiresIn', '7d');
    const expiresAt = this.calculateExpirationDate(expiresIn);

    // Create JWT payload for refresh token
    const refreshTokenId = crypto.randomUUID();
    const jwtPayload: RefreshTokenPayload = {
      sub: user.id,
      tokenId: refreshTokenId,
    };

    // Sign refresh token as JWT
    const signOptions: JwtSignOptions = {
      secret: this.config.get<string>('app.jwtRefreshSecret', 'refresh-secret'),
      expiresIn: expiresIn as JwtSignOptions['expiresIn'],
      jwtid: refreshTokenId,
    };
    const signedToken = this.jwt.sign(jwtPayload, signOptions);

    // Store hashed token in database
    const refreshTokenEntity = this.refreshTokens.create({
      id: refreshTokenId,
      userId: user.id,
      token: hashedToken,
      expiresAt,
    });

    await this.refreshTokens.save(refreshTokenEntity);

    // Return entity with signed JWT token (not hashed)
    refreshTokenEntity.token = signedToken;
    return refreshTokenEntity;
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private calculateExpirationDate(expiresIn: string): Date {
    const now = new Date();
    const match = expiresIn.match(/^(\d+)([smhd])$/);
    if (!match) {
      throw new BadRequestException('Invalid expiration format');
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 's':
        return new Date(now.getTime() + value * 1000);
      case 'm':
        return new Date(now.getTime() + value * 60 * 1000);
      case 'h':
        return new Date(now.getTime() + value * 60 * 60 * 1000);
      case 'd':
        return new Date(now.getTime() + value * 24 * 60 * 60 * 1000);
      default:
        throw new BadRequestException('Invalid expiration unit');
    }
  }

  private generateOtpCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /** Create OTP record and send email. Optionally invalidate previous unused codes. */
  private async createAndSendEmailOtp(user: User, invalidatePrevious = false) {
    const now = new Date();

    if (invalidatePrevious) {
      await this.emailOtps.update(
        { userId: user.id, used: false, expiresAt: MoreThan(now) },
        { used: true },
      );
    }

    // Basic rate limiting: max 5 OTPs in last 30 minutes
    const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);
    const recentCount = await this.emailOtps.count({
      where: {
        userId: user.id,
        createdAt: MoreThan(thirtyMinutesAgo),
      },
    });
    if (recentCount >= 5) {
      throw new BadRequestException(
        'Too many verification attempts. Please try again later.',
      );
    }

    const code = this.generateOtpCode();
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes

    const otp = this.emailOtps.create({
      userId: user.id,
      otpCode: code,
      expiresAt,
      used: false,
    });
    await this.emailOtps.save(otp);

    // Send email (do not log OTP)
    await this.emailService.sendVerificationOtpEmail(
      user.email,
      code,
      5,
    );
  }
}
