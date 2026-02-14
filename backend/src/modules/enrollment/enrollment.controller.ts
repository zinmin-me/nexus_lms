import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { EnrollmentService } from './enrollment.service';
import { Enrollment, EnrollmentStatus } from './enrollment.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
  Max,
} from 'class-validator';

class CreateEnrollmentDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  courseId!: string;

  @IsEnum(EnrollmentStatus)
  @IsOptional()
  status?: EnrollmentStatus;
}

class UpdateEnrollmentDto {
  @IsEnum(EnrollmentStatus)
  @IsOptional()
  status?: EnrollmentStatus;

  @IsInt()
  @Min(0)
  @Max(100)
  @IsOptional()
  progress?: number;
}

class EnrollmentResponseDto {
  id!: string;
  studentId!: string;
  studentEmail!: string;
  studentName?: string;
  courseId!: string;
  courseTitle!: string;
  courseInstructor?: string;
  status!: EnrollmentStatus;
  progress!: number;
  completedAt?: Date;
  lastAccessedAt?: Date;
  createdAt!: Date;
  updatedAt!: Date;

  static fromEntity(enrollment: Enrollment): EnrollmentResponseDto {
    const dto = new EnrollmentResponseDto();
    dto.id = enrollment.id;
    dto.studentId = enrollment.studentId;
    dto.studentEmail = enrollment.student?.email ?? '';
    dto.studentName = enrollment.student?.fullName;
    dto.courseId = enrollment.courseId;
    dto.courseTitle = enrollment.course?.title ?? '';
    dto.courseInstructor =
      enrollment.course?.instructor?.fullName ||
      enrollment.course?.instructor?.email;
    dto.status = enrollment.status;
    dto.progress = enrollment.progress;
    dto.completedAt = enrollment.completedAt;
    dto.lastAccessedAt = enrollment.lastAccessedAt;
    dto.createdAt = enrollment.createdAt;
    dto.updatedAt = enrollment.updatedAt;
    return dto;
  }
}

@Controller('enrollments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class EnrollmentController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @Get()
  async findAll(
    @Query('courseId') courseId?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: EnrollmentStatus,
  ): Promise<EnrollmentResponseDto[]> {
    const enrollments = await this.enrollmentService.findAll({
      courseId,
      studentId,
      status,
    });
    return enrollments.map((e) => EnrollmentResponseDto.fromEntity(e));
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<EnrollmentResponseDto> {
    const enrollment = await this.enrollmentService.findOne(id);
    return EnrollmentResponseDto.fromEntity(enrollment);
  }

  @Post()
  async create(
    @Body() body: CreateEnrollmentDto,
  ): Promise<EnrollmentResponseDto> {
    const enrollment = await this.enrollmentService.create(
      body.studentId,
      body.courseId,
      body.status,
    );
    return EnrollmentResponseDto.fromEntity(enrollment);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateEnrollmentDto,
  ): Promise<EnrollmentResponseDto> {
    const enrollment = await this.enrollmentService.update(id, body);
    return EnrollmentResponseDto.fromEntity(enrollment);
  }

  @Delete(':id')
  async delete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.enrollmentService.delete(id);
  }
}
