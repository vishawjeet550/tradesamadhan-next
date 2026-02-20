import { IsString, IsOptional, IsObject, IsDateString, IsBoolean, IsNumber } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CreateStrategyDto {
  // Support both camelCase and snake_case
  @ApiPropertyOptional({ example: 'My RSI Strategy' })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional({ example: 'My RSI Strategy', description: 'snake_case alias' })
  @IsOptional()
  @IsString()
  display_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  folderName?: string;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsString()
  folder_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  folderId?: number;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsNumber()
  folder_id?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  tradeConfig?: Record<string, any>;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsObject()
  trade_config?: Record<string, any>;

  @ApiPropertyOptional({ enum: ['HISTORIC', 'LIVE', 'PAPER'], default: 'HISTORIC' })
  @IsOptional()
  @IsString()
  runType?: string;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsString()
  run_type?: string;

  @ApiPropertyOptional({ enum: ['PAPER', 'LIVE'], default: 'PAPER' })
  @IsOptional()
  @IsString()
  orderType?: string;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsString()
  order_type?: string;

  @ApiPropertyOptional({ example: 'minute' })
  @IsOptional()
  @IsString()
  granularity?: string;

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

  // Additional fields from frontend
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_individual_deployed_run?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_author_run_have_parallel_cases?: boolean;
}

export class UpdateStrategyDto {
  @ApiPropertyOptional({ example: 'My Updated Strategy' })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsString()
  display_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  folderName?: string;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsString()
  folder_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  tradeConfig?: Record<string, any>;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsObject()
  trade_config?: Record<string, any>;

  @ApiPropertyOptional({ enum: ['HISTORIC', 'LIVE', 'PAPER'] })
  @IsOptional()
  @IsString()
  runType?: string;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsString()
  run_type?: string;

  @ApiPropertyOptional({ enum: ['PAPER', 'LIVE'] })
  @IsOptional()
  @IsString()
  orderType?: string;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsString()
  order_type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  granularity?: string;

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isAdminStrategy?: boolean;

  @ApiPropertyOptional({ description: 'snake_case alias' })
  @IsOptional()
  @IsBoolean()
  is_admin_strategy?: boolean;
}
