import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { LiveChatRoom } from './live-chat-room.entity';
import { LiveChatMessage } from './live-chat-message.entity';
import { LiveChatService } from './live-chat.service';
import { LiveChatController } from './live-chat.controller';
import { LiveChatGateway } from './live-chat.gateway';
import { User } from '../user/user.entity';
import { Enrollment } from '../enrollment/enrollment.entity';
import { Course } from '../course/course.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([LiveChatRoom, LiveChatMessage, User, Enrollment, Course]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('app.jwtSecret', 'changeme'),
      }),
    }),
  ],
  providers: [LiveChatService, LiveChatGateway],
  controllers: [LiveChatController],
  exports: [LiveChatService, LiveChatGateway],
})
export class LiveChatModule {}
