import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { User } from '../user/user.entity';
import {
  WalletTransaction,
  WalletTransactionType,
  WalletTransactionSource,
} from './wallet-transaction.entity';
import { AdminAuditLog, AuditAction } from '../admin/admin-audit-log.entity';

@Injectable()
export class WalletService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(WalletTransaction)
    private readonly transactions: Repository<WalletTransaction>,
    @InjectRepository(AdminAuditLog)
    private readonly auditLogs: Repository<AdminAuditLog>,
    private readonly dataSource: DataSource,
  ) {}

  async getBalance(userId: string, currency: 'MMK' | 'Baht' | 'USDT' = 'USDT'): Promise<number> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }
    switch (currency) {
      case 'MMK':
        return Number(user.walletBalanceMMK || 0);
      case 'Baht':
        return Number(user.walletBalanceBaht || 0);
      case 'USDT':
        return Number(user.walletBalanceUSDT || 0);
      default:
        return Number(user.walletBalance || 0); // Legacy fallback
    }
  }

  async getAllBalances(userId: string): Promise<{ MMK: number; Baht: number; USDT: number }> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }
    return {
      MMK: Number(user.walletBalanceMMK || 0),
      Baht: Number(user.walletBalanceBaht || 0),
      USDT: Number(user.walletBalanceUSDT || 0),
    };
  }

  async getTransactions(
    userId: string,
    limit = 50,
  ): Promise<WalletTransaction[]> {
    return this.transactions.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async credit(
    userId: string,
    amount: number,
    source: WalletTransactionSource,
    currency: 'MMK' | 'Baht' | 'USDT' = 'USDT',
    referenceId?: string,
    description?: string,
    adminId?: string,
  ): Promise<WalletTransaction> {
    if (amount <= 0) {
      throw new BadRequestException('Amount must be greater than 0');
    }

    // Ensure amount is a number, not a string
    const creditAmount = Number(amount);
    if (isNaN(creditAmount)) {
      throw new BadRequestException('Invalid amount value');
    }

    return this.dataSource.transaction(async (manager) => {
      // Lock user row for update to prevent race conditions
      const user = await manager.findOne(User, {
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${userId} not found`);
      }

      // Get the appropriate balance field based on currency
      const balanceField = currency === 'MMK' ? 'walletBalanceMMK' : currency === 'Baht' ? 'walletBalanceBaht' : 'walletBalanceUSDT';
      const balanceBefore = Number(user[balanceField] || 0);
      if (isNaN(balanceBefore)) {
        throw new BadRequestException('Invalid wallet balance');
      }

      // Perform numeric addition, not string concatenation
      const balanceAfter = Number((balanceBefore + creditAmount).toFixed(2));

      // Update wallet balance for the specific currency
      const updateData: any = { [balanceField]: balanceAfter };
      // Also update legacy field for backward compatibility
      if (currency === 'USDT') {
        updateData.walletBalance = balanceAfter;
      }
      await manager.update(User, { id: userId }, updateData);

      // Create transaction record
      const transaction = manager.create(WalletTransaction, {
        userId,
        type: WalletTransactionType.CREDIT,
        source,
        amount: creditAmount,
        balanceBefore,
        balanceAfter,
        referenceId,
        description,
        currency,
      });

      const saved = await manager.save(WalletTransaction, transaction);

      // Log admin action if applicable
      if (adminId && source === WalletTransactionSource.ADMIN_ADJUSTMENT) {
        await manager.save(AdminAuditLog, {
          adminId,
          action: AuditAction.WALLET_ADJUSTED,
          targetUserId: userId,
          description: `Wallet credited: ${creditAmount}. Reason: ${description}`,
          metadata: {
            amount: creditAmount,
            balanceBefore,
            balanceAfter,
            transactionId: saved.id,
          },
        });
      }

      return saved;
    });
  }

  async debit(
    userId: string,
    amount: number,
    source: WalletTransactionSource,
    currency: 'MMK' | 'Baht' | 'USDT' = 'USDT',
    referenceId?: string,
    description?: string,
    manager?: EntityManager,
  ): Promise<WalletTransaction> {
    if (amount <= 0) {
      throw new BadRequestException('Amount must be greater than 0');
    }

    // Ensure amount is a number, not a string
    const debitAmount = Number(amount);
    if (isNaN(debitAmount)) {
      throw new BadRequestException('Invalid amount value');
    }

    const executeDebit = async (em: EntityManager) => {
      // Lock user row for update to prevent race conditions
      const user = await em.findOne(User, {
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${userId} not found`);
      }

      // Get the appropriate balance field based on currency
      const balanceField = currency === 'MMK' ? 'walletBalanceMMK' : currency === 'Baht' ? 'walletBalanceBaht' : 'walletBalanceUSDT';
      const balanceBefore = Number(user[balanceField] || 0);
      if (isNaN(balanceBefore)) {
        throw new BadRequestException('Invalid wallet balance');
      }

      if (balanceBefore < debitAmount) {
        throw new BadRequestException(`Insufficient ${currency} wallet balance`);
      }

      // Perform numeric subtraction, not string operation
      const balanceAfter = Number((balanceBefore - debitAmount).toFixed(2));

      // Update wallet balance for the specific currency
      const updateData: any = { [balanceField]: balanceAfter };
      // Also update legacy field for backward compatibility
      if (currency === 'USDT') {
        updateData.walletBalance = balanceAfter;
      }
      await em.update(User, { id: userId }, updateData);

      // Create transaction record
      const transaction = em.create(WalletTransaction, {
        userId,
        type: WalletTransactionType.DEBIT,
        source,
        amount: debitAmount,
        balanceBefore,
        balanceAfter,
        referenceId,
        description,
        currency,
      });

      return em.save(WalletTransaction, transaction);
    };

    if (manager) {
      // Use provided transaction manager
      return executeDebit(manager);
    } else {
      // Create new transaction
      return this.dataSource.transaction(executeDebit);
    }
  }

  async adjustBalance(
    adminId: string,
    userId: string,
    amount: number,
    reason: string,
    currency: 'MMK' | 'Baht' | 'USDT' = 'USDT',
  ): Promise<WalletTransaction> {
    if (amount === 0) {
      throw new BadRequestException('Amount cannot be zero');
    }

    if (amount > 0) {
      return this.credit(
        userId,
        amount,
        WalletTransactionSource.ADMIN_ADJUSTMENT,
        currency,
        undefined,
        reason,
        adminId,
      );
    } else {
      return this.debit(
        userId,
        Math.abs(amount),
        WalletTransactionSource.ADMIN_ADJUSTMENT,
        currency,
        undefined,
        reason,
      );
    }
  }
}
