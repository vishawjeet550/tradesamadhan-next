import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(private prisma: PrismaService) {}

  async checkAdminAccess(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.role !== 'ADMIN') {
      throw new ForbiddenException('Admin access required');
    }

    return true;
  }

  async getUsers(skip: number = 0, limit: number = 50, search?: string) {
    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' as const } },
            { firstName: { contains: search, mode: 'insensitive' as const } },
            { lastName: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          isActive: true,
          isVerified: true,
          createdAt: true,
          lastLogin: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { users, total, skip, limit };
  }

  async deleteUser(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.user.delete({
      where: { id: userId },
    });

    return { success: true, message: 'User deleted successfully' };
  }

  async getSubscriptionStats() {
    const [totalSubscriptions, activeSubscriptions, totalRevenue] = await Promise.all([
      this.prisma.userSubscription.count(),
      this.prisma.userSubscription.count({ where: { status: 'ACTIVE' } }),
      this.prisma.payment.aggregate({
        where: { status: 'SUCCESS' },
        _sum: { amount: true },
      }),
    ]);

    const planCounts = await this.prisma.userSubscription.groupBy({
      by: ['planId'],
      where: { status: 'ACTIVE' },
      _count: true,
    });

    return {
      totalSubscriptions,
      activeSubscriptions,
      totalRevenue: totalRevenue._sum.amount || 0,
      planDistribution: planCounts,
    };
  }

  async getSubscriptionsList(skip: number = 0, limit: number = 50) {
    const [subscriptions, total] = await Promise.all([
      this.prisma.userSubscription.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
          plan: {
            select: {
              id: true,
              name: true,
              tier: true,
            },
          },
        },
      }),
      this.prisma.userSubscription.count(),
    ]);

    return { subscriptions, total, skip, limit };
  }

  async getSystemHealth() {
    const [
      totalUsers,
      totalStrategies,
      totalBacktests,
      totalPayments,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.strategy.count(),
      this.prisma.backtestExecution.count(),
      this.prisma.payment.count({ where: { status: 'SUCCESS' } }),
    ]);

    return {
      database: 'healthy',
      totalUsers,
      totalStrategies,
      totalBacktests,
      totalPayments,
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      timestamp: new Date().toISOString(),
    };
  }
}
