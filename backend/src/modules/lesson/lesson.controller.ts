import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { IsEnum, IsNotEmpty, IsOptional, IsUUID, IsBoolean } from 'class-validator';
import { LessonService } from './lesson.service';
import { Lesson, LessonType } from './lesson.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { User } from '../user/user.entity';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: UserRole;
    user: User;
  };
}

class CreateLessonDto {
  @IsNotEmpty()
  title!: string;

  @IsOptional()
  description?: string;

  @IsOptional()
  @IsEnum(LessonType)
  type?: LessonType;

  @IsOptional()
  content?: string;

  @IsNotEmpty()
  order!: number;

  @IsOptional()
  duration?: number;

  @IsUUID()
  sectionId!: string;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsBoolean()
  isPreview?: boolean;
}

class UpdateLessonDto {
  @IsOptional()
  title?: string;

  @IsOptional()
  description?: string;

  @IsOptional()
  @IsEnum(LessonType)
  type?: LessonType;

  @IsOptional()
  content?: string;

  @IsOptional()
  order?: number;

  @IsOptional()
  duration?: number;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsBoolean()
  isPreview?: boolean;
}

class LessonResponseDto {
  id!: string;
  title!: string;
  description?: string;
  type!: LessonType;
  content?: string;
  order!: number;
  duration?: number;
  isPublished!: boolean;
  isPreview!: boolean;
  sectionId!: string;

  static fromEntity(lesson: Lesson): LessonResponseDto {
    const dto = new LessonResponseDto();
    dto.id = lesson.id;
    dto.title = lesson.title;
    dto.description = lesson.description;
    dto.type = lesson.type;
    dto.content = lesson.content;
    dto.order = lesson.order;
    dto.duration = lesson.duration;
    dto.isPublished = lesson.isPublished;
    dto.isPreview = lesson.isPreview;
    dto.sectionId = lesson.sectionId;
    return dto;
  }
}

@Controller('lessons')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
export class LessonController {
  constructor(private readonly lessons: LessonService) {}

  @Get('sections')
  async getSections(@Query('courseId') courseId: string) {
    if (!courseId) {
      throw new BadRequestException('courseId is required');
    }
    return this.lessons.findSectionsByCourse(courseId);
  }

  @Get()
  async findAll(
    @Query('sectionId') sectionId?: string,
    @Query('courseId') courseId?: string,
  ): Promise<LessonResponseDto[]> {
    const all = await this.lessons.findAll({ sectionId, courseId });
    return all.map((l) => LessonResponseDto.fromEntity(l));
  }

  @Post()
  async create(
    @Body() body: CreateLessonDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<LessonResponseDto> {
    const created = await this.lessons.create(body, req.user.user);
    return LessonResponseDto.fromEntity(created);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateLessonDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<LessonResponseDto> {
    const updated = await this.lessons.update(id, body, req.user.user);
    return LessonResponseDto.fromEntity(updated);
  }

  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.lessons.delete(id, req.user.user);
  }

  @Post('upload-video')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: 'uploads/videos',
        filename: (_req: unknown, file: Express.Multer.File, cb) => {
          const uniqueSuffix = `${Date.now()}-${Math.round(
            Math.random() * 1e9,
          )}`;
          const ext = extname(file.originalname);
          cb(null, `${uniqueSuffix}${ext}`);
        },
      }),
      limits: { fileSize: 500 * 1024 * 1024 }, // 500MB for videos
    }),
  )
  uploadVideo(@UploadedFile() file: Express.Multer.File) {
    return {
      filename: file.filename,
      url: `/uploads/videos/${file.filename}`,
    };
  }
}
