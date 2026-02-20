import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SubscriptionService } from './subscription.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { CreateOrderDto, VerifyPaymentDto } from './dto';

// DTO for snake_case support
class CreateOrderBodyDto {
  plan_tier?: string;
  planTier?: string;
  billing_cycle?: string;
  billingCycle?: string;
}

class VerifyPaymentBodyDto {
  order_id?: string;
  orderId?: string;
  payment_id?: string;
  paymentId?: string;
  signature?: string;
}

@ApiTags('Subscription')
@Controller('subscription')
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Public()
  @Get('plans')
  @ApiOperation({ summary: 'Get all subscription plans' })
  @ApiResponse({ status: 200, description: 'List of subscription plans' })
  async getPlans() {
    const plans = await this.subscriptionService.getPlans();
    return { success: true, data: plans };
  }

  @Public()
  @Get('plans/:id')
  @ApiOperation({ summary: 'Get plan by ID' })
  async getPlanById(@Param('id', ParseIntPipe) id: number) {
    const plan = await this.subscriptionService.getPlanById(id);
    return { success: true, data: plan };
  }

  @UseGuards(JwtAuthGuard)
  @Get('my-subscription')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user subscription' })
  async getMySubscription(@CurrentUser() user: CurrentUserData) {
    const subscription = await this.subscriptionService.getCurrentSubscription(user.userId);
    return { success: true, data: subscription };
  }

  @UseGuards(JwtAuthGuard)
  @Get('current')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user subscription (alias)' })
  async getCurrentSubscription(@CurrentUser() user: CurrentUserData) {
    const subscription = await this.subscriptionService.getCurrentSubscription(user.userId);
    return { success: true, data: subscription };
  }

  @UseGuards(JwtAuthGuard)
  @Get('usage-stats')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get usage statistics' })
  async getUsageStats(@CurrentUser() user: CurrentUserData) {
    const credits = await this.subscriptionService.checkCredits(user.userId);
    return { 
      success: true, 
      data: {
        ...credits,
        usageStats: {
          backtestsUsed: 0,
          strategiesCreated: 0,
          deploymentsActive: 0,
        }
      }
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('credits')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Check remaining credits' })
  async checkCredits(@CurrentUser() user: CurrentUserData) {
    const credits = await this.subscriptionService.checkCredits(user.userId);
    return { success: true, data: credits };
  }

  @UseGuards(JwtAuthGuard)
  @Post('create-order')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a payment order' })
  @ApiResponse({ status: 201, description: 'Payment order created' })
  async createOrder(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateOrderBodyDto,
  ) {
    const planTier = dto.plan_tier || dto.planTier || 'basic';
    const billingCycle = dto.billing_cycle || dto.billingCycle || 'monthly';
    const result = await this.subscriptionService.createOrder(user.userId, { planTier, billingCycle } as CreateOrderDto);
    return { success: true, data: result };
  }

  @UseGuards(JwtAuthGuard)
  @Post('verify-payment')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify payment and activate subscription' })
  @ApiResponse({ status: 200, description: 'Payment verified' })
  async verifyPayment(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: VerifyPaymentBodyDto,
  ) {
    const orderId = dto.order_id || dto.orderId || '';
    const paymentId = dto.payment_id || dto.paymentId || '';
    const signature = dto.signature || '';
    const result = await this.subscriptionService.verifyPayment(user.userId, { orderId, paymentId, signature } as VerifyPaymentDto);
    return { success: true, data: result };
  }

  @UseGuards(JwtAuthGuard)
  @Post('cancel')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel current subscription' })
  async cancelCurrentSubscription(@CurrentUser() user: CurrentUserData) {
    const result = await this.subscriptionService.cancelCurrentSubscription(user.userId);
    return { success: true, message: result.message };
  }

  @UseGuards(JwtAuthGuard)
  @Post('cancel/:id')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel subscription by ID' })
  async cancelSubscription(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const result = await this.subscriptionService.cancelSubscription(user.userId, id);
    return { success: true, message: result.message };
  }

  @UseGuards(JwtAuthGuard)
  @Get('payments')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get payment history' })
  async getPaymentHistory(@CurrentUser() user: CurrentUserData) {
    const payments = await this.subscriptionService.getPaymentHistory(user.userId);
    return { success: true, data: payments };
  }
}

// Separate controller for /subscriptions endpoints (plural)
@ApiTags('Subscriptions')
@Controller('subscriptions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SubscriptionsController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Get('current')
  @ApiOperation({ summary: 'Get current subscription' })
  async getCurrentSubscription(@CurrentUser() user: CurrentUserData) {
    const subscription = await this.subscriptionService.getCurrentSubscription(user.userId);
    return { success: true, data: subscription };
  }

  @Get('usage')
  @ApiOperation({ summary: 'Get usage stats' })
  async getUsage(@CurrentUser() user: CurrentUserData) {
    const credits = await this.subscriptionService.checkCredits(user.userId);
    return { 
      success: true, 
      data: {
        ...credits,
        usageStats: {
          backtestsUsed: 0,
          strategiesCreated: 0,
          deploymentsActive: 0,
        }
      }
    };
  }
}
