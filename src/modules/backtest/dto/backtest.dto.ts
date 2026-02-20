import { IsNumber, IsOptional, IsDateString, IsString, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StartBacktestDto {
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsNumber()
  strategyId?: number;

  @ApiPropertyOptional({ example: 1, description: 'snake_case alias' })
  @IsOptional()
  @IsNumber()
  strategy_id?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ example: 'minute' })
  @IsOptional()
  @IsString()
  granularity?: string;

  @ApiPropertyOptional({ example: 100000 })
  @IsOptional()
  @IsNumber()
  initialCapital?: number;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsNumber()
  initial_capital?: number;

  // Trade config can be passed directly for inline backtesting
  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  tradeConfig?: Record<string, any>;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsObject()
  trade_config?: Record<string, any>;
}

export class BacktestRunResponse {
  @ApiProperty()
  id: number;

  @ApiProperty()
  strategyId: number;

  @ApiProperty()
  status: string;

  @ApiProperty()
  message: string;
}

export class BacktestResultDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  strategyId: number;

  @ApiProperty()
  status: string;

  @ApiProperty()
  totalProfit: number;

  @ApiProperty()
  totalTrades: number;

  @ApiProperty()
  winningTrades: number;

  @ApiProperty()
  losingTrades: number;

  @ApiProperty()
  winRate: number;

  @ApiProperty()
  maxDrawdown: number;

  @ApiProperty()
  equityCurve: number[];

  @ApiProperty()
  trades: any[];
}
