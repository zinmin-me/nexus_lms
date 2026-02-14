import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { StudentAskService } from './student-ask.service';
import { QuizGeneratorService } from './quiz-generator.service';
import { AiUsageLog } from './ai-usage.entity';
import { Course } from '../course/course.entity';
import { Lesson } from '../lesson/lesson.entity';
import { Section } from '../section/section.entity';
import { Enrollment } from '../enrollment/enrollment.entity';
import { StudentNote } from '../student/student-note.entity';
import { AdminSettingsModule } from '../admin/admin-settings.module';
import { ChatModule } from '../chat/chat.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AiUsageLog,
      Course,
      Lesson,
      Section,
      Enrollment,
      StudentNote,
    ]),
    ConfigModule,
    AdminSettingsModule,
    ChatModule,
  ],
  controllers: [AiController],
  providers: [AiService, StudentAskService, QuizGeneratorService],
  exports: [AiService, StudentAskService, QuizGeneratorService],
})
export class AiModule {}
