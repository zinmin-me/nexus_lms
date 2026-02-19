import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { VideoService } from './video.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: UserRole };
}

@Controller('courses/:courseId/videos')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class CourseVideoController {
  constructor(private readonly videoService: VideoService) {}

  /**
   * GET /courses/:courseId/videos/:videoId/watch
   * Returns a short-lived (5 min) signed R2 URL for the student to stream directly.
   * Validates that the student is enrolled in the course.
   */
  @Get(':videoId/watch')
  async watch(
    @Param('courseId') courseId: string,
    @Param('videoId') videoId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ url: string }> {
    const url = await this.videoService.getWatchUrl(
      videoId,
      courseId,
      req.user.userId,
    );
    return { url };
  }
}
