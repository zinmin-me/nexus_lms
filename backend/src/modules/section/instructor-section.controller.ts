import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Req,
    UseGuards,
    BadRequestException,
} from '@nestjs/common';
import {
    IsNotEmpty,
    IsOptional,
    IsUUID,
    IsInt,
    Min,
    IsBoolean,
    IsDateString,
    ValidateIf,
} from 'class-validator';
import { SectionService } from './section.service';
import { Section } from './section.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

class CreateSectionDto {
    @IsNotEmpty()
    title!: string;

    @IsOptional()
    description?: string;

    @IsOptional()
    @IsInt()
    @Min(1)
    order?: number;

    @IsOptional()
    @IsBoolean()
    isPublished?: boolean;

    @IsOptional()
    @IsBoolean()
    isLocked?: boolean;

    @IsOptional()
    @ValidateIf((o) => o.isLocked === true)
    @IsDateString()
    unlockAt?: string;
}

class UpdateSectionDto {
    @IsOptional()
    @IsNotEmpty()
    title?: string;

    @IsOptional()
    description?: string;

    @IsOptional()
    @IsInt()
    @Min(1)
    order?: number;

    @IsOptional()
    @IsBoolean()
    isPublished?: boolean;

    @IsOptional()
    @IsBoolean()
    isLocked?: boolean;

    @IsOptional()
    @ValidateIf((o) => o.isLocked === true)
    @IsDateString()
    unlockAt?: string | null;
}

class ReorderSectionsDto {
    @IsUUID()
    @IsNotEmpty()
    courseId!: string;

    @IsNotEmpty()
    sections!: Array<{ sectionId: string; order: number }>;
}

export class SectionResponseDto {
    id!: string;
    title!: string;
    description?: string;
    order!: number;
    isPublished!: boolean;
    isLocked!: boolean;
    unlockAt?: Date;
    courseId!: string;
    lessonCount?: number;
    createdAt!: Date;
    updatedAt!: Date;

    static fromEntity(section: Section, lessonCount?: number): SectionResponseDto {
        const dto = new SectionResponseDto();
        dto.id = section.id;
        dto.title = section.title;
        dto.description = section.description;
        dto.order = section.order;
        dto.isPublished = section.isPublished;
        dto.isLocked = section.isLocked;
        dto.unlockAt = section.unlockAt;
        dto.courseId = section.courseId;
        dto.lessonCount = lessonCount;
        dto.createdAt = section.createdAt;
        dto.updatedAt = section.updatedAt;
        return dto;
    }
}

@Controller('instructor/courses/:courseId/sections')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class InstructorSectionController {
    constructor(private readonly sectionService: SectionService) { }

    @Get()
    async findAll(
        @Param('courseId') courseId: string,
        @Req() req: any,
    ): Promise<SectionResponseDto[]> {
        // Validate UUID format
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!courseId || !uuidRegex.test(courseId)) {
            throw new BadRequestException('courseId must be a valid UUID');
        }

        const userId = req.user.userId;
        const userRole = req.user.role as UserRole;

        // Verify access
        await this.sectionService.verifyCourseAccess(courseId, userId, userRole);

        const sections = await this.sectionService.findAll(courseId, true);

        // Get lesson counts for each section
        const sectionsWithCounts = sections.map((section) => {
            const lessonCount = section.lessons?.filter((l) => !l.deletedAt).length || 0;
            return SectionResponseDto.fromEntity(section, lessonCount);
        });

        return sectionsWithCounts;
    }

    @Post()
    async create(
        @Param('courseId') courseId: string,
        @Body() body: CreateSectionDto,
        @Req() req: any,
    ): Promise<SectionResponseDto> {
        // Validate UUID format
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!courseId || !uuidRegex.test(courseId)) {
            throw new BadRequestException('courseId must be a valid UUID');
        }

        const userId = req.user.userId;
        const userRole = req.user.role as UserRole;

        const section = await this.sectionService.create(
            body.title,
            courseId,
            userId,
            userRole,
            body.description,
            body.order,
            body.isPublished ?? false,
            body.isLocked ?? false,
            body.unlockAt ? new Date(body.unlockAt) : undefined,
        );

        return SectionResponseDto.fromEntity(section, 0);
    }

    @Patch(':id')
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('courseId') courseId: string,
        @Body() body: UpdateSectionDto,
        @Req() req: any,
    ): Promise<SectionResponseDto> {
        // Validate UUID format
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!courseId || !uuidRegex.test(courseId)) {
            throw new BadRequestException('courseId must be a valid UUID');
        }

        const userId = req.user.userId;
        const userRole = req.user.role as UserRole;

        const section = await this.sectionService.update(id, userId, userRole, {
            title: body.title,
            description: body.description,
            order: body.order,
            isPublished: body.isPublished,
            isLocked: body.isLocked,
            unlockAt: body.unlockAt === null ? null : (body.unlockAt ? new Date(body.unlockAt) : undefined),
        });

        const lessonCount = section.lessons?.filter((l) => !l.deletedAt).length || 0;
        return SectionResponseDto.fromEntity(section, lessonCount);
    }

    @Post('reorder')
    async reorder(
        @Param('courseId') courseId: string,
        @Body() body: { sections: Array<{ sectionId: string; order: number }> },
        @Req() req: any,
    ): Promise<SectionResponseDto[]> {
        // Validate UUID format
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!courseId || !uuidRegex.test(courseId)) {
            throw new BadRequestException('courseId must be a valid UUID');
        }

        const userId = req.user.userId;
        const userRole = req.user.role as UserRole;

        const sections = await this.sectionService.reorder(
            courseId,
            userId,
            userRole,
            body.sections,
        );

        return sections.map((s) => SectionResponseDto.fromEntity(s));
    }

    @Delete(':id')
    async remove(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('courseId') courseId: string,
        @Req() req: any,
    ): Promise<{ message: string }> {
        // Validate UUID format
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!courseId || !uuidRegex.test(courseId)) {
            throw new BadRequestException('courseId must be a valid UUID');
        }

        const userId = req.user.userId;
        const userRole = req.user.role as UserRole;

        await this.sectionService.softDelete(id, userId, userRole);
        return { message: 'Section deleted successfully' };
    }
}
