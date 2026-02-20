import { IsString, IsOptional, IsEnum, IsEmail, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum TicketCategory {
  TECHNICAL = 'technical',
  BILLING = 'billing',
  BROKER = 'broker',
  STRATEGY = 'strategy',
  BACKTEST = 'backtest',
  ACCOUNT = 'account',
  OTHER = 'other',
}

export enum TicketPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export class CreateTicketDto {
  @ApiProperty({ example: 'Unable to connect broker' })
  @IsString()
  subject: string;

  @ApiProperty({ enum: TicketCategory, example: TicketCategory.BROKER })
  @IsEnum(TicketCategory)
  category: TicketCategory;

  @ApiProperty({ example: 'I am facing an error when trying to connect my Zerodha account...' })
  @IsString()
  message: string;

  @ApiPropertyOptional({ enum: TicketPriority, default: TicketPriority.MEDIUM })
  @IsOptional()
  @IsEnum(TicketPriority)
  priority?: TicketPriority;
}

export class UpdateTicketDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  adminResponse?: string;
}

export class ContactFormDto {
  @ApiProperty({ example: 'John Doe' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ example: 'Partnership Inquiry' })
  @IsString()
  subject: string;

  @ApiProperty({ example: 'I would like to discuss a potential partnership...' })
  @IsString()
  message: string;
}

export class TicketResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  ticketNumber: string;

  @ApiProperty()
  subject: string;

  @ApiProperty()
  category: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  priority: string;

  @ApiProperty()
  createdAt: Date;
}
