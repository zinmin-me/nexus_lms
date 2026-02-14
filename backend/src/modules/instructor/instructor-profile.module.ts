import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InstructorProfile } from './instructor-profile.entity';
import { InstructorProfileService } from './instructor-profile.service';
import { InstructorProfileController } from './instructor-profile.controller';
import { User } from '../user/user.entity';
import { Course } from '../course/course.entity';
import { Enrollment } from '../enrollment/enrollment.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([InstructorProfile, User, Course, Enrollment]),
    AuthModule,
  ],
  controllers: [InstructorProfileController],
  providers: [InstructorProfileService],
  exports: [InstructorProfileService],
})
export class InstructorProfileModule {}
