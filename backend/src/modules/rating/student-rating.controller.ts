import {
  Controller,
  Post,
  Put,
  Get,
  Param,
  Body,
  UseGuards,
  Request,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { RatingService } from './rating.service';
import { CreateCourseRatingDto } from './dto/create-course-rating.dto';
import { UpdateCourseRatingDto } from './dto/update-course-rating.dto';
import { CreateInstructorRatingDto } from './dto/create-instructor-rating.dto';
import { UpdateInstructorRatingDto } from './dto/update-instructor-rating.dto';

@Controller('ratings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class StudentRatingController {
  constructor(private readonly ratingService: RatingService) {}

  // ========== COURSE RATINGS ==========

  @Post('courses/:courseId')
  async createCourseRating(
    @Param('courseId') courseId: string,
    @Request() req: any,
    @Body() dto: CreateCourseRatingDto,
  ) {
    return this.ratingService.createCourseRating(
      courseId,
      req.user.userId,
      dto,
    );
  }

  @Put('courses/:courseId')
  async updateCourseRating(
    @Param('courseId') courseId: string,
    @Request() req: any,
    @Body() dto: UpdateCourseRatingDto,
  ) {
    return this.ratingService.updateCourseRating(
      courseId,
      req.user.userId,
      dto,
    );
  }

  @Get('courses/:courseId/stats')
  async getCourseRatingStats(@Param('courseId') courseId: string) {
    return this.ratingService.getCourseRatingStats(courseId);
  }

  @Get('courses/:courseId/my-rating')
  async getMyCourseRating(
    @Param('courseId') courseId: string,
    @Request() req: any,
  ) {
    return this.ratingService.getStudentCourseRating(
      courseId,
      req.user.userId,
    );
  }

  @Get('courses/:courseId')
  async getCourseRatings(
    @Param('courseId') courseId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('sortBy') sortBy?: 'newest' | 'highest' | 'lowest',
  ) {
    return this.ratingService.getCourseRatings(courseId, {
      page,
      limit,
      sortBy,
    });
  }

  // ========== INSTRUCTOR RATINGS ==========

  @Post('instructors/:instructorId')
  async createInstructorRating(
    @Param('instructorId') instructorId: string,
    @Request() req: any,
    @Body() dto: CreateInstructorRatingDto,
  ) {
    return this.ratingService.createInstructorRating(
      instructorId,
      req.user.userId,
      dto,
    );
  }

  @Put('instructors/:instructorId')
  async updateInstructorRating(
    @Param('instructorId') instructorId: string,
    @Request() req: any,
    @Body() dto: UpdateInstructorRatingDto,
  ) {
    return this.ratingService.updateInstructorRating(
      instructorId,
      req.user.userId,
      dto,
    );
  }

  @Get('instructors/:instructorId/my-rating')
  async getMyInstructorRating(
    @Param('instructorId') instructorId: string,
    @Request() req: any,
  ) {
    return this.ratingService.getStudentInstructorRating(
      instructorId,
      req.user.userId,
    );
  }

  @Get('instructors/:instructorId/stats')
  async getInstructorRatingStats(
    @Param('instructorId') instructorId: string,
  ) {
    return this.ratingService.getInstructorRatingStats(instructorId);
  }

  @Get('instructors/:instructorId')
  async getInstructorRatings(
    @Param('instructorId') instructorId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('sortBy') sortBy?: 'newest' | 'highest' | 'lowest',
  ) {
    return this.ratingService.getInstructorRatings(instructorId, {
      page,
      limit,
      sortBy,
    });
  }
}
