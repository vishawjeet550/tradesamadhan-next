import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';
import * as crypto from 'crypto';

@Injectable()
export class RazorpayService {
  private readonly logger = new Logger(RazorpayService.name);
  private razorpay: Razorpay;
  private keyId: string;
  private keySecret: string;

  constructor(private configService: ConfigService) {
    this.keyId = this.configService.get<string>('razorpay.keyId') || '';
    this.keySecret = this.configService.get<string>('razorpay.keySecret') || '';

    if (this.keyId && this.keySecret) {
      this.razorpay = new Razorpay({
        key_id: this.keyId,
        key_secret: this.keySecret,
      });
      this.logger.log('Razorpay initialized');
    } else {
      this.logger.warn('Razorpay credentials not configured');
    }
  }

  getKeyId(): string {
    return this.keyId;
  }

  async createOrder(amount: number, currency: string = 'INR', receipt?: string): Promise<any> {
    if (!this.razorpay) {
      throw new BadRequestException('Razorpay not configured');
    }

    try {
      const order = await this.razorpay.orders.create({
        amount: amount * 100,
        currency,
        receipt: receipt || `receipt_${Date.now()}`,
      });

      this.logger.log(`Created order: ${order.id}`);
      return order;
    } catch (error) {
      this.logger.error(`Failed to create order: ${error.message}`);
      throw new BadRequestException('Failed to create payment order');
    }
  }

  verifyPayment(
    orderId: string,
    paymentId: string,
    signature: string,
  ): boolean {
    const body = orderId + '|' + paymentId;
    const expectedSignature = crypto
      .createHmac('sha256', this.keySecret)
      .update(body)
      .digest('hex');

    return expectedSignature === signature;
  }

  async getPayment(paymentId: string): Promise<any> {
    if (!this.razorpay) {
      throw new BadRequestException('Razorpay not configured');
    }

    try {
      return await this.razorpay.payments.fetch(paymentId);
    } catch (error) {
      this.logger.error(`Failed to fetch payment: ${error.message}`);
      throw new BadRequestException('Failed to fetch payment details');
    }
  }

  async createSubscription(planId: string, customerId?: string): Promise<any> {
    if (!this.razorpay) {
      throw new BadRequestException('Razorpay not configured');
    }

    try {
      const subscriptionOptions: any = {
        plan_id: planId,
        total_count: 12,
        quantity: 1,
      };

      if (customerId) {
        subscriptionOptions.customer_id = customerId;
      }

      const subscription = await this.razorpay.subscriptions.create(subscriptionOptions);
      this.logger.log(`Created subscription: ${subscription.id}`);
      return subscription;
    } catch (error) {
      this.logger.error(`Failed to create subscription: ${error.message}`);
      throw new BadRequestException('Failed to create subscription');
    }
  }

  async cancelSubscription(subscriptionId: string): Promise<any> {
    if (!this.razorpay) {
      throw new BadRequestException('Razorpay not configured');
    }

    try {
      return await this.razorpay.subscriptions.cancel(subscriptionId);
    } catch (error) {
      this.logger.error(`Failed to cancel subscription: ${error.message}`);
      throw new BadRequestException('Failed to cancel subscription');
    }
  }

  async createCustomer(name: string, email: string, contact?: string): Promise<any> {
    if (!this.razorpay) {
      throw new BadRequestException('Razorpay not configured');
    }

    try {
      const customer = await this.razorpay.customers.create({
        name,
        email,
        contact: contact || '',
      });
      this.logger.log(`Created customer: ${customer.id}`);
      return customer;
    } catch (error) {
      this.logger.error(`Failed to create customer: ${error.message}`);
      throw new BadRequestException('Failed to create customer');
    }
  }
}
