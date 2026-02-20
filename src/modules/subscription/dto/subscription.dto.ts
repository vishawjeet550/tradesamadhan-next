import { IsNumber, IsString, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOrderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  planId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  planTier?: string;

  @ApiPropertyOptional({ enum: ['monthly', 'yearly'], default: 'monthly' })
  @IsOptional()
  @IsString()
  billingCycle?: 'monthly' | 'yearly';
}

export class VerifyPaymentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  razorpayOrderId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  orderId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  razorpayPaymentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  razorpaySignature?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  signature?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  planId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  billingCycle?: string;
}

export class CreateSubscriptionDto {
  @ApiProperty()
  @IsNumber()
  planId: number;

  @ApiProperty()
  @IsString()
  billingCycle: 'monthly' | 'yearly';
}

export class OrderResponseDto {
  @ApiProperty()
  orderId: string;

  @ApiProperty()
  amount: number;

  @ApiProperty()
  currency: string;

  @ApiProperty()
  keyId: string;
}
