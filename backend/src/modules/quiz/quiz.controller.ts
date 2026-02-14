import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { QuizService } from './quiz.service';
import { SaveQuizDto } from './dto/save-quiz.dto';
import { SubmitQuizDto } from './dto/submit-quiz.dto';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: UserRole };
}

@Controller('quiz')
export class QuizController {
  constructor(private readonly quizService: QuizService) {}

  /** Instructor: get quiz by lesson ID (full, with correct answers). */
  @Get('lesson/:lessonId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getByLesson(@Param('lessonId') lessonId: string, @Req() req: AuthenticatedRequest) {
    const quiz = await this.quizService.getByLessonId(lessonId);
    if (!quiz) {
      return { quiz: null };
    }
    const full = await this.quizService.getById(quiz.id);
    return { quiz: full };
  }

  /** Instructor: get course-level quiz by course ID (full, with correct answers). */
  @Get('course/:courseId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getByCourse(@Param('courseId') courseId: string, @Req() req: AuthenticatedRequest) {
    const quiz = await this.quizService.getByCourseIdForCourseQuiz(courseId);
    if (!quiz) {
      return { quiz: null };
    }
    const full = await this.quizService.getById(quiz.id);
    return { quiz: full };
  }

  /** Instructor: get quiz attempts/results for a course (which student, score, date). */
  @Get('course/:courseId/attempts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getCourseAttempts(
    @Param('courseId') courseId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { userId, role } = req.user;

    const attempts =
      role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN
        ? await this.quizService.getAttemptsByCourseForAdmin(courseId)
        : await this.quizService.getAttemptsByCourseForInstructor(userId, courseId);
    return {
      attempts: attempts.map((a) => {
        const questions = (a.quiz?.questions ?? []).slice().sort(
          (x, y) => (x.order ?? 0) - (y.order ?? 0),
        );
        const questionDetails = questions.map((q) => ({
          questionText: q.questionText,
          studentAnswer: a.answers?.[q.id] ?? '—',
          correctAnswer: q.correctAnswer ?? '—',
        }));
        return {
          id: a.id,
          quizId: a.quizId,
          quizTitle: a.quiz?.title,
          isCourseQuiz: a.quiz?.isCourseQuiz,
          studentId: a.studentId,
          studentName: a.student?.fullName ?? a.student?.email ?? '—',
          studentEmail: a.student?.email,
          score: a.score,
          totalQuestions: a.totalQuestions,
          submittedAt: a.submittedAt,
          answers: a.answers,
          questionDetails,
        };
      }),
    };
  }

  /** Instructor: save quiz (create or replace). */
  @Post('save')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async save(@Body() dto: SaveQuizDto, @Req() req: AuthenticatedRequest) {
    const instructorId = req.user.userId;
    return this.quizService.saveQuiz(instructorId, dto);
  }
}
