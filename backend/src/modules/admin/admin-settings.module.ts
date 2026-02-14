import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SystemSetting } from './system-setting.entity';
import { AdminAuditLog } from './admin-audit-log.entity';
import { Payment } from '../payment/payment.entity';
import { SettingsService } from './settings.service';
import { AdminSettingsController } from './admin-settings.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([SystemSetting, AdminAuditLog, Payment]),
  ],
  providers: [SettingsService],
  controllers: [AdminSettingsController],
  exports: [SettingsService],
})
export class AdminSettingsModule {}

