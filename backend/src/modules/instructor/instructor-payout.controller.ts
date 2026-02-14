import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import {
    IsNumber,
    IsString,
    IsOptional,
    IsEnum,
    Min,
    IsUUID,
} from 'class-validator';
import { InstructorPayoutService } from './instructor-payout.service';
import { PayoutStatus, PayoutMethod } from './instructor-payout.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

enum PayoutCurrency {
    MMK = 'MMK',
    Baht = 'Baht',
    USDT = 'USDT',
}

class RequestPayoutDto {
    @IsNumber()
    @Min(0.01)
    amount!: number;

    @IsOptional()
    @IsEnum(PayoutCurrency)
    currency?: 'MMK' | 'Baht' | 'USDT';
}

class MarkPayoutPaidDto {
    @IsEnum(PayoutMethod)
    paymentMethod!: PayoutMethod;

    @IsString()
    paymentReference!: string;

    @IsString()
    @IsOptional()
    notes?: string;
}

class RejectPayoutDto {
    @IsString()
    reason!: string;
}

@Controller('instructor/payouts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InstructorPayoutController {
    constructor(
        private readonly payoutService: InstructorPayoutService,
    ) { }

    /**
     * POST /instructor/payouts/request
     * Request a payout (Instructor only)
     */
    @Post('request')
    @Roles(UserRole.INSTRUCTOR)
    async requestPayout(
        @Body() body: RequestPayoutDto,
        @Req() req: any,
    ) {
        const instructorId = req.user.userId;
        const payout = await this.payoutService.requestPayout(
            instructorId,
            body.amount,
            body.currency,
        );
        return {
            id: payout.id,
            amount: Number(payout.amount),
            status: payout.status,
            requestedAt: payout.requestedAt,
            createdAt: payout.createdAt,
        };
    }

    /**
     * GET /instructor/payouts
     * Get instructor's payout history
     */
    @Get()
    @Roles(UserRole.INSTRUCTOR)
    async getMyPayouts(@Req() req: any) {
        const instructorId = req.user.userId;
        const payouts = await this.payoutService.getInstructorPayouts(instructorId);
        
        return Promise.all(payouts.map(async (p) => {
            const amountByCurrency = await this.payoutService.getPayoutCurrencyBreakdown(p.id);
            
            return {
                id: p.id,
                amount: Number(p.amount),
                status: p.status,
                paymentMethod: p.paymentMethod,
                paymentReference: p.paymentReference,
                notes: p.notes,
                rejectionReason: p.rejectionReason,
                requestedAt: p.requestedAt,
                approvedAt: p.approvedAt,
                paidAt: p.paidAt,
                createdAt: p.createdAt,
                amountByCurrency,
            };
        }));
    }

    /**
     * GET /instructor/payouts/available-balance
     * Get available balance for payout
     */
    @Get('available-balance')
    @Roles(UserRole.INSTRUCTOR)
    async getAvailableBalance(@Req() req: any) {
        const instructorId = req.user.userId;
        const balance = await this.payoutService.getAvailableBalance(instructorId);
        const balanceByCurrency = await this.payoutService.getAvailableBalanceByCurrency(instructorId);
        return { 
            availableBalance: balance,
            availableBalanceByCurrency: balanceByCurrency,
        };
    }
}

@Controller('admin/payouts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminPayoutController {
    constructor(
        private readonly payoutService: InstructorPayoutService,
    ) { }

    /**
     * GET /admin/payouts
     * Get all payouts (Admin)
     */
    @Get()
    async getAllPayouts(@Query('status') status?: string, @Query('instructorId') instructorId?: string) {
        const payouts = await this.payoutService.getAllPayouts({ 
            status: status as PayoutStatus | undefined, 
            instructorId 
        });
        
        return Promise.all(payouts.map(async (p) => {
            const amountByCurrency = await this.payoutService.getPayoutCurrencyBreakdown(p.id);
            
            return {
                id: p.id,
                instructorId: p.instructorId,
                instructorName: p.instructor?.fullName || p.instructor?.email,
                instructorEmail: p.instructor?.email,
                amount: Number(p.amount),
                status: p.status,
                paymentMethod: p.paymentMethod,
                paymentReference: p.paymentReference,
                notes: p.notes,
                rejectionReason: p.rejectionReason,
                processorName: p.processor?.fullName || p.processor?.email,
                requestedAt: p.requestedAt,
                approvedAt: p.approvedAt,
                paidAt: p.paidAt,
                createdAt: p.createdAt,
                amountByCurrency,
            };
        }));
    }

    /**
     * GET /admin/payouts/:id
     * Get payout details
     */
    @Get(':id')
    async getPayout(@Param('id') id: string) {
        const payout = await this.payoutService.getPayoutById(id);
        return {
            id: payout.id,
            instructorId: payout.instructorId,
            instructorName: payout.instructor?.fullName || payout.instructor?.email,
            instructorEmail: payout.instructor?.email,
            amount: Number(payout.amount),
            status: payout.status,
            paymentMethod: payout.paymentMethod,
            paymentReference: payout.paymentReference,
            notes: payout.notes,
            rejectionReason: payout.rejectionReason,
            processorName: payout.processor?.fullName || payout.processor?.email,
            requestedAt: payout.requestedAt,
            approvedAt: payout.approvedAt,
            paidAt: payout.paidAt,
            createdAt: payout.createdAt,
        };
    }

    /**
     * PATCH /admin/payouts/:id/approve
     * Approve a payout request
     */
    @Patch(':id/approve')
    async approvePayout(@Param('id') id: string, @Req() req: any) {
        const adminId = req.user.userId;
        const payout = await this.payoutService.approvePayout(id, adminId);
        return {
            id: payout.id,
            status: payout.status,
            approvedAt: payout.approvedAt,
        };
    }

    /**
     * PATCH /admin/payouts/:id/paid
     * Mark payout as paid
     */
    @Patch(':id/paid')
    async markAsPaid(
        @Param('id') id: string,
        @Body() body: MarkPayoutPaidDto,
        @Req() req: any,
    ) {
        const adminId = req.user.userId;
        const payout = await this.payoutService.markAsPaid(
            id,
            adminId,
            body.paymentMethod,
            body.paymentReference,
            body.notes,
        );
        return {
            id: payout.id,
            status: payout.status,
            paidAt: payout.paidAt,
            paymentMethod: payout.paymentMethod,
            paymentReference: payout.paymentReference,
        };
    }

    /**
     * PATCH /admin/payouts/:id/reject
     * Reject a payout request
     */
    @Patch(':id/reject')
    async rejectPayout(
        @Param('id') id: string,
        @Body() body: RejectPayoutDto,
        @Req() req: any,
    ) {
        const adminId = req.user.userId;
        const payout = await this.payoutService.rejectPayout(
            id,
            adminId,
            body.reason,
        );
        return {
            id: payout.id,
            status: payout.status,
            rejectionReason: payout.rejectionReason,
        };
    }
}
