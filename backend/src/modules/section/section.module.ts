import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Section } from './section.entity';
import { Course } from '../course/course.entity';
import { Lesson } from '../lesson/lesson.entity';
import { Enrollment } from '../enrollment/enrollment.entity';
import { LessonProgress } from '../student/lesson-progress.entity';
import { SectionService } from './section.service';
import { SectionController } from './section.controller';
import { InstructorSectionController } from './instructor-section.controller';
import { StudentSectionController } from './student-section.controller';
import { AdminSectionController } from './admin-section.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Section, Course, Lesson, Enrollment, LessonProgress]),
  ],
  providers: [SectionService],
  controllers: [
    SectionController,
    InstructorSectionController,
    StudentSectionController,
    AdminSectionController,
  ],
  exports: [SectionService],
})
export class SectionModule { }
