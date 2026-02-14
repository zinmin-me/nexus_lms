import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { AiService } from './ai.service';
import { StudentAskService } from './student-ask.service';
import { QuizGeneratorService } from './quiz-generator.service';
import { GenerateCourseDto } from './dto/generate-course.dto';
import { CourseGenerationResponse } from './dto/course-generation-response.dto';
import { AskQuestionDto } from './dto/ask-question.dto';
import { GenerateQuizDto } from './dto/generate-quiz.dto';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: UserRole;
  };
}

@Controller('ai')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AiController {
  private readonly logger = new Logger(AiController.name);

  constructor(
    private readonly aiService: AiService,
    private readonly studentAskService: StudentAskService,
    private readonly quizGeneratorService: QuizGeneratorService,
  ) {}

  /** Instructor/Admin: generate quiz from lesson content with AI. */
  @Post('generate-quiz')
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async generateQuiz(
    @Body() dto: GenerateQuizDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const instructorId = req.user.userId;
    return this.quizGeneratorService.generateQuiz(instructorId, dto);
  }

  /** Instructor/Admin: generate course with AI. */
  @Post('course-generate')
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async generateCourse(
    @Body() dto: GenerateCourseDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CourseGenerationResponse> {
    const instructorId = req.user.userId;
    return this.aiService.generateCourse(instructorId, dto);
  }

  /** Student: ask a question about the current course/lesson (Q&A AI Agent). */
  @Post('ask')
  @Roles(UserRole.STUDENT)
  async ask(
    @Body() dto: AskQuestionDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ reply: string; sessionId: string; messageId: string }> {
    const studentId = req.user.userId;
    try {
      return await this.studentAskService.ask(studentId, dto);
    } catch (err) {
      if (err instanceof HttpException) {
        throw err;
      }
      this.logger.error('POST /ai/ask failed', err instanceof Error ? err.stack : String(err));
      throw new HttpException(
        err instanceof Error ? err.message : 'Failed to get AI answer. Please try again.',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /** Student: get chat session history (for continuing conversation in UI). */
  @Get('chat/session/:sessionId')
  @Roles(UserRole.STUDENT)
  async getSessionHistory(
    @Param('sessionId') sessionId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const studentId = req.user.userId;
    return this.studentAskService.getSessionHistory(studentId, sessionId);
  }
}
