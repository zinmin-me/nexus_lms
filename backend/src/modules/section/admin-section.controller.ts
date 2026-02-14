import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsOptional } from 'class-validator';
import { SectionService } from './section.service';
import { SectionResponseDto } from './instructor-section.controller';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

class OverrideSectionDto {
    @IsOptional()
    @IsBoolean()
    isPublished?: boolean;

    @IsOptional()
    @IsBoolean()
    isLocked?: boolean;
}

@Controller('admin/sections')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminSectionController {
    constructor(private readonly sectionService: SectionService) { }

    @Get()
    async findAll(): Promise<SectionResponseDto[]> {
        const sections = await this.sectionService.findAll();
        return sections.map((s) => SectionResponseDto.fromEntity(s));
    }

    @Patch(':id/override')
    async override(
        @Param('id') id: string,
        @Body() body: OverrideSectionDto,
    ): Promise<SectionResponseDto> {
        // Admin can override any section without ownership check
        const section = await this.sectionService.update(
            id,
            '', // Empty userId for admin override
            UserRole.ADMIN,
            {
                isPublished: body.isPublished,
                isLocked: body.isLocked,
            },
        );

        const lessonCount = section.lessons?.filter((l) => !l.deletedAt).length || 0;
        return SectionResponseDto.fromEntity(section, lessonCount);
    }
}
