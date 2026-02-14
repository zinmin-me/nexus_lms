import {
  Body,
  Controller,
  Get,
  Patch,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { IsNumber, IsString, Min } from 'class-validator';
import { WalletService } from './wallet.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

class AdjustWalletDto {
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsString()
  reason!: string;
}

@Controller('wallet')
@UseGuards(JwtAuthGuard)
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('balance')
  async getBalance(@Req() req: any, @Query('currency') currency?: 'MMK' | 'Baht' | 'USDT') {
    const userId = req.user.userId;
    if (currency) {
      const balance = await this.walletService.getBalance(userId, currency);
      return { balance, currency };
    } else {
      // Return all balances
      const balances = await this.walletService.getAllBalances(userId);
      return balances;
    }
  }

  @Get('transactions')
  async getTransactions(@Req() req: any) {
    const userId = req.user.userId;
    const transactions = await this.walletService.getTransactions(userId);
    return transactions.map((t) => ({
      id: t.id,
      type: t.type,
      source: t.source,
      amount: Number(t.amount),
      balanceBefore: Number(t.balanceBefore),
      balanceAfter: Number(t.balanceAfter),
      description: t.description,
      createdAt: t.createdAt,
    }));
  }

  @Patch('adjust')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  async adjustBalance(
    @Body() body: { userId: string; amount: number; reason: string },
    @Req() req: any,
  ) {
    const adminId = req.user.userId;
    const transaction = await this.walletService.adjustBalance(
      adminId,
      body.userId,
      body.amount,
      body.reason,
    );
    return {
      id: transaction.id,
      type: transaction.type,
      amount: Number(transaction.amount),
      balanceBefore: Number(transaction.balanceBefore),
      balanceAfter: Number(transaction.balanceAfter),
      createdAt: transaction.createdAt,
    };
  }
}
