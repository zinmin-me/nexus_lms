import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';
import { UserService } from '../user/user.service';
import { User } from '../user/user.entity';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    private readonly config: ConfigService,
    private readonly users: UserService,
  ) {
    const clientID = config.get<string>('app.googleClientId', '');
    const clientSecret = config.get<string>('app.googleClientSecret', '');
    const callbackURL = config.get<string>('app.googleCallbackUrl', '');

    super({
      clientID,
      clientSecret,
      callbackURL,
      scope: ['profile', 'email'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
  ): Promise<User> {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      throw new Error('Google account has no email');
    }

    const fullName = profile.displayName || '';
    const avatarUrl = profile.photos?.[0]?.value;

    // If user exists, log in; else create with student role and google provider
    const existing = await this.users.findByEmail(email);
    if (existing) {
      return existing;
    }

    return this.users.createWithProvider({
      email,
      fullName,
      avatarUrl,
      provider: 'google',
    });
  }
}

