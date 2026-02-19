import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly fromAddress: string;
  private readonly appName: string;

  constructor(private readonly config: ConfigService) {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT ?? '587');
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    this.fromAddress = process.env.SMTP_FROM ?? 'no-reply@ulearn-academy.com';
    this.appName = this.config.get<string>('app.platformName', 'Ulearn Academy');

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  /**
   * Send a simple email verification OTP.
   * OTP is NOT logged to keep logs clean of sensitive data.
   */
  async sendVerificationOtpEmail(
    to: string,
    otpCode: string,
    expiresInMinutes: number,
  ): Promise<void> {
    const subject = `${this.appName} - Verify your email`;

    const text = [
      `Welcome to ${this.appName}!`,
      '',
      `Your verification code is: ${otpCode}`,
      '',
      `This code will expire in ${expiresInMinutes} minutes.`,
      '',
      'If you did not request this, you can safely ignore this email.',
    ].join('\n');

    const html = `
      <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #0f172a;">
        <h2 style="margin-bottom: 8px;">Welcome to ${this.appName}!</h2>
        <p>Use the following verification code to complete your sign up:</p>
        <p style="font-size: 24px; font-weight: 700; letter-spacing: 4px; margin: 16px 0;">
          ${otpCode}
        </p>
        <p style="margin: 8px 0;">This code will expire in <strong>${expiresInMinutes} minutes</strong>.</p>
        <p style="font-size: 12px; color: #64748b; margin-top: 16px;">
          If you didn't request this, you can safely ignore this email.
        </p>
      </div>
    `;

    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to,
        subject,
        text,
        html,
      });
    } catch (err) {
      this.logger.error(`Failed to send verification email to ${to}`, err as any);
      // Do not throw raw error to avoid leaking SMTP details to clients
      throw new Error('Failed to send verification email');
    }
  }
}

