import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminAuditLog } from './admin-audit-log.entity';
import { User } from '../user/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AdminAuditLog, User])],
  exports: [TypeOrmModule],
})
export class AdminAuditLogModule {}
