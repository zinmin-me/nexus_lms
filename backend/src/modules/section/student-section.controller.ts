import {
    Controller,
    Get,
    Param,
    UseGuards,
    Req,
    NotFoundException,
} from '@nestjs/common';
import { IsUUID } from 'class-validator';
import { SectionService } from './section.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, In } from 'typeorm';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';

class StudentSectionResponseDto {
    id!: string;
    title!: string;
    description?: string;
    order!: number;
    isLocked!: boolean;
    unlockAt?: Date;
    progress!: {
        progress: number;
        completedLessons: number;
        totalLessons: number;
        completedAt?: Date;
    };
    lessons!: Array<{
        id: string;
        title: string;
        order: number;
        type: string;
        isPreview: boolean;
    }>;
}

@Controller('student/courses/:courseId/sections')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class StudentSectionController {
    constructor(
        private readonly sectionService: SectionService,
        @InjectRepository(Enrollment)
        private readonly enrollments: Repository<Enrollment>,
    ) { }

    @Get()
    async findAll(
        @Param('courseId') courseId: string,
        @Req() req: any,
    ): Promise<StudentSectionResponseDto[]> {
        const userId = req.user.userId;

        // Verify enrollment (ACTIVE or COMPLETED – students can review finished courses)
        const enrollment = await this.enrollments.findOne({
            where: {
                courseId,
                studentId: userId,
                status: In([EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]),
                deletedAt: IsNull(),
            },
        });

        if (!enrollment) {
            throw new NotFoundException(
                'You are not enrolled in this course or enrollment is not active',
            );
        }

        // Get sections (only published for students)
        const sections = await this.sectionService.findForCourse(
            courseId,
            userId,
            UserRole.STUDENT,
            false,
        );

        // Get progress for each section
        const sectionsWithProgress = await Promise.all(
            sections.map(async (section) => {
                const progress = await this.sectionService.calculateProgress(
                    section.id,
                    enrollment.id,
                );

                const lessons = (section.lessons || [])
                    .filter((l) => !l.deletedAt && l.isPublished)
                    .sort((a, b) => a.order - b.order)
                    .map((l) => ({
                        id: l.id,
                        title: l.title,
                        order: l.order,
                        type: l.type,
                        isPreview: l.isPreview,
                    }));

                return {
                    id: section.id,
                    title: section.title,
                    description: section.description,
                    order: section.order,
                    isLocked: section.isLocked,
                    unlockAt: section.unlockAt,
                    progress,
                    lessons,
                };
            }),
        );

        return sectionsWithProgress;
    }

    @Get(':id/lessons')
    async getSectionLessons(
        @Param('courseId') courseId: string,
        @Param('id') id: string,
        @Req() req: any,
    ): Promise<{
        section: StudentSectionResponseDto;
    }> {
        const userId = req.user.userId;

        // Verify enrollment (ACTIVE or COMPLETED – students can review finished courses)
        const enrollment = await this.enrollments.findOne({
            where: {
                courseId,
                studentId: userId,
                status: In([EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]),
                deletedAt: IsNull(),
            },
        });

        if (!enrollment) {
            throw new NotFoundException(
                'You are not enrolled in this course or enrollment is not active',
            );
        }

        // Get section
        const section = await this.sectionService.findById(id);
        if (!section || section.deletedAt || section.courseId !== courseId) {
            throw new NotFoundException(`Section with ID ${id} not found`);
        }

        // Check if section is published and accessible
        if (!section.isPublished) {
            throw new NotFoundException('Section is not available');
        }

        // Check if section is locked
        if (section.isLocked) {
            const now = new Date();
            if (!section.unlockAt || section.unlockAt > now) {
                throw new NotFoundException('Section is locked');
            }
        }

        // Get progress
        const progress = await this.sectionService.calculateProgress(
            section.id,
            enrollment.id,
        );

        const lessons = (section.lessons || [])
            .filter((l) => !l.deletedAt && l.isPublished)
            .sort((a, b) => a.order - b.order)
            .map((l) => ({
                id: l.id,
                title: l.title,
                order: l.order,
                type: l.type,
                isPreview: l.isPreview,
            }));

        return {
            section: {
                id: section.id,
                title: section.title,
                description: section.description,
                order: section.order,
                isLocked: section.isLocked,
                unlockAt: section.unlockAt,
                progress,
                lessons,
            },
        };
    }
}
