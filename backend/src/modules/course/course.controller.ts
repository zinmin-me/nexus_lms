import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { CourseService } from './course.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { CourseResponseDto } from './dto/course-response.dto';
import { CourseStatus } from './course.entity';
import { User } from '../user/user.entity';

/* eslint-disable @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access,@typescript-eslint/no-unsafe-argument */

// Get user from request (set by JwtAuthGuard)
interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: UserRole;
    user: User;
  };
}

@Controller('courses')
export class CourseController {
  constructor(private readonly courseService: CourseService) { }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async create(
    @Body() dto: CreateCourseDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CourseResponseDto> {
    const course = await this.courseService.create(dto, req.user.user);
    return new CourseResponseDto(course);
  }

  @Get()
  async findAll(
    @Query('status') status?: CourseStatus,
    @Query('instructorId') instructorId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('published') published?: string,
  ): Promise<CourseResponseDto[]> {
    const filters: {
      status?: CourseStatus;
      instructorId?: string;
      categoryId?: string;
      publishedOnly?: boolean;
    } = {};

    if (status) {
      filters.status = status;
    }
    if (instructorId) {
      filters.instructorId = instructorId;
    }
    if (categoryId) {
      filters.categoryId = categoryId;
    }
    if (published === 'true') {
      filters.publishedOnly = true;
    }

    const courses = await this.courseService.findAll(filters);
    return courses.map((course) => new CourseResponseDto(course));
  }

  @Get('published')
  async findPublished(): Promise<CourseResponseDto[]> {
    const courses = await this.courseService.findPublished();
    return courses.map((course) => new CourseResponseDto(course));
  }

  @Get('featured')
  async findFeatured(): Promise<CourseResponseDto[]> {
    const courses = await this.courseService.findFeatured();
    return courses.map((course) => new CourseResponseDto(course));
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CourseResponseDto> {
    const course = await this.courseService.findOne(id);
    return new CourseResponseDto(course);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCourseDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CourseResponseDto> {
    const course = await this.courseService.update(id, dto, req.user.user);
    return new CourseResponseDto(course);
  }

  @Patch(':id/publish')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  async publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<CourseResponseDto> {
    // Only admins and super admins can publish directly. Instructors must use publish requests.
    const course = await this.courseService.publish(id, req.user.user);
    return new CourseResponseDto(course);
  }

  @Patch(':id/unpublish')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  async unpublish(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<CourseResponseDto> {
    const course = await this.courseService.unpublish(id, req.user.user);
    return new CourseResponseDto(course);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.courseService.delete(id, req.user.user);
  }

  @Post('upload-image')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: 'uploads/images',
        filename: (_req: unknown, file: Express.Multer.File, cb) => {
          const uniqueSuffix = `${Date.now()}-${Math.round(
            Math.random() * 1e9,
          )}`;
          const ext = extname(file.originalname);
          cb(null, `${uniqueSuffix}${ext}`);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    }),
  )
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    // Multer adds filename on the file object at runtime
    return {
      filename: file.filename,

      url: `/uploads/images/${file.filename}`,
    };
  }
}
