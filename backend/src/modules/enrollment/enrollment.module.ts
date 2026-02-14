import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Enrollment } from './enrollment.entity';
import { EnrollmentService } from './enrollment.service';
import { EnrollmentController } from './enrollment.controller';
import { StudentEnrollmentController } from './student-enrollment.controller';
import { Course } from '../course/course.entity';
import { User } from '../user/user.entity';
import { WalletModule } from '../wallet/wallet.module';
import { InstructorEarningModule } from '../instructor/instructor-earning.module';
import { AuthModule } from '../auth/auth.module';
import { QuizModule } from '../quiz/quiz.module';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Enrollment, Course, User]),
    WalletModule,
    InstructorEarningModule,
    AuthModule,
    forwardRef(() => QuizModule),
    NotificationModule,
  ],
  providers: [EnrollmentService],
  controllers: [EnrollmentController, StudentEnrollmentController],
  exports: [EnrollmentService],
})
export class EnrollmentModule {}
