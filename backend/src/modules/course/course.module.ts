import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from './course.entity';
import { CourseService } from './course.service';
import { CourseController } from './course.controller';
import { CategoryModule } from '../category/category.module';
import { AuthModule } from '../auth/auth.module';
import { User } from '../user/user.entity';
import { Section } from '../section/section.entity';
import { Lesson } from '../lesson/lesson.entity';
import { CoursePublishRequest } from './course-publish-request.entity';
import { CoursePublishRequestService } from './course-publish-request.service';
import { CoursePublishRequestController } from './course-publish-request.controller';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Course, User, Section, Lesson, CoursePublishRequest]),
    CategoryModule,
    AuthModule,
    NotificationModule,
  ],
  controllers: [CourseController, CoursePublishRequestController],
  providers: [CourseService, CoursePublishRequestService],
  exports: [CourseService, CoursePublishRequestService],
})
export class CourseModule {}
