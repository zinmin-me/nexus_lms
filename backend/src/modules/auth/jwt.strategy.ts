import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { UserService } from '../user/user.service';
import { UserRole } from '../user/user.entity';

export interface JwtPayload {
  sub: string; // userId
  email: string;
  role: UserRole;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly userService: UserService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('app.jwtSecret', 'changeme'),
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: JwtPayload) {
    // Verify user still exists and is not deleted
    const user = await this.userService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Single Device Login Check
    const token = req.get('Authorization')?.replace('Bearer ', '');
    // If activeToken is set, incoming token must match it
    if (user.activeToken && token && user.activeToken !== token) {
      throw new UnauthorizedException(
        'Session expired. You have logged in on another device.',
      );
    }

    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.role,
      user, // Include full user object for convenience
    };
  }
}
