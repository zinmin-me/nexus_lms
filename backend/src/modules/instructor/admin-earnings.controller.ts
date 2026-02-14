import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    Req,
    UseGuards,
} from '@nestjs/common';
import {
    IsNumber,
    IsString,
    IsUUID,
    Min,
} from 'class-validator';
import { AdminEarningsService } from './admin-earnings.service';
import { InstructorEarningService } from './instructor-earning.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

class AdjustEarningDto {
    @IsNumber()
    adjustmentAmount!: number;

    @IsString()
    reason!: string;
}

@Controller('admin/earnings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminEarningsController {
    constructor(
        private readonly adminEarningsService: AdminEarningsService,
        private readonly instructorEarningService: InstructorEarningService,
    ) { }

    /**
     * GET /admin/earnings/overview
     * Get global earnings overview
     */
    @Get('overview')
    async getOverview() {
        return this.adminEarningsService.getGlobalOverview();
    }

    /**
     * GET /admin/earnings/instructors
     * Get all instructors' earnings summary
     */
    @Get('instructors')
    async getInstructors() {
        return this.adminEarningsService.getInstructorsSummary();
    }

    /**
     * PATCH /admin/earnings/:earningId/adjust
     * Adjust an instructor earning
     */
    @Patch(':earningId/adjust')
    async adjustEarning(
        @Param('earningId') earningId: string,
        @Body() body: AdjustEarningDto,
        @Req() req: any,
    ) {
        const adminId = req.user.userId;
        const earning = await this.instructorEarningService.adjustEarning(
            earningId,
            adminId,
            body.adjustmentAmount,
            body.reason,
        );
        return {
            id: earning.id,
            instructorEarning: Number(earning.instructorEarning),
            status: earning.status,
            adjustmentReason: earning.adjustmentReason,
        };
    }
}
