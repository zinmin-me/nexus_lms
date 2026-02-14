import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { QuizService } from './quiz.service';
import { SubmitQuizDto } from './dto/submit-quiz.dto';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: UserRole };
}

/** Returns quiz for student without correct answers / isCorrect. */
function sanitizeQuizForStudent(quiz: any) {
  if (!quiz) return null;
  return {
    id: quiz.id,
    title: quiz.title,
    lessonId: quiz.lessonId,
    questions: (quiz.questions || []).map((q: any) => ({
      id: q.id,
      type: q.type,
      questionText: q.questionText,
      order: q.order,
      options: (q.options || []).map((o: any) => ({
        id: o.id,
        optionText: o.optionText,
        order: o.order,
      })),
    })),
  };
}

@Controller('student')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class StudentQuizController {
  constructor(private readonly quizService: QuizService) {}

  /** Student: get course-level quiz (only after all lessons completed). No correct answers. */
  @Get('courses/:courseId/quiz')
  async getCourseQuiz(
    @Param('courseId') courseId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const studentId = req.user.userId;
    const quiz = await this.quizService.getCourseQuizForStudent(studentId, courseId);
    return { quiz: sanitizeQuizForStudent(quiz) };
  }

  /** Student: get quiz for a lesson (only after lesson completed). No correct answers. */
  @Get('courses/:courseId/lessons/:lessonId/quiz')
  async getLessonQuiz(
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const studentId = req.user.userId;
    const quiz = await this.quizService.getQuizForStudent(studentId, courseId, lessonId);
    return { quiz: sanitizeQuizForStudent(quiz) };
  }

  /** Student: submit quiz attempt. Returns score and totalQuestions. */
  @Post('quiz/submit')
  async submit(
    @Body() dto: SubmitQuizDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const studentId = req.user.userId;
    return this.quizService.submitAttempt(studentId, {
      quizId: dto.quizId,
      answers: dto.answers,
    });
  }

  /** Student: get my attempts for a quiz. */
  @Get('quiz/:quizId/attempts')
  async getAttempts(@Param('quizId') quizId: string, @Req() req: AuthenticatedRequest) {
    const studentId = req.user.userId;
    const attempts = await this.quizService.getStudentAttempts(studentId, quizId);
    return { attempts };
  }
}
