import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { Payment, PaymentStatus } from './payment.entity';
import { Course } from '../course/course.entity';
import { User } from '../user/user.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { EnrollmentService } from '../enrollment/enrollment.service';

@Injectable()
export class PaymentService {
  private stripe: Stripe;

  constructor(
    @InjectRepository(Payment)
    private readonly payments: Repository<Payment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    private readonly enrollmentService: EnrollmentService,
    private readonly config: ConfigService,
  ) {
    const secretKey = this.config.get<string>('app.stripeSecretKey');
    if (secretKey) {
      this.stripe = new Stripe(secretKey, {
        apiVersion: '2025-12-15.clover',
      });
    }
  }

  async createPaymentIntent(
    studentId: string,
    courseId: string,
  ): Promise<{ clientSecret: string; paymentId: string }> {
    // Validate student exists
    const student = await this.users.findOne({ where: { id: studentId } });
    if (!student) {
      throw new NotFoundException(`Student with ID ${studentId} not found`);
    }

    // Validate course exists and has a price
    const course = await this.courses.findOne({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    if (!course.price || course.price <= 0) {
      throw new BadRequestException('Course is free or has no price set');
    }

    // Check if student is already enrolled
    const existingEnrollment = await this.enrollments.findOne({
      where: { studentId, courseId, deletedAt: IsNull() },
    });

    if (existingEnrollment) {
      throw new BadRequestException('Student is already enrolled in this course');
    }

    // Check if there's a pending payment for this student-course combination
    const existingPayment = await this.payments.findOne({
      where: {
        studentId,
        courseId,
        status: PaymentStatus.PENDING,
        deletedAt: IsNull(),
      },
    });

    if (existingPayment) {
      // Return existing payment intent
      const paymentIntent = await this.stripe.paymentIntents.retrieve(
        existingPayment.stripePaymentIntentId,
      );
      return {
        clientSecret: paymentIntent.client_secret ?? '',
        paymentId: existingPayment.id,
      };
    }

    // Convert price to cents (Stripe uses smallest currency unit)
    const amountInCents = Math.round(Number(course.price) * 100);

    // Create Stripe Payment Intent
    const paymentIntent = await this.stripe.paymentIntents.create({
      amount: amountInCents,
      currency: course.price ? 'usd' : 'usd', // Stripe uses 'usd', but we store as USDT in our system
      metadata: {
        studentId,
        courseId,
        courseTitle: course.title,
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Create payment record
    const payment = this.payments.create({
      studentId,
      courseId,
      amount: course.price,
      currency: 'USDT',
      status: PaymentStatus.PENDING,
      stripePaymentIntentId: paymentIntent.id,
      stripeCustomerId: student.email, // Can be enhanced to store actual Stripe customer ID
    });

    const saved = await this.payments.save(payment);

    return {
      clientSecret: paymentIntent.client_secret ?? '',
      paymentId: saved.id,
    };
  }

  async handleWebhook(event: Stripe.Event): Promise<void> {
    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;

      // Find payment by Stripe Payment Intent ID
      const payment = await this.payments.findOne({
        where: {
          stripePaymentIntentId: paymentIntent.id,
          deletedAt: IsNull(),
        },
        relations: ['student', 'course'],
      });

      if (!payment) {
        console.error(
          `Payment not found for Stripe Payment Intent: ${paymentIntent.id}`,
        );
        return;
      }

      // Update payment status
      payment.status = PaymentStatus.COMPLETED;
      await this.payments.save(payment);

      // Create enrollment if it doesn't exist
      const existingEnrollment = await this.enrollments.findOne({
        where: {
          studentId: payment.studentId,
          courseId: payment.courseId,
          deletedAt: IsNull(),
        },
      });

      if (!existingEnrollment) {
        const enrollment = await this.enrollmentService.create(
          payment.studentId,
          payment.courseId,
          EnrollmentStatus.ACTIVE,
        );

        // Link enrollment to payment
        payment.enrollmentId = enrollment.id;
        await this.payments.save(payment);
      }
    } else if (event.type === 'payment_intent.payment_failed') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;

      const payment = await this.payments.findOne({
        where: {
          stripePaymentIntentId: paymentIntent.id,
          deletedAt: IsNull(),
        },
      });

      if (payment) {
        payment.status = PaymentStatus.FAILED;
        await this.payments.save(payment);
      }
    }
  }

  async findOne(id: string): Promise<Payment> {
    const payment = await this.payments.findOne({
      where: { id },
      relations: ['student', 'course', 'enrollment'],
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }

    return payment;
  }

  async findByStudent(studentId: string): Promise<Payment[]> {
    return this.payments.find({
      where: { studentId, deletedAt: IsNull() },
      relations: ['course'],
      order: { createdAt: 'DESC' },
    });
  }
}
