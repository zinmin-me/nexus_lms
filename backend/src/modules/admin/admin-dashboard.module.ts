import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminDashboardController } from './admin-dashboard.controller';
import { Enrollment } from '../enrollment/enrollment.entity';
import { Course } from '../course/course.entity';
import { User } from '../user/user.entity';
import { InstructorEarning } from '../instructor/instructor-earning.entity';
import { LessonProgress } from '../student/lesson-progress.entity';
import { Category } from '../category/category.entity';
import { ManualPayment } from '../payment/manual-payment.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Enrollment,
      Course,
      User,
      InstructorEarning,
      LessonProgress,
      Category,
      ManualPayment,
    ]),
  ],
  providers: [AdminDashboardService],
  controllers: [AdminDashboardController],
  exports: [AdminDashboardService],
})
export class AdminDashboardModule {}
