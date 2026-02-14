import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Quiz } from './quiz.entity';
import { QuizQuestion } from './quiz-question.entity';
import { QuizOption } from './quiz-option.entity';
import { QuizAttempt } from './quiz-attempt.entity';
import { Lesson } from '../lesson/lesson.entity';
import { Course } from '../course/course.entity';
import { Enrollment } from '../enrollment/enrollment.entity';
import { LessonProgress } from '../student/lesson-progress.entity';
import { QuizService } from './quiz.service';
import { QuizController } from './quiz.controller';
import { StudentQuizController } from './student-quiz.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Quiz,
      QuizQuestion,
      QuizOption,
      QuizAttempt,
      Lesson,
      Course,
      Enrollment,
      LessonProgress,
    ]),
  ],
  controllers: [QuizController, StudentQuizController],
  providers: [QuizService],
  exports: [QuizService],
})
export class QuizModule {}
