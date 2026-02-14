import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bank } from './bank.entity';
import { BankService } from './bank.service';
import { BankController } from './bank.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [TypeOrmModule.forFeature([Bank]), AuthModule],
  providers: [BankService],
  controllers: [BankController],
  exports: [BankService],
})
export class BankModule {}
