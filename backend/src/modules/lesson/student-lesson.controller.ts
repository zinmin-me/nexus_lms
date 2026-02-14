import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { IsEnum, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { StudentLessonService } from './student-lesson.service';
import { LessonProgress, ProgressStatus } from '../student/lesson-progress.entity';
import { Lesson } from './lesson.entity';
import { Enrollment } from '../enrollment/enrollment.entity';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: UserRole };
}

class UpdateProgressDto {
  @IsOptional()
  @IsEnum(ProgressStatus)
  status?: ProgressStatus;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  watchPercentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  watchDurationSeconds?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  videoTimestamp?: number;
}

@Controller('student/courses/:courseId/lessons')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class StudentLessonController {
  constructor(private readonly studentLessonService: StudentLessonService) {}

  @Get('course-structure')
  async getCourseStructure(
    @Param('courseId') courseId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<
    Array<{
      section: {
        id: string;
        title: string;
        order: number;
        isLocked: boolean;
        unlockAt?: Date;
      };
      lessons: Array<{
        id: string;
        title: string;
        order: number;
        type: string;
        isPreview: boolean;
        isLocked: boolean;
        progress: {
          status: ProgressStatus;
          watchPercentage: number;
          completedAt?: Date;
        } | null;
      }>;
    }>
  > {
    const structure = await this.studentLessonService.getCourseStructure(
      courseId,
      req.user.userId,
    );

    return structure.map((item) => ({
      section: {
        id: item.section.id,
        title: item.section.title,
        order: item.section.order,
        isLocked:
          item.section.isLocked &&
          (!item.section.unlockAt || item.section.unlockAt > new Date()),
        unlockAt: item.section.unlockAt,
      },
      lessons: item.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        order: lesson.order,
        type: lesson.type,
        isPreview: lesson.isPreview,
        isLocked: lesson.isLocked,
        progress: lesson.progress
          ? {
              status: lesson.progress.status,
              watchPercentage: lesson.progress.watchPercentage,
              completedAt: lesson.progress.completedAt,
            }
          : null,
      })),
    }));
  }

  @Get(':lessonId')
  async getLesson(
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{
    lesson: Lesson;
    enrollment: Enrollment;
    progress: LessonProgress | null;
    canAccess: boolean;
  }> {
    return this.studentLessonService.getLessonForStudent(
      lessonId,
      req.user.userId,
    );
  }

  @Get(':lessonId/navigation')
  async getNavigation(
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{
    previous: { id: string; title: string } | null;
    next: { id: string; title: string } | null;
  }> {
    return this.studentLessonService.getNavigationLessons(
      lessonId,
      req.user.userId,
    );
  }

  @Post(':lessonId/progress')
  async updateProgress(
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
    @Body() body: UpdateProgressDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<LessonProgress> {
    return this.studentLessonService.updateProgress(lessonId, req.user.userId, {
      status: body.status,
      watchPercentage: body.watchPercentage,
      watchDurationSeconds: body.watchDurationSeconds,
    });
  }
}
