import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AppService } from './app.service';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { RolesGuard } from './modules/auth/roles.guard';
import { Roles } from './modules/auth/roles.decorator';
import { UserRole } from './modules/user/user.entity';
import { CourseResponseDto } from './modules/course/dto/course-response.dto';
import { UserResponseDto } from './modules/user/user.controller';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) { }

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('dashboard/stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getDashboardStats() {
    return this.appService.getDashboardStats();
  }

  @Get('dashboard/recent-courses')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getRecentCourses(@Query('limit') limit?: string) {
    const courses = await this.appService.getRecentCourses(
      limit ? parseInt(limit, 10) : 5,
    );
    return courses.map((course) => new CourseResponseDto(course));
  }

  @Get('dashboard/recent-users')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getRecentUsers(@Query('limit') limit?: string) {
    const users = await this.appService.getRecentUsers(
      limit ? parseInt(limit, 10) : 5,
    );
    return users.map((user) => UserResponseDto.fromEntity(user));
  }

  @Get('analytics/overview')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getAnalyticsOverview() {
    return this.appService.getAnalyticsOverview();
  }

  @Get('analytics/top-courses')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getTopCourses(@Query('limit') limit?: string) {
    return this.appService.getTopCourses(limit ? parseInt(limit, 10) : 5);
  }
}
