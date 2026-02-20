import { Injectable, NotFoundException, Logger, Optional, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateNotificationDto, NotificationType } from './dto';
import { paginate, PaginationParams } from '../../common/interfaces/pagination.interface';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);
  private notificationGateway: any = null;

  constructor(
    private prisma: PrismaService,
  ) {}

  setGateway(gateway: any) {
    this.notificationGateway = gateway;
  }

  async createNotification(userId: number, dto: CreateNotificationDto) {
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        type: (dto.type || NotificationType.INFO) as any,
        title: dto.title,
        message: dto.message,
        metadata: dto.metadata || {},
      },
    });

    // Send via WebSocket if gateway is available
    if (this.notificationGateway?.sendNotificationToUser) {
      this.notificationGateway.sendNotificationToUser(userId, notification);
    }

    return notification;
  }

  async createSystemNotification(userId: number, title: string, message: string) {
    return this.createNotification(userId, {
      type: NotificationType.SYSTEM,
      title,
      message,
    });
  }

  async createTradeNotification(userId: number, title: string, message: string, metadata?: any) {
    return this.createNotification(userId, {
      type: NotificationType.TRADE,
      title,
      message,
      metadata,
    });
  }

  async createBrokerNotification(userId: number, title: string, message: string, metadata?: any) {
    return this.createNotification(userId, {
      type: NotificationType.BROKER,
      title,
      message,
      metadata,
    });
  }

  async getNotifications(userId: number, params: PaginationParams & { unreadOnly?: boolean }) {
    const page = params.page || 1;
    const limit = params.limit || 20;
    const unreadOnly = params.unreadOnly || false;
    const skip = (page - 1) * limit;

    const where: any = { userId };
    if (unreadOnly) {
      where.isRead = false;
    }

    const [notifications, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        skip: skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where }),
    ]);

    return paginate(notifications, total, page, limit);
  }

  async getUnreadCount(userId: number): Promise<number> {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  async markAsRead(userId: number, notificationId: number) {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    const updated = await this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true, readAt: new Date() },
    });

    return updated;
  }

  async markAllAsRead(userId: number) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });

    return { success: true, message: 'All notifications marked as read' };
  }

  async deleteNotification(userId: number, notificationId: number) {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    await this.prisma.notification.delete({
      where: { id: notificationId },
    });

    return { success: true, message: 'Notification deleted' };
  }

  async clearAllNotifications(userId: number) {
    await this.prisma.notification.deleteMany({
      where: { userId },
    });

    return { success: true, message: 'All notifications cleared' };
  }
}
