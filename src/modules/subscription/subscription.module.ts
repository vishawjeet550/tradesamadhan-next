import { Module } from '@nestjs/common';
import { SubscriptionController, SubscriptionsController } from './subscription.controller';
import { SubscriptionService } from './subscription.service';
import { RazorpayService } from './razorpay.service';

@Module({
  controllers: [SubscriptionController, SubscriptionsController],
  providers: [SubscriptionService, RazorpayService],
  exports: [SubscriptionService],
})
export class SubscriptionModule {}
