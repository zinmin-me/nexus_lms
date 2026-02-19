import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import * as express from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Middleware to capture raw body for Stripe webhooks
  app.use('/payments/webhook', express.raw({ type: 'application/json' }));

  // Increase body size limit for video uploads
  app.use(express.json({ limit: '2gb' }));
  app.use(express.urlencoded({ extended: true, limit: '2gb' }));

  // Serve static files from uploads directory (images, videos, etc.)
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
  });

  // Enable CORS for frontend
  // FRONTEND_URL can be comma-separated for multiple origins
  // e.g. "http://localhost:3000,http://192.168.1.39:3000,http://38.54.82.157"
  const allowedOrigins = (process.env.FRONTEND_URL ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim());

  app.enableCors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        origin.endsWith('.ngrok-free.dev')
      ) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Enable DTO validation globally (skip for webhook endpoints)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip unknown properties
      forbidNonWhitelisted: true, // Throw error if unknown properties are present
      transform: true, // Automatically transform payloads to DTO instances
      skipMissingProperties: false,
    }),
  );

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
