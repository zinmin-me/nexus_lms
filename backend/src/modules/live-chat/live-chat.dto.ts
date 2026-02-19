import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { LiveChatRoomType } from './live-chat-room.entity';

export class CreateRoomDto {
  @IsUUID()
  @IsNotEmpty()
  targetUserId!: string;

  @IsEnum(LiveChatRoomType)
  @IsNotEmpty()
  type!: LiveChatRoomType;

  @IsUUID()
  @IsOptional()
  courseId?: string;
}

export class SendMessageDto {
  @IsUUID()
  @IsNotEmpty()
  roomId!: string;

  @IsString()
  @IsNotEmpty()
  message!: string;
}
