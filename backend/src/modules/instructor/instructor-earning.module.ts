import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InstructorEarning } from './instructor-earning.entity';
import { InstructorPayout } from './instructor-payout.entity';
import { InstructorCommission } from './instructor-commission.entity';
import { InstructorEarningService } from './instructor-earning.service';
import { InstructorPayoutService } from './instructor-payout.service';
import { AdminEarningsService } from './admin-earnings.service';
import { InstructorEarningController } from './instructor-earning.controller';
import { InstructorPayoutController, AdminPayoutController } from './instructor-payout.controller';
import { AdminEarningsController } from './admin-earnings.controller';
import { Enrollment } from '../enrollment/enrollment.entity';
import { Course } from '../course/course.entity';
import { User } from '../user/user.entity';
import { AdminAuditLog } from '../admin/admin-audit-log.entity';
import { AdminInstructorService } from './admin-instructor.service';
import { AdminInstructorController } from './admin-instructor.controller';
import { AuthModule } from '../auth/auth.module';
import { ConfigModule } from '../../config/config.module';
import { InstructorDashboardService } from './instructor-dashboard.service';
import { InstructorDashboardController } from './instructor-dashboard.controller';
import { Lesson } from '../lesson/lesson.entity';
import { LessonProgress } from '../student/lesson-progress.entity';
import { Section } from '../section/section.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InstructorEarning,
      InstructorPayout,
      InstructorCommission,
      Enrollment,
      Course,
      User,
      AdminAuditLog,
      Lesson,
      LessonProgress,
      Section,
    ]),
    AuthModule,
    ConfigModule,
  ],
  providers: [
    InstructorEarningService,
    InstructorPayoutService,
    AdminEarningsService,
    AdminInstructorService,
    InstructorDashboardService,
  ],
  controllers: [
    InstructorEarningController,
    InstructorPayoutController,
    AdminPayoutController,
    AdminEarningsController,
    AdminInstructorController,
    InstructorDashboardController,
  ],
  exports: [
    InstructorEarningService,
    InstructorPayoutService,
    AdminEarningsService,
  ],
})
export class InstructorEarningModule { }
