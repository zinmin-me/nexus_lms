import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    Post,
    Query,
    UseGuards,
    Req,
    UseInterceptors,
    UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
    IsNumber,
    IsString,
    IsDateString,
    IsOptional,
    Min,
    IsUUID,
} from 'class-validator';
import { ManualPaymentService } from './manual-payment.service';
import { ManualPaymentStatus } from './manual-payment.entity';
import { BankService } from './bank.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { diskStorage } from 'multer';
import { extname } from 'path';

class CreateManualPaymentDto {
    @IsNumber()
    @Min(0.01)
    amount!: number;

    @IsString()
    @IsOptional()
    currency?: 'MMK' | 'Baht' | 'USDT';

    @IsString()
    @IsOptional()
    network?: string; // For USDT: TRC20, ERC20, BEP20, etc.

    @IsString()
    transactionId!: string;

    @IsUUID()
    bankId!: string;

    @IsString()
    @IsOptional()
    screenshotUrl?: string;

    @IsDateString()
    @IsOptional()
    transactionDate?: string;
}

class ApprovePaymentDto {
    @IsString()
    @IsOptional()
    notes?: string;
}

class RejectPaymentDto {
    @IsString()
    reason!: string;

    @IsString()
    @IsOptional()
    notes?: string;
}

@Controller('manual-payments')
@UseGuards(JwtAuthGuard)
export class ManualPaymentController {
    constructor(
        private readonly manualPaymentService: ManualPaymentService,
        private readonly bankService: BankService,
    ) { }

    @Get('banks')
    async getActiveBanks(
        @Query('currency') currency?: 'MMK' | 'Baht' | 'USDT',
        @Query('network') network?: string,
    ) {
        return this.bankService.findAll(true, currency, network);
    }

    @Post('upload-screenshot')
    @UseInterceptors(
        FileInterceptor('file', {
            storage: diskStorage({
                destination: './uploads/payment-screenshots',
                filename: (req, file, cb) => {
                    const uniqueSuffix =
                        Date.now() + '-' + Math.round(Math.random() * 1e9);
                    const ext = extname(file.originalname);
                    cb(null, `${uniqueSuffix}${ext}`);
                },
            }),
            fileFilter: (req, file, cb) => {
                if (file.mimetype.match(/\/(jpg|jpeg|png|gif|webp)$/)) {
                    cb(null, true);
                } else {
                    cb(new Error('Only image files are allowed'), false);
                }
            },
            limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
        }),
    )
    async uploadScreenshot(@UploadedFile() file: Express.Multer.File) {
        if (!file) {
            throw new Error('No file uploaded');
        }
        return {
            url: `/uploads/payment-screenshots/${file.filename}`,
            filename: file.filename,
        };
    }

    @Post('request')
    async createRequest(
        @Body() body: CreateManualPaymentDto,
        @Req() req: any,
    ) {
        const studentId = req.user.userId;
        const payment = await this.manualPaymentService.createRequest(studentId, {
            amount: body.amount,
            currency: body.currency || 'USDT',
            network: body.network,
            transactionId: body.transactionId,
            bankId: body.bankId,
            screenshotUrl: body.screenshotUrl,
            transactionDate: body.transactionDate ? new Date(body.transactionDate) : new Date(),
        });

        return {
            id: payment.id,
            amount: Number(payment.amount),
            transactionId: payment.transactionId,
            network: payment.network,
            status: payment.status,
            createdAt: payment.createdAt,
        };
    }

    @Get('my-payments')
    async getMyPayments(@Req() req: any) {
        const studentId = req.user.userId;
        const payments = await this.manualPaymentService.getMyPayments(studentId);
        return payments.map((p) => ({
            id: p.id,
            amount: Number(p.amount),
            transactionId: p.transactionId,
            bankId: p.bankId,
            bankName: p.bank?.name,
            bankAccountNumber: p.bank?.accountNumber,
            bankAccountHolder: p.bank?.accountHolder,
            bankNetwork: p.bank?.network,
            currency: p.currency,
            network: p.network,
            screenshotUrl: p.screenshotUrl,
            transactionDate: p.transactionDate,
            status: p.status,
            rejectionReason: p.rejectionReason,
            adminNotes: p.adminNotes,
            reviewedAt: p.reviewedAt,
            createdAt: p.createdAt,
        }));
    }

    @Get()
    @UseGuards(RolesGuard)
    @Roles(UserRole.ADMIN)
    async getAllPayments(
        @Query('status') status?: string,
    ) {
        const payments = await this.manualPaymentService.findAll({
            status: status as ManualPaymentStatus | undefined,
        });
        return payments.map((p) => ({
            id: p.id,
            studentId: p.studentId,
            studentEmail: p.student?.email,
            studentName: p.student?.fullName,
            bankId: p.bankId,
            bankName: p.bank?.name,
            bankAccountNumber: p.bank?.accountNumber,
            bankAccountHolder: p.bank?.accountHolder,
            bankNetwork: p.bank?.network,
            amount: Number(p.amount),
            currency: p.currency,
            network: p.network,
            transactionId: p.transactionId,
            screenshotUrl: p.screenshotUrl,
            transactionDate: p.transactionDate,
            status: p.status,
            rejectionReason: p.rejectionReason,
            adminNotes: p.adminNotes,
            reviewedBy: p.reviewedBy,
            reviewedAt: p.reviewedAt,
            createdAt: p.createdAt,
        }));
    }

    @Get(':id')
    @UseGuards(RolesGuard)
    @Roles(UserRole.ADMIN)
    async getPayment(@Param('id') id: string) {
        const payment = await this.manualPaymentService.findOne(id);
        return {
            id: payment.id,
            studentId: payment.studentId,
            studentEmail: payment.student?.email,
            studentName: payment.student?.fullName,
            bankId: payment.bankId,
            bankName: payment.bank?.name,
            bankAccountNumber: payment.bank?.accountNumber,
            bankAccountHolder: payment.bank?.accountHolder,
            bankNetwork: payment.bank?.network,
            amount: Number(payment.amount),
            currency: payment.currency,
            network: payment.network,
            transactionId: payment.transactionId,
            screenshotUrl: payment.screenshotUrl,
            transactionDate: payment.transactionDate,
            status: payment.status,
            rejectionReason: payment.rejectionReason,
            adminNotes: payment.adminNotes,
            reviewedBy: payment.reviewedBy,
            reviewerName: payment.reviewer?.fullName,
            reviewedAt: payment.reviewedAt,
            createdAt: payment.createdAt,
        };
    }

    @Patch(':id/approve')
    @UseGuards(RolesGuard)
    @Roles(UserRole.ADMIN)
    async approvePayment(
        @Param('id') id: string,
        @Body() body: ApprovePaymentDto,
        @Req() req: any,
    ) {
        const adminId = req.user.userId;
        const payment = await this.manualPaymentService.approve(
            id,
            adminId,
            body.notes,
        );
        return {
            id: payment.id,
            status: payment.status,
            reviewedAt: payment.reviewedAt,
        };
    }

    @Patch(':id/reject')
    @UseGuards(RolesGuard)
    @Roles(UserRole.ADMIN)
    async rejectPayment(
        @Param('id') id: string,
        @Body() body: RejectPaymentDto,
        @Req() req: any,
    ) {
        const adminId = req.user.userId;
        const payment = await this.manualPaymentService.reject(
            id,
            adminId,
            body.reason,
            body.notes,
        );
        return {
            id: payment.id,
            status: payment.status,
            rejectionReason: payment.rejectionReason,
            reviewedAt: payment.reviewedAt,
        };
    }
}
