import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from './notification.entity';
import { NotificationService } from './notification.service';
import { NotificationController } from './notification.controller';
import { NotificationEventService } from './notification-event.service';
import { User } from '../user/user.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Notification, User]),
    forwardRef(() => AuthModule),
  ],
  providers: [NotificationService, NotificationEventService],
  controllers: [NotificationController],
  exports: [NotificationService, NotificationEventService],
})
export class NotificationModule {}
