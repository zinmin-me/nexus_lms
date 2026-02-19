import { Module } from '@nestjs/common';
import {
  JwtModule,
  type JwtModuleOptions,
  type JwtSignOptions,
} from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { UserModule } from '../user/user.module';
import { LiveChatModule } from '../live-chat/live-chat.module';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { AuthController } from './auth.controller';
import { RefreshToken } from './refresh-token.entity';
import { RolesGuard } from './roles.guard';
import { UserSession } from '../student/user-session.entity';
import { UserSessionService } from '../student/user-session.service';
import { GoogleStrategy } from './google.strategy';
import { EmailOtp } from './email-otp.entity';
import { EmailService } from './email.service';

@Module({
  imports: [
    UserModule,
    LiveChatModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    TypeOrmModule.forFeature([RefreshToken, UserSession, EmailOtp]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => {
        const secret = config.get<string>('app.jwtSecret', 'changeme');
        const expiresIn = config.get<string>(
          'app.jwtExpiresIn',
          '15m',
        ) as JwtSignOptions['expiresIn'];
        return {
          secret,
          signOptions: { expiresIn },
        };
      },
    }),
  ],
  providers: [AuthService, JwtStrategy, GoogleStrategy, RolesGuard, UserSessionService, EmailService],
  controllers: [AuthController],
  exports: [AuthService, RolesGuard, UserSessionService],
})
export class AuthModule {}
