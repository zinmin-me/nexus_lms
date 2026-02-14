import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CourseRating } from './course-rating.entity';
import { InstructorRating } from './instructor-rating.entity';
import { RatingService } from './rating.service';
import { StudentRatingController } from './student-rating.controller';
import { AdminRatingController } from './admin-rating.controller';
import { Course } from '../course/course.entity';
import { Enrollment } from '../enrollment/enrollment.entity';
import { User } from '../user/user.entity';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CourseRating,
      InstructorRating,
      Course,
      Enrollment,
      User,
    ]),
    NotificationModule,
  ],
  controllers: [StudentRatingController, AdminRatingController],
  providers: [RatingService],
  exports: [RatingService],
})
export class RatingModule {}
