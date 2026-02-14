import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsEnum, IsOptional } from 'class-validator';
import { IsUUID } from 'class-validator';
import { EnrollmentService } from './enrollment.service';
import { Enrollment, EnrollmentStatus } from './enrollment.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { QuizService } from '../quiz/quiz.service';

class PurchaseCourseDto {
  @IsUUID()
  courseId!: string;
}

export class EnrollmentResponseDto {
  id!: string;
  studentId!: string;
  studentEmail!: string;
  studentName?: string;
  courseId!: string;
  courseTitle!: string;
  courseInstructor?: string;
  status!: EnrollmentStatus;
  progress!: number;
  completedAt?: Date;
  lastAccessedAt?: Date;
  createdAt!: Date;
  updatedAt!: Date;
  canTakeQuiz?: boolean;
  quizCompleted?: boolean;
  courseQuizId?: string;

  static fromEntity(enrollment: Enrollment): EnrollmentResponseDto {
    const dto = new EnrollmentResponseDto();
    dto.id = enrollment.id;
    dto.studentId = enrollment.studentId;
    dto.studentEmail = enrollment.student?.email ?? '';
    dto.studentName = enrollment.student?.fullName;
    dto.courseId = enrollment.courseId;
    dto.courseTitle = enrollment.course?.title ?? '';
    dto.courseInstructor =
      enrollment.course?.instructor?.fullName ||
      enrollment.course?.instructor?.email;
    dto.status = enrollment.status;
    dto.progress = enrollment.progress;
    dto.completedAt = enrollment.completedAt;
    dto.lastAccessedAt = enrollment.lastAccessedAt;
    dto.createdAt = enrollment.createdAt;
    dto.updatedAt = enrollment.updatedAt;
    return dto;
  }
}

@Controller('student/enrollments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class StudentEnrollmentController {
  constructor(
    private readonly enrollmentService: EnrollmentService,
    private readonly quizService: QuizService,
  ) {}

  @Get()
  async getMyEnrollments(
    @Req() req: any,
    @Query('status') status?: EnrollmentStatus,
  ): Promise<EnrollmentResponseDto[]> {
    const studentId = req.user.userId;
    const enrollments = await this.enrollmentService.findAll({
      studentId,
      status,
    });
    const dtos: EnrollmentResponseDto[] = [];
    for (const e of enrollments) {
      const dto = EnrollmentResponseDto.fromEntity(e);
      const quizInfo = await this.quizService.getCourseQuizInfoForEnrollment(
        e.id,
        e.courseId,
        studentId,
      );
      dto.canTakeQuiz = quizInfo.canTakeQuiz;
      dto.quizCompleted = quizInfo.quizCompleted;
      dto.courseQuizId = quizInfo.courseQuizId ?? undefined;
      dtos.push(dto);
    }
    return dtos;
  }

  @Post('purchase')
  async purchaseCourse(
    @Body() body: PurchaseCourseDto,
    @Req() req: any,
  ): Promise<EnrollmentResponseDto> {
    const studentId = req.user.userId;
    const enrollment = await this.enrollmentService.create(
      studentId,
      body.courseId,
      undefined,
      true, // useWallet = true
    );
    return EnrollmentResponseDto.fromEntity(enrollment);
  }
}
