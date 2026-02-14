import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lesson } from './lesson.entity';
import { Section } from '../section/section.entity';
import { Course } from '../course/course.entity';
import { LessonService } from './lesson.service';
import { LessonController } from './lesson.controller';
import { StudentLessonService } from './student-lesson.service';
import { StudentLessonController } from './student-lesson.controller';
import { Enrollment } from '../enrollment/enrollment.entity';
import { LessonProgress } from '../student/lesson-progress.entity';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { QuizModule } from '../quiz/quiz.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Lesson, Section, Course, Enrollment, LessonProgress]),
    forwardRef(() => EnrollmentModule),
    forwardRef(() => QuizModule),
  ],
  providers: [LessonService, StudentLessonService],
  controllers: [LessonController, StudentLessonController],
  exports: [LessonService, StudentLessonService],
})
export class LessonModule {}
