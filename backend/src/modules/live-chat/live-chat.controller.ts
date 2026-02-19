import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LiveChatService } from './live-chat.service';
import { LiveChatGateway } from './live-chat.gateway';
import { CreateRoomDto } from './live-chat.dto';

@Controller('live-chat')
@UseGuards(AuthGuard('jwt'))
export class LiveChatController {
  constructor(
    private readonly liveChatService: LiveChatService,
    private readonly liveChatGateway: LiveChatGateway,
  ) {}

  @Get('rooms')
  async getRooms(@Request() req: any) {
    return this.liveChatService.getUserRooms(req.user.userId);
  }

  @Post('rooms')
  async createRoom(@Request() req: any, @Body() dto: CreateRoomDto) {
    return this.liveChatService.findOrCreateRoom(
      req.user.userId,
      req.user.role,
      dto.targetUserId,
      dto.type,
      dto.courseId,
    );
  }

  @Get('rooms/:roomId/messages')
  async getMessages(
    @Request() req: any,
    @Param('roomId') roomId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.liveChatService.getMessages(
      roomId,
      req.user.userId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
    );
  }

  @Post('rooms/:roomId/messages')
  async sendMessage(
    @Request() req: any,
    @Param('roomId') roomId: string,
    @Body('message') messageContent: string,
  ) {
    const message = await this.liveChatService.createMessage(
      roomId,
      req.user.userId,
      req.user.role,
      messageContent,
    );

    // Notify via socket (fire and forget or await)
    await this.liveChatGateway.notifyMessage(roomId, message, req.user.userId);

    return message;
  }

  @Patch('rooms/:roomId/read')
  async markAsRead(
    @Request() req: any,
    @Param('roomId') roomId: string,
  ) {
    const count = await this.liveChatService.markAsRead(
      roomId,
      req.user.userId,
    );
    return { marked: count };
  }

  @Get('unread-count')
  async getUnreadCount(@Request() req: any) {
    const count = await this.liveChatService.getUnreadCount(req.user.userId);
    return { count };
  }

  @Get('partners')
  async getPartners(@Request() req: any) {
    return this.liveChatService.getChatPartners(
      req.user.userId,
      req.user.role,
    );
  }
}
