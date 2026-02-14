import {
  Controller,
  Get,
  Param,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { IsString, IsNumber, IsBoolean, IsOptional, Min } from 'class-validator';
import { AdminStudentService } from './admin-student.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

class SuspendStudentDto {
  @IsBoolean()
  isActive!: boolean;

  @IsString()
  @IsOptional()
  reason?: string;
}

class AdjustWalletDto {
  @IsNumber()
  @Min(-999999.99)
  amount!: number;

  @IsString()
  reason!: string;

  @IsString()
  @IsOptional()
  currency?: 'MMK' | 'Baht' | 'USDT';
}

class EnrollStudentDto {
  @IsString()
  courseId!: string;

  @IsBoolean()
  @IsOptional()
  freeAccess?: boolean;
}

class RevokeEnrollmentDto {
  @IsString()
  @IsOptional()
  reason?: string;
}

class ResetPasswordDto {
  @IsString()
  newPassword!: string;
}

@Controller('admin/students')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminStudentController {
  constructor(private readonly adminStudentService: AdminStudentService) {}

  /**
   * GET /admin/students
   * Get all students with filters
   */
  @Get()
  async getAllStudents(
    @Query('status') status?: 'active' | 'suspended' | 'banned',
    @Query('search') search?: string,
  ) {
    return this.adminStudentService.getAllStudents({ status, search });
  }

  /**
   * GET /admin/students/:id
   * Get student details
   */
  @Get(':id')
  async getStudentDetails(@Param('id') id: string) {
    return this.adminStudentService.getStudentDetails(id);
  }

  /**
   * POST /admin/students/:id/suspend
   * Suspend or activate student account
   */
  @Post(':id/suspend')
  async suspendStudent(
    @Param('id') id: string,
    @Body() body: SuspendStudentDto,
    @Req() req: any,
  ) {
    const adminId = req.user.userId;
    return this.adminStudentService.updateStudentStatus(
      id,
      adminId,
      body.isActive,
      body.reason,
    );
  }

  /**
   * POST /admin/students/:id/wallet/adjust
   * Adjust student wallet balance
   */
  @Post(':id/wallet/adjust')
  async adjustWallet(
    @Param('id') id: string,
    @Body() body: AdjustWalletDto,
    @Req() req: any,
  ) {
    const adminId = req.user.userId;
    return this.adminStudentService.adjustWallet(
      id,
      adminId,
      body.amount,
      body.reason,
      body.currency || 'USDT',
    );
  }

  /**
   * POST /admin/students/:id/enroll
   * Manually enroll student in a course
   */
  @Post(':id/enroll')
  async enrollStudent(
    @Param('id') id: string,
    @Body() body: EnrollStudentDto,
    @Req() req: any,
  ) {
    const adminId = req.user.userId;
    return this.adminStudentService.enrollStudent(
      id,
      body.courseId,
      adminId,
      body.freeAccess ?? false,
    );
  }

  /**
   * POST /admin/students/enrollments/:enrollmentId/revoke
   * Revoke student enrollment
   */
  @Post('enrollments/:enrollmentId/revoke')
  async revokeEnrollment(
    @Param('enrollmentId') enrollmentId: string,
    @Body() body: RevokeEnrollmentDto,
    @Req() req: any,
  ) {
    const adminId = req.user.userId;
    return this.adminStudentService.revokeEnrollment(
      enrollmentId,
      adminId,
      body.reason,
    );
  }

  /**
   * POST /admin/students/:id/logout
   * Force logout student
   */
  @Post(':id/logout')
  async forceLogout(@Param('id') id: string, @Req() req: any) {
    const adminId = req.user.userId;
    return this.adminStudentService.forceLogout(id, adminId);
  }

  /**
   * POST /admin/students/:id/reset-password
   * Reset student password
   */
  @Post(':id/reset-password')
  async resetPassword(
    @Param('id') id: string,
    @Body() body: ResetPasswordDto,
    @Req() req: any,
  ) {
    const adminId = req.user.userId;
    return this.adminStudentService.resetPassword(id, adminId, body.newPassword);
  }
}
