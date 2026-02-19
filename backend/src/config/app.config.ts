import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  jwtSecret: process.env.JWT_SECRET ?? 'changeme',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '15m', // Short-lived access token
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? 'refresh-secret',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d', // Long-lived refresh token
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  /** Public URL of this API (for building video stream URLs). e.g. http://localhost:3001 */
  apiPublicUrl: process.env.API_PUBLIC_URL ?? 'http://localhost:3001',
  platformCommissionPercent: process.env.PLATFORM_COMMISSION_PERCENT ?? '30',
  bankName: process.env.BANK_NAME ?? 'Your Bank Name',
  bankAccountNumber: process.env.BANK_ACCOUNT_NUMBER ?? '1234567890',
  bankAccountHolder: process.env.BANK_ACCOUNT_HOLDER ?? 'Ulearn Academy',
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
  googleCallbackUrl:
    process.env.GOOGLE_CALLBACK_URL ?? 'http://localhost:3000/api/auth/google/callback',
}));
