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
  UseGuards,
} from '@nestjs/common';
import { IsNotEmpty, IsOptional, IsUUID, IsInt, Min } from 'class-validator';
import { SectionService } from './section.service';
import { Section } from './section.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

class CreateSectionDto {
  @IsNotEmpty()
  title!: string;

  @IsUUID()
  @IsNotEmpty()
  courseId!: string;

  @IsOptional()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  order?: number;
}

class UpdateSectionDto {
  @IsOptional()
  title?: string;

  @IsOptional()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  order?: number;
}

class SectionResponseDto {
  id!: string;
  title!: string;
  description?: string;
  order!: number;
  isPublished!: boolean;
  isLocked!: boolean;
  unlockAt?: Date;
  courseId!: string;
  course?: {
    id: string;
    title: string;
  };
  createdAt!: Date;
  updatedAt!: Date;

  static fromEntity(section: Section): SectionResponseDto {
    const dto = new SectionResponseDto();
    dto.id = section.id;
    dto.title = section.title;
    dto.description = section.description;
    dto.order = section.order;
    dto.isPublished = section.isPublished;
    dto.isLocked = section.isLocked;
    dto.unlockAt = section.unlockAt;
    dto.courseId = section.courseId;
    if (section.course) {
      dto.course = {
        id: section.course.id,
        title: section.course.title,
      };
    }
    dto.createdAt = section.createdAt;
    dto.updatedAt = section.updatedAt;
    return dto;
  }
}

@Controller('sections')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class SectionController {
  constructor(private readonly sections: SectionService) {}

  @Get()
  async findAll(@Query('courseId') courseId?: string): Promise<SectionResponseDto[]> {
    const all = await this.sections.findAll(courseId);
    return all.map((s) => SectionResponseDto.fromEntity(s));
  }

  @Post()
  async create(@Body() body: CreateSectionDto, @Req() req: any): Promise<SectionResponseDto> {
    const userId = req.user.userId;
    const userRole = req.user.role as UserRole;
    const created = await this.sections.create(
      body.title,
      body.courseId,
      userId,
      userRole,
      body.description,
      body.order,
    );
    return SectionResponseDto.fromEntity(created);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateSectionDto,
    @Req() req: any,
  ): Promise<SectionResponseDto> {
    const userId = req.user.userId;
    const userRole = req.user.role as UserRole;
    const updated = await this.sections.update(id, userId, userRole, {
      title: body.title,
      description: body.description,
      order: body.order,
    });
    return SectionResponseDto.fromEntity(updated);
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: any): Promise<void> {
    const userId = req.user.userId;
    const userRole = req.user.role as UserRole;
    await this.sections.softDelete(id, userId, userRole);
  }
}
