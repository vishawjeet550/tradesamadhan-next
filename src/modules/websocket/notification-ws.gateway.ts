import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, WebSocket } from 'ws';
import { JwtService } from '@nestjs/jwt';
import { IncomingMessage } from 'http';

interface AuthenticatedClient extends WebSocket {
  userId?: number;
  isAuthenticated?: boolean;
}

@WebSocketGateway({
  path: '/api/v1/notifications/ws/notifications',
  cors: { origin: '*' },
})
export class NotificationWsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NotificationWsGateway.name);
  private userClients: Map<number, Set<AuthenticatedClient>> = new Map();

  constructor(private jwtService: JwtService) {}

  afterInit() {
    this.logger.log('Notification WebSocket Gateway initialized');
  }

  handleConnection(client: AuthenticatedClient, request: IncomingMessage) {
    try {
      // Extract token from query string
      const url = new URL(request.url || '', `http://${request.headers.host}`);
      const token = url.searchParams.get('token');

      if (!token) {
        this.logger.warn('Client connected without token');
        client.send(JSON.stringify({ type: 'error', message: 'Authentication required' }));
        client.close();
        return;
      }

      // Verify token
      const payload = this.jwtService.verify(token);
      const userId = payload.sub;

      client.userId = userId;
      client.isAuthenticated = true;

      // Add to user's client list
      if (!this.userClients.has(userId)) {
        this.userClients.set(userId, new Set());
      }
      this.userClients.get(userId)!.add(client);

      this.logger.log(`User ${userId} connected to notifications`);
      
      // Send connection success
      client.send(JSON.stringify({
        type: 'connected',
        data: { userId, message: 'Connected to notification service' }
      }));

      // Send any pending notifications count
      this.sendNotificationCount(client, userId);
    } catch (error) {
      this.logger.error(`Auth error: ${error.message}`);
      client.send(JSON.stringify({ type: 'error', message: 'Invalid token' }));
      client.close();
    }
  }

  handleDisconnect(client: AuthenticatedClient) {
    if (client.userId) {
      const userSockets = this.userClients.get(client.userId);
      if (userSockets) {
        userSockets.delete(client);
        if (userSockets.size === 0) {
          this.userClients.delete(client.userId);
        }
      }
      this.logger.log(`User ${client.userId} disconnected from notifications`);
    }
  }

  @SubscribeMessage('ping')
  handlePing() {
    return { type: 'pong', timestamp: Date.now() };
  }

  @SubscribeMessage('mark_read')
  handleMarkRead(client: AuthenticatedClient, data: { notificationId: number }) {
    if (!client.isAuthenticated) {
      return { type: 'error', message: 'Not authenticated' };
    }
    // Would mark notification as read in DB
    return { type: 'marked_read', data: { notificationId: data.notificationId } };
  }

  private async sendNotificationCount(client: AuthenticatedClient, userId: number) {
    // Mock unread count - in production, query from database
    const unreadCount = 0;
    client.send(JSON.stringify({
      type: 'notification_count',
      data: { unreadCount }
    }));
  }

  // Public method to send notification to a specific user
  sendNotificationToUser(userId: number, notification: any) {
    const userSockets = this.userClients.get(userId);
    if (userSockets) {
      const message = JSON.stringify({
        type: 'notification',
        data: notification
      });
      
      userSockets.forEach((client) => {
        try {
          if (client.readyState === WebSocket.OPEN) {
            client.send(message);
          }
        } catch (error) {
          this.logger.error(`Error sending notification: ${error.message}`);
        }
      });
    }
  }

  // Broadcast to all connected users
  broadcastNotification(notification: any) {
    const message = JSON.stringify({
      type: 'broadcast',
      data: notification
    });

    this.userClients.forEach((clients) => {
      clients.forEach((client) => {
        try {
          if (client.readyState === WebSocket.OPEN) {
            client.send(message);
          }
        } catch (error) {
          this.logger.error(`Error broadcasting: ${error.message}`);
        }
      });
    });
  }

  isUserConnected(userId: number): boolean {
    return this.userClients.has(userId) && this.userClients.get(userId)!.size > 0;
  }
}
