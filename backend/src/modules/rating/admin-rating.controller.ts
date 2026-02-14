import {
  Controller,
  Get,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  ParseBoolPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { RatingService } from './rating.service';

@Controller('admin/ratings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class AdminRatingController {
  constructor(private readonly ratingService: RatingService) {}

  // ========== COURSE RATINGS ==========

  @Get('courses')
  async getAllCourseRatings(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('courseId') courseId?: string,
    @Query('sortBy') sortBy?: 'newest' | 'highest' | 'lowest',
  ) {
    if (courseId) {
      return this.ratingService.getCourseRatings(courseId, {
        page,
        limit,
        sortBy,
        includeHidden: true,
      });
    }
    return this.ratingService.getAllCourseRatings({
      page,
      limit,
      sortBy,
    });
  }

  @Patch('courses/:ratingId/visibility')
  async toggleCourseRatingVisibility(
    @Param('ratingId') ratingId: string,
    @Body('isHidden', ParseBoolPipe) isHidden: boolean,
  ) {
    return this.ratingService.toggleCourseRatingVisibility(ratingId, isHidden);
  }

  @Delete('courses/:ratingId')
  async deleteCourseRating(@Param('ratingId') ratingId: string) {
    await this.ratingService.deleteCourseRating(ratingId);
    return { message: 'Rating deleted successfully' };
  }

  // ========== INSTRUCTOR RATINGS ==========

  @Get('instructors')
  async getAllInstructorRatings(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('instructorId') instructorId?: string,
    @Query('sortBy') sortBy?: 'newest' | 'highest' | 'lowest',
  ) {
    if (instructorId) {
      return this.ratingService.getInstructorRatings(instructorId, {
        page,
        limit,
        sortBy,
        includeHidden: true,
      });
    }
    return this.ratingService.getAllInstructorRatings({
      page,
      limit,
      sortBy,
    });
  }

  @Patch('instructors/:ratingId/visibility')
  async toggleInstructorRatingVisibility(
    @Param('ratingId') ratingId: string,
    @Body('isHidden', ParseBoolPipe) isHidden: boolean,
  ) {
    return this.ratingService.toggleInstructorRatingVisibility(
      ratingId,
      isHidden,
    );
  }

  @Delete('instructors/:ratingId')
  async deleteInstructorRating(@Param('ratingId') ratingId: string) {
    await this.ratingService.deleteInstructorRating(ratingId);
    return { message: 'Rating deleted successfully' };
  }
}
