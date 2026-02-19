/**
 * TypeORM DataSource configuration for CLI migrations.
 *
 * Usage (via npm scripts):
 *   npm run migration:generate -- -n InitialSchema
 *   npm run migration:run
 *   npm run migration:revert
 */

import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { join, resolve } from 'path';

// Load env files
config({ path: resolve(__dirname, '../.env') });
config({ path: resolve(__dirname, '../.env.local') });

// ── Entity imports ──────────────────────────────────────────────────────────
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
import { CourseRating } from './modules/rating/course-rating.entity';
import { InstructorRating } from './modules/rating/instructor-rating.entity';
import { AiUsageLog } from './modules/ai/ai-usage.entity';
import { ChatSession } from './modules/chat/chat-session.entity';
import { ChatMessage } from './modules/chat/chat-message.entity';
import { Quiz } from './modules/quiz/quiz.entity';
import { QuizQuestion } from './modules/quiz/quiz-question.entity';
import { QuizOption } from './modules/quiz/quiz-option.entity';
import { QuizAttempt } from './modules/quiz/quiz-attempt.entity';
import { Notification } from './modules/notification/notification.entity';
import { LiveChatRoom } from './modules/live-chat/live-chat-room.entity';
import { LiveChatMessage } from './modules/live-chat/live-chat-message.entity';
import { Video } from './modules/video/video.entity';

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'godwithme',
  database: process.env.DB_NAME ?? 'nexus_lms_db',
  entities: [
    User,
    Category,
    Course,
    Section,
    Lesson,
    Enrollment,
    Payment,
    RefreshToken,
    EmailOtp,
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
    Notification,
    LiveChatRoom,
    LiveChatMessage,
    Video,
  ],
  migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
  synchronize: false,
  logging: false,
});
