import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from './config/config.module';
import { ConfigService } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module';
import { CategoryModule } from './modules/category/category.module';
import { CourseModule } from './modules/course/course.module';
import { LessonModule } from './modules/lesson/lesson.module';
import { SectionModule } from './modules/section/section.module';
import { UserModule } from './modules/user/user.module';
import { EnrollmentModule } from './modules/enrollment/enrollment.module';
import { PaymentModule } from './modules/payment/payment.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { ManualPaymentModule } from './modules/payment/manual-payment.module';
import { BankModule } from './modules/payment/bank.module';
import { InstructorEarningModule } from './modules/instructor/instructor-earning.module';
import { InstructorProfileModule } from './modules/instructor/instructor-profile.module';
import { AdminAuditLogModule } from './modules/admin/admin-audit-log.module';
import { AdminSettingsModule } from './modules/admin/admin-settings.module';
import { AdminDashboardModule } from './modules/admin/admin-dashboard.module';
import { StudentModule } from './modules/student/student.module';
import { User } from './modules/user/user.entity';
import { Category } from './modules/category/category.entity';
import { Course } from './modules/course/course.entity';
import { Section } from './modules/section/section.entity';
import { Lesson } from './modules/lesson/lesson.entity';
import { Enrollment } from './modules/enrollment/enrollment.entity';
import { Payment } from './modules/payment/payment.entity';
import { RefreshToken } from './modules/auth/refresh-token.entity';
import { EmailOtp } from './modules/auth/email-otp.entity';
import { WalletTransaction } from './modules/wallet/wallet-transaction.entity';
import { ManualPayment } from './modules/payment/manual-payment.entity';
import { Bank } from './modules/payment/bank.entity';
import { InstructorEarning } from './modules/instructor/instructor-earning.entity';
import { InstructorPayout } from './modules/instructor/instructor-payout.entity';
import { InstructorCommission } from './modules/instructor/instructor-commission.entity';
import { AdminAuditLog } from './modules/admin/admin-audit-log.entity';
import { SystemSetting } from './modules/admin/system-setting.entity';
import { LessonProgress } from './modules/student/lesson-progress.entity';
import { UserSession } from './modules/student/user-session.entity';
import { StudentNote } from './modules/student/student-note.entity';
import { CoursePublishRequest } from './modules/course/course-publish-request.entity';
import { InstructorProfile } from './modules/instructor/instructor-profile.entity';
import { RatingModule } from './modules/rating/rating.module';
import { CourseRating } from './modules/rating/course-rating.entity';
import { InstructorRating } from './modules/rating/instructor-rating.entity';
import { AiModule } from './modules/ai/ai.module';
import { AiUsageLog } from './modules/ai/ai-usage.entity';
import { ChatSession } from './modules/chat/chat-session.entity';
import { ChatMessage } from './modules/chat/chat-message.entity';
import { QuizModule } from './modules/quiz/quiz.module';
import { Quiz } from './modules/quiz/quiz.entity';
import { QuizQuestion } from './modules/quiz/quiz-question.entity';
import { QuizOption } from './modules/quiz/quiz-option.entity';
import { QuizAttempt } from './modules/quiz/quiz-attempt.entity';
import { NotificationModule } from './modules/notification/notification.module';
import { Notification } from './modules/notification/notification.entity';
import { LiveChatModule } from './modules/live-chat/live-chat.module';
import { LiveChatRoom } from './modules/live-chat/live-chat-room.entity';
import { LiveChatMessage } from './modules/live-chat/live-chat-message.entity';
import { VideoModule } from './modules/video/video.module';
import { Video } from './modules/video/video.entity';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('database.host'),
        port: config.get<number>('database.port'),
        username: config.get<string>('database.username'),
        password: config.get<string>('database.password'),
        database: config.get<string>('database.name'),
        entities: [
          User,
          Category,
          Course,
          Section,
          Lesson,
          Enrollment,
          Payment,
          RefreshToken,
          WalletTransaction,
          ManualPayment,
          Bank,
          InstructorEarning,
          InstructorPayout,
          InstructorCommission,
          AdminAuditLog,
          SystemSetting,
          LessonProgress,
          UserSession,
          StudentNote,
          CoursePublishRequest,
          InstructorProfile,
          CourseRating,
          InstructorRating,
          AiUsageLog,
          ChatSession,
          ChatMessage,
          Quiz,
          QuizQuestion,
          QuizOption,
          QuizAttempt,
          EmailOtp,
          Notification,
          LiveChatRoom,
          LiveChatMessage,
          Video,
        ],
        synchronize: config.get<boolean>('database.synchronize'),
        migrationsRun: process.env.NODE_ENV === 'production',
        migrations: [],
        logging: config.get<boolean>('database.logging'),
      }),
    }),
    AuthModule,
    UserModule,
    CategoryModule,
    CourseModule,
    SectionModule,
    LessonModule,
    EnrollmentModule,
    PaymentModule,
    WalletModule,
    ManualPaymentModule,
    InstructorEarningModule,
    InstructorProfileModule,
    AdminAuditLogModule,
    AdminSettingsModule,
    AdminDashboardModule,
    StudentModule,
    RatingModule,
    AiModule,
    QuizModule,
    NotificationModule,
    LiveChatModule,
    VideoModule,
    TypeOrmModule.forFeature([
      User,
      Course,
      Category,
      Enrollment,
    ]),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
