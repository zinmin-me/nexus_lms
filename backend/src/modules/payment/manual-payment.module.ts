import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ManualPayment } from './manual-payment.entity';
import { ManualPaymentService } from './manual-payment.service';
import { ManualPaymentController } from './manual-payment.controller';
import { User } from '../user/user.entity';
import { Bank } from './bank.entity';
import { AdminAuditLog } from '../admin/admin-audit-log.entity';
import { WalletModule } from '../wallet/wallet.module';
import { BankModule } from './bank.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ManualPayment, User, Bank, AdminAuditLog]),
    WalletModule,
    BankModule,
    AuthModule,
    NotificationModule,
  ],
  providers: [ManualPaymentService],
  controllers: [ManualPaymentController],
  exports: [ManualPaymentService],
})
export class ManualPaymentModule {}
