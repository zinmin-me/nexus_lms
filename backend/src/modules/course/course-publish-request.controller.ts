import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { CoursePublishRequestService } from './course-publish-request.service';
import { CoursePublishRequest } from './course-publish-request.entity';
import { Course } from './course.entity';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: UserRole;
    user: any;
  };
}

class RejectRequestDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

@Controller('course-publish-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CoursePublishRequestController {
  constructor(
    private readonly requestService: CoursePublishRequestService,
  ) {}

  /**
   * Create a publish request (instructor only)
   */
  @Post('course/:courseId')
  @Roles(UserRole.INSTRUCTOR)
  async createRequest(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<CoursePublishRequest> {
    return this.requestService.createRequest(courseId, req.user.userId);
  }

  /**
   * Get all pending requests (admin only)
   */
  @Get('pending')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getPendingRequests(): Promise<CoursePublishRequest[]> {
    return this.requestService.getPendingRequests();
  }

  /**
   * Get requests for current instructor
   */
  @Get('my-requests')
  @Roles(UserRole.INSTRUCTOR)
  async getMyRequests(@Req() req: AuthenticatedRequest): Promise<CoursePublishRequest[]> {
    return this.requestService.getInstructorRequests(req.user.userId);
  }

  /**
   * Get request by course ID
   */
  @Get('course/:courseId')
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getRequestByCourse(
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<CoursePublishRequest | null> {
    return this.requestService.getRequestByCourseId(courseId);
  }

  /**
   * Approve a publish request (admin only)
   */
  @Patch(':id/approve')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async approveRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<Course> {
    return this.requestService.approveRequest(id, req.user.userId);
  }

  /**
   * Reject a publish request (admin only)
   */
  @Patch(':id/reject')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async rejectRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RejectRequestDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CoursePublishRequest> {
    return this.requestService.rejectRequest(id, req.user.userId, body.reason);
  }
}
