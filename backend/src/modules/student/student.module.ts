import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminStudentService } from './admin-student.service';
import { AdminStudentController } from './admin-student.controller';
import { InstructorStudentService } from './instructor-student.service';
import { InstructorStudentController } from './instructor-student.controller';
import { StudentDashboardService } from './student-dashboard.service';
import { StudentDashboardController } from './student-dashboard.controller';
import { User } from '../user/user.entity';
import { Enrollment } from '../enrollment/enrollment.entity';
import { Course } from '../course/course.entity';
import { AdminAuditLog } from '../admin/admin-audit-log.entity';
import { LessonProgress } from './lesson-progress.entity';
import { UserSession } from './user-session.entity';
import { StudentNote } from './student-note.entity';
import { StudentNoteService } from './student-note.service';
import { StudentNoteController } from './student-note.controller';
import { Lesson } from '../lesson/lesson.entity';
import { Section } from '../section/section.entity';
import { WalletModule } from '../wallet/wallet.module';
import { AuthModule } from '../auth/auth.module';
import { QuizModule } from '../quiz/quiz.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Enrollment,
      Course,
      AdminAuditLog,
      LessonProgress,
      UserSession,
      StudentNote,
      Lesson,
      Section,
    ]),
    WalletModule,
    forwardRef(() => AuthModule),
    forwardRef(() => QuizModule),
  ],
  providers: [AdminStudentService, InstructorStudentService, StudentDashboardService, StudentNoteService],
  controllers: [AdminStudentController, InstructorStudentController, StudentDashboardController, StudentNoteController],
  exports: [AdminStudentService, InstructorStudentService, StudentDashboardService, StudentNoteService],
})
export class StudentModule {}
