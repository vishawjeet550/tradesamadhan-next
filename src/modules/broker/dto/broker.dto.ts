import { IsString, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum BrokerType {
  KITE = 'KITE',
  ZERODHA = 'ZERODHA',
  DHAN = 'DHAN',
  UPSTOX = 'UPSTOX',
  ANGEL_ONE = 'ANGEL_ONE',
  FYERS = 'FYERS',
  ALICE_BLUE = 'ALICE_BLUE',
}

export class BrokerCallbackDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  request_token?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}

export class ConnectBrokerDto {
  @ApiProperty({ enum: BrokerType })
  @IsEnum(BrokerType)
  broker: BrokerType;
}

export class BrokerConnectionResponse {
  @ApiProperty()
  broker: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  connectedAt?: Date;
}
