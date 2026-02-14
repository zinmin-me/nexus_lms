import { Body, Controller, ForbiddenException, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import type { Response } from 'express';
import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator';
import { AuthService } from './auth.service';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';

class RegisterDto {
  @IsEmail()
  @IsString()
  email!: string;

  @IsString()
  @MinLength(6)
  @MaxLength(100)
  password!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  fullName!: string;
}

class LoginDto {
  @IsEmail()
  @IsString()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}

class RefreshTokenDto {
  @IsString()
  refreshToken!: string;
}

class VerifyOtpDto {
  @IsEmail()
  @IsString()
  email!: string;

  @IsString()
  otp!: string;
}

class ResendOtpDto {
  @IsEmail()
  @IsString()
  email!: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  register(@Body() body: RegisterDto) {
    return this.auth.register(body.email, body.password, body.fullName);
  }

  @Post('login')
  login(@Body() body: LoginDto, @Req() req: Request) {
    const ipAddress = req.ip || (req as any).connection?.remoteAddress;
    const userAgent = req.get('user-agent');
    
    return this.auth.validateUser(body.email, body.password).then((user) => {
      return this.auth.login(user, ipAddress, userAgent);
    });
  }

  @Post('refresh')
  refresh(@Body() body: RefreshTokenDto) {
    return this.auth.refreshToken(body.refreshToken);
  }

  @Post('logout')
  logout(@Body() body: RefreshTokenDto) {
    return this.auth.logout(body.refreshToken);
  }

  @Post('verify-otp')
  verifyOtp(@Body() body: VerifyOtpDto) {
    return this.auth.verifyEmailOtp(body.email, body.otp);
  }

  @Post('resend-otp')
  resendOtp(@Body() body: ResendOtpDto) {
    return this.auth.resendEmailOtp(body.email);
  }

  /** Redirect user to Google OAuth consent screen */
  @Get('google')
  @UseGuards(AuthGuard('google'))
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  async googleAuth() {}

  /** Google OAuth callback: issue JWT tokens and redirect to frontend */
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const user = req.user as any;
    const ipAddress = req.ip || (req as any).connection?.remoteAddress;
    const userAgent = req.get('user-agent');

    const frontendUrl = this.config.get<string>('app.frontendUrl', 'http://localhost:3000');
    const callbackUrl = new URL('/auth/google/callback', frontendUrl);

    try {
      const tokens = await this.auth.login(user, ipAddress, userAgent);
      callbackUrl.searchParams.set('accessToken', tokens.accessToken);
      callbackUrl.searchParams.set('refreshToken', tokens.refreshToken);
    } catch (err) {
      if (err instanceof ForbiddenException) {
        callbackUrl.searchParams.set('error', 'deactivated');
        callbackUrl.searchParams.set('message', err.message || 'Your account has been deactivated.');
      } else {
        callbackUrl.searchParams.set('error', 'auth_failed');
        callbackUrl.searchParams.set('message', err instanceof Error ? err.message : 'Sign in failed.');
      }
    }

    return res.redirect(callbackUrl.toString());
  }
}
