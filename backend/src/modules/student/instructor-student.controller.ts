import {
  Controller,
  Get,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { InstructorStudentService } from './instructor-student.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

@Controller('instructor/students')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INSTRUCTOR)
export class InstructorStudentController {
  constructor(
    private readonly instructorStudentService: InstructorStudentService,
  ) {}

  /**
   * GET /instructor/students
   * Get all students across instructor's courses
   */
  @Get()
  async getAllMyStudents(@Req() req: any) {
    const instructorId = req.user.userId;
    return this.instructorStudentService.getAllMyStudents(instructorId);
  }

  /**
   * GET /instructor/courses/:courseId/students
   * Get students enrolled in a specific course
   */
  @Get('courses/:courseId')
  async getCourseStudents(
    @Param('courseId') courseId: string,
    @Req() req: any,
  ) {
    const instructorId = req.user.userId;
    return this.instructorStudentService.getCourseStudents(
      courseId,
      instructorId,
    );
  }

  /**
   * GET /instructor/students/:studentId/progress/:courseId
   * Get student progress for a specific course
   */
  @Get(':studentId/progress/:courseId')
  async getStudentProgress(
    @Param('studentId') studentId: string,
    @Param('courseId') courseId: string,
    @Req() req: any,
  ) {
    const instructorId = req.user.userId;
    return this.instructorStudentService.getStudentProgress(
      courseId,
      studentId,
      instructorId,
    );
  }
}
