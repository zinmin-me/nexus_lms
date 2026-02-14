import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { IsUUID } from 'class-validator';
import Stripe from 'stripe';
import { PaymentService } from './payment.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { ConfigService } from '@nestjs/config';

class CreatePaymentIntentDto {
  @IsUUID()
  courseId!: string;
}

@Controller('payments')
export class PaymentController {
  private stripe: Stripe;

  constructor(
    private readonly paymentService: PaymentService,
    private readonly config: ConfigService,
  ) {
    const secretKey = this.config.get<string>('app.stripeSecretKey');
    if (secretKey) {
      this.stripe = new Stripe(secretKey, {
        apiVersion: '2025-12-15.clover',
      });
    }
  }

  @Post('create-intent')
  @UseGuards(JwtAuthGuard)
  async createPaymentIntent(
    @Body() body: CreatePaymentIntentDto,
    @Req() req: any, // AuthenticatedRequest
  ) {
    const studentId = req.user.userId;
    const result = await this.paymentService.createPaymentIntent(
      studentId,
      body.courseId,
    );
    return result;
  }

  @Post('webhook')
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    const webhookSecret = this.config.get<string>('app.stripeWebhookSecret');

    if (!webhookSecret) {
      throw new Error('Stripe webhook secret is not configured');
    }

    if (!signature) {
      throw new Error('Stripe signature header is missing');
    }

    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(
        req.rawBody as Buffer,
        signature,
        webhookSecret,
      );
    } catch (err) {
      console.error('Webhook signature verification failed:', err);
      throw new Error('Webhook signature verification failed');
    }

    await this.paymentService.handleWebhook(event);

    return { received: true };
  }

  @Get('my-payments')
  @UseGuards(JwtAuthGuard)
  async getMyPayments(@Req() req: any) {
    const studentId = req.user.userId;
    const payments = await this.paymentService.findByStudent(studentId);
    return payments.map((p) => ({
      id: p.id,
      courseId: p.courseId,
      courseTitle: p.course?.title,
      amount: Number(p.amount),
      currency: p.currency,
      status: p.status,
      createdAt: p.createdAt,
    }));
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getPayment(@Param('id') id: string) {
    const payment = await this.paymentService.findOne(id);
    return {
      id: payment.id,
      studentId: payment.studentId,
      studentEmail: payment.student?.email,
      courseId: payment.courseId,
      courseTitle: payment.course?.title,
      amount: Number(payment.amount),
      currency: payment.currency,
      status: payment.status,
      enrollmentId: payment.enrollmentId,
      createdAt: payment.createdAt,
    };
  }
}
