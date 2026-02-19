import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket, Namespace } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';
import { LiveChatService } from './live-chat.service';
import type { JwtPayload } from '../auth/jwt.strategy';

interface AuthenticatedSocket extends Socket {
  userId: string;
  userRole: string;
  userEmail: string;
}

@WebSocketGateway({
  namespace: '/live-chat',
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class LiveChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Namespace;

  private readonly logger = new Logger(LiveChatGateway.name);
  private readonly onlineUsers = new Map<string, Set<string>>(); // userId -> Set<socketId>

  constructor(
    private readonly jwtService: JwtService,
    private readonly liveChatService: LiveChatService,
  ) {}

  /**
   * Authenticate socket connection using JWT from handshake.
   */
  async handleConnection(client: Socket) {
    try {
      const token =
        (client.handshake.auth as any)?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        this.logger.warn(`Client ${client.id} rejected: no token`);
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify<JwtPayload>(token);
      const authClient = client as AuthenticatedSocket;
      authClient.userId = payload.sub;
      authClient.userRole = payload.role;
      authClient.userEmail = payload.email;

      // Single Device Check
      const activeToken = await this.liveChatService.getActiveToken(payload.sub);
      if (activeToken && activeToken !== token) {
        this.logger.warn(`Client ${client.id} rejected: session expired (token mismatch)`);
        client.disconnect();
        return;
      }

      // Join personal room
      await client.join(`user_${payload.sub}`);

      // Track online status
      if (!this.onlineUsers.has(payload.sub)) {
        this.onlineUsers.set(payload.sub, new Set());
      }
      this.onlineUsers.get(payload.sub)!.add(client.id);

      // Broadcast online status
      this.server.emit('user_online', { userId: payload.sub });

      // Send current online users to new client
      const onlineUserIds = Array.from(this.onlineUsers.keys());
      client.emit('online_users', { userIds: onlineUserIds });

      this.logger.log(
        `Client connected: ${client.id} (user: ${payload.sub}, role: ${payload.role})`,
      );
    } catch (err) {
      this.logger.warn(`Client ${client.id} rejected: invalid token`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const authClient = client as AuthenticatedSocket;
    if (authClient.userId) {
      const sockets = this.onlineUsers.get(authClient.userId);
      if (sockets) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.onlineUsers.delete(authClient.userId);
          // Broadcast offline status
          this.server.emit('user_offline', { userId: authClient.userId });
        }
      }
      this.logger.log(
        `Client disconnected: ${client.id} (user: ${authClient.userId})`,
      );
    }
  }

  /**
   * Force disconnect a user (called when they log in elsewhere).
   */
  disconnectUser(userId: string) {
    const socketIds = this.onlineUsers.get(userId);
    if (socketIds) {
      this.logger.log(`Forcing disconnect for user ${userId} due to new login`);
      // Convert to array to avoid modification issues during iteration (though handleDisconnect handles cleanup)
      const ids = Array.from(socketIds);
      for (const socketId of ids) {
        // Since we are namespaced, 'this.server' is the Namespace object, and 'sockets' is a Map<string, Socket>
        const client = this.server.sockets.get(socketId);
        if (client) {
          client.disconnect(true);
        }
      }
    }
  }

  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    const authClient = client as AuthenticatedSocket;
    try {
      await this.liveChatService.verifyRoomAccess(
        data.roomId,
        authClient.userId,
      );
      await client.join(`room_${data.roomId}`);
      return { success: true };
    } catch {
      return { success: false, error: 'Access denied' };
    }
  }

  @SubscribeMessage('leave_room')
  async handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    await client.leave(`room_${data.roomId}`);
    return { success: true };
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; message: string },
  ) {
    const authClient = client as AuthenticatedSocket;
    try {
      const message = await this.liveChatService.createMessage(
        data.roomId,
        authClient.userId,
        authClient.userRole,
        data.message,
      );

      // Use the shared notification logic
      await this.notifyMessage(data.roomId, message, authClient.userId);

      return { success: true, message };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to send message';
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Public method to broadcast a message to room participants.
   * Can be called from Controller (REST) or Gateway (Socket).
   */
  async notifyMessage(roomId: string, message: any, senderId: string) {
    try {
      // Get room to find other participant
      // We use verifyRoomAccess to fetch the room with participants loaded
      const room = await this.liveChatService.verifyRoomAccess(
        roomId,
        senderId,
      );
      const otherUserId = this.liveChatService.getOtherParticipantId(
        room,
        senderId,
      );

      // Emit to the room (for anyone who joined it)
      this.server.to(`room_${roomId}`).emit('receive_message', message);

      // Also emit directly to both users' personal rooms
      this.server.to(`user_${otherUserId}`).emit('receive_message', message);
      this.server.to(`user_${senderId}`).emit('receive_message', message);

      // Update unread count for the other user
      const unreadCount = await this.liveChatService.getUnreadCount(otherUserId);
      this.server.to(`user_${otherUserId}`).emit('unread_count', { count: unreadCount });
    } catch (err) {
      this.logger.error(`Failed to notify message for room ${roomId}:`, err);
    }
  }

  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; isTyping: boolean },
  ) {
    const authClient = client as AuthenticatedSocket;
    try {
      const room = await this.liveChatService.verifyRoomAccess(
        data.roomId,
        authClient.userId,
      );
      const otherUserId = this.liveChatService.getOtherParticipantId(
        room,
        authClient.userId,
      );

      this.server.to(`user_${otherUserId}`).emit('typing', {
        roomId: data.roomId,
        userId: authClient.userId,
        isTyping: data.isTyping,
      });

      return { success: true };
    } catch {
      return { success: false };
    }
  }

  @SubscribeMessage('mark_read')
  async handleMarkRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    const authClient = client as AuthenticatedSocket;
    try {
      const count = await this.liveChatService.markAsRead(
        data.roomId,
        authClient.userId,
      );

      const room = await this.liveChatService.verifyRoomAccess(
        data.roomId,
        authClient.userId,
      );
      const otherUserId = this.liveChatService.getOtherParticipantId(
        room,
        authClient.userId,
      );

      // Notify sender that their messages were read
      this.server.to(`user_${otherUserId}`).emit('read_receipt', {
        roomId: data.roomId,
        readBy: authClient.userId,
      });

      // Update unread count for current user
      const unreadCount = await this.liveChatService.getUnreadCount(
        authClient.userId,
      );
      client.emit('unread_count', { count: unreadCount });

      return { success: true, marked: count };
    } catch {
      return { success: false };
    }
  }
}
