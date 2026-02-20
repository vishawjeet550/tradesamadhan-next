import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RazorpayService } from './razorpay.service';
import { CreateOrderDto, VerifyPaymentDto } from './dto';

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private prisma: PrismaService,
    private razorpayService: RazorpayService,
  ) {}

  async getPlans() {
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { priceMonthly: 'asc' },
    });

    // Transform plans to include features object for frontend compatibility
    return plans.map((plan) => ({
      ...plan,
      // Add snake_case aliases for price
      price_monthly: plan.priceMonthly,
      price_yearly: plan.priceYearly,
      // Add lowercase tier for frontend
      tier: plan.tier.toLowerCase(),
      // Create features object with snake_case keys
      features: {
        backtesting_credits: plan.backtestingCredits,
        live_strategies_limit: plan.liveStrategiesLimit,
        paper_trading_enabled: plan.paperTradingEnabled,
        learning_module_access: plan.learningModuleAccess,
        video_content_access: plan.videoContentAccess,
        free_sessions_per_month: plan.freeSessionsPerMonth,
        priority_support: plan.prioritySupport,
        // Additional features expected by frontend
        create_strategies: true,
        strategy_versioning: true,
        realtime_alerts: plan.tier !== 'FREE',
        broker_integration: true,
        risk_management_tools: plan.tier === 'PRO' || plan.tier === 'PREMIUM',
        multi_timeframe_support: true,
        telegram_email_alerts: plan.tier !== 'FREE',
      },
    }));
  }

  async getPlanById(planId: number) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    return plan;
  }

  async getCurrentSubscription(userId: number) {
    const subscription = await this.prisma.userSubscription.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
      },
      include: {
        plan: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!subscription) {
      return null;
    }

    // Transform plan to include features for frontend compatibility
    const plan = subscription.plan;
    return {
      ...subscription,
      plan: {
        ...plan,
        price_monthly: plan.priceMonthly,
        price_yearly: plan.priceYearly,
        tier: plan.tier.toLowerCase(),
        features: {
          backtesting_credits: plan.backtestingCredits,
          live_strategies_limit: plan.liveStrategiesLimit,
          paper_trading_enabled: plan.paperTradingEnabled,
          learning_module_access: plan.learningModuleAccess,
          video_content_access: plan.videoContentAccess,
          free_sessions_per_month: plan.freeSessionsPerMonth,
          priority_support: plan.prioritySupport,
          create_strategies: true,
          strategy_versioning: true,
          realtime_alerts: plan.tier !== 'FREE',
          broker_integration: true,
          risk_management_tools: plan.tier === 'PRO' || plan.tier === 'PREMIUM',
          multi_timeframe_support: true,
          telegram_email_alerts: plan.tier !== 'FREE',
        },
      },
    };
  }

  async createOrder(userId: number, dto: CreateOrderDto) {
    let plan;
    
    // Support lookup by planId or planTier
    if (dto.planId) {
      plan = await this.prisma.subscriptionPlan.findUnique({
        where: { id: dto.planId },
      });
    } else if (dto.planTier) {
      plan = await this.prisma.subscriptionPlan.findFirst({
        where: { tier: dto.planTier.toUpperCase() as any, isActive: true },
      });
    }

    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const amount =
      dto.billingCycle === 'yearly'
        ? Number(plan.priceYearly)
        : Number(plan.priceMonthly);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    const order = await this.razorpayService.createOrder(
      amount,
      'INR',
      `user_${userId}_plan_${plan.id}_${Date.now()}`,
    );

    await this.prisma.payment.create({
      data: {
        userId,
        amount,
        currency: 'INR',
        status: 'PENDING',
        razorpayOrderId: order.id,
        description: `Subscription to ${plan.name} (${dto.billingCycle || 'monthly'})`,
        metadata: {
          planId: plan.id,
          billingCycle: dto.billingCycle || 'monthly',
        },
      },
    });

    return {
      orderId: order.id,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: this.razorpayService.getKeyId(),
      key_id: this.razorpayService.getKeyId(),
      planName: plan.name,
      plan_name: plan.name,
      userEmail: user?.email,
      user_email: user?.email,
      userName: `${user?.firstName} ${user?.lastName}`,
      user_name: `${user?.firstName} ${user?.lastName}`,
    };
  }

  async verifyPayment(userId: number, dto: VerifyPaymentDto) {
    // Support both camelCase and snake_case
    const razorpayOrderId = dto.razorpayOrderId || dto.orderId || '';
    const razorpayPaymentId = dto.razorpayPaymentId || dto.paymentId || '';
    const razorpaySignature = dto.razorpaySignature || dto.signature || '';

    const isValid = this.razorpayService.verifyPayment(
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    );

    if (!isValid) {
      throw new BadRequestException('Invalid payment signature');
    }

    const payment = await this.prisma.payment.findFirst({
      where: { razorpayOrderId: razorpayOrderId, userId },
    });

    if (!payment) {
      throw new NotFoundException('Payment record not found');
    }

    // Get plan from payment metadata if not provided
    let planId = dto.planId;
    if (!planId && payment.metadata && typeof payment.metadata === 'object') {
      const metadata = payment.metadata as { planId?: number };
      planId = metadata.planId;
    }

    if (!planId) {
      throw new BadRequestException('Plan ID is required');
    }

    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    // Get billing cycle from dto or payment metadata
    let billingCycle = dto.billingCycle || 'monthly';
    if (!dto.billingCycle && payment.metadata && typeof payment.metadata === 'object') {
      const metadata = payment.metadata as { billingCycle?: string };
      billingCycle = metadata.billingCycle || 'monthly';
    }

    const startDate = new Date();
    const endDate = new Date();
    if (billingCycle === 'yearly') {
      endDate.setFullYear(endDate.getFullYear() + 1);
    } else {
      endDate.setMonth(endDate.getMonth() + 1);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'SUCCESS',
          razorpayPaymentId: razorpayPaymentId,
          razorpaySignature: razorpaySignature,
        },
      });

      await tx.userSubscription.updateMany({
        where: { userId, status: 'ACTIVE' },
        data: { status: 'INACTIVE' },
      });

      await tx.userSubscription.create({
        data: {
          userId,
          planId: plan.id,
          status: 'ACTIVE',
          billingCycle,
          startDate,
          endDate,
          razorpaySubscriptionId: razorpayPaymentId,
        },
      });
    });

    this.logger.log(`Payment verified for user ${userId}, plan ${plan.name}`);

    return {
      success: true,
      message: 'Payment verified successfully',
      subscription: {
        planId: plan.id,
        planName: plan.name,
        billingCycle,
        startDate,
        endDate,
      },
    };
  }

  async cancelSubscription(userId: number, subscriptionId: number) {
    const subscription = await this.prisma.userSubscription.findFirst({
      where: { id: subscriptionId, userId },
    });

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    if (subscription.status !== 'ACTIVE') {
      throw new BadRequestException('Subscription is not active');
    }

    await this.prisma.userSubscription.update({
      where: { id: subscriptionId },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });

    return {
      success: true,
      message: 'Subscription cancelled successfully',
    };
  }

  async cancelCurrentSubscription(userId: number) {
    const subscription = await this.prisma.userSubscription.findFirst({
      where: { userId, status: 'ACTIVE' },
    });

    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    await this.prisma.userSubscription.update({
      where: { id: subscription.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });

    return {
      success: true,
      message: 'Subscription cancelled successfully',
    };
  }

  async getPaymentHistory(userId: number) {
    const payments = await this.prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return payments;
  }

  async checkCredits(userId: number) {
    const subscription = await this.getCurrentSubscription(userId);

    if (!subscription) {
      return {
        hasSubscription: false,
        backtestCreditsRemaining: 0,
        liveStrategiesRemaining: 0,
        freeSessionsRemaining: 0,
      };
    }

    const plan = subscription.plan;

    return {
      hasSubscription: true,
      planName: plan.name,
      tier: plan.tier,
      backtestCreditsRemaining: plan.backtestingCredits - subscription.backtestCreditsUsed,
      liveStrategiesRemaining: plan.liveStrategiesLimit - subscription.liveStrategiesUsed,
      freeSessionsRemaining: plan.freeSessionsPerMonth - subscription.freeSessionsUsed,
      endDate: subscription.endDate,
    };
  }

  async useBacktestCredit(userId: number) {
    const subscription = await this.prisma.userSubscription.findFirst({
      where: { userId, status: 'ACTIVE' },
      include: { plan: true },
    });

    if (!subscription) {
      throw new BadRequestException('No active subscription');
    }

    if (subscription.backtestCreditsUsed >= subscription.plan.backtestingCredits) {
      throw new BadRequestException('No backtest credits remaining');
    }

    await this.prisma.userSubscription.update({
      where: { id: subscription.id },
      data: {
        backtestCreditsUsed: subscription.backtestCreditsUsed + 1,
      },
    });

    return {
      success: true,
      creditsRemaining: subscription.plan.backtestingCredits - subscription.backtestCreditsUsed - 1,
    };
  }
}
