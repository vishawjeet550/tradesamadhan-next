import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { BacktestService } from './backtest.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { StartBacktestDto } from './dto';

@ApiTags('Backtesting')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('backtesting')
export class BacktestController {
  constructor(private readonly backtestService: BacktestService) {}

  @Post('start')
  @ApiOperation({ summary: 'Start a new backtest' })
  @ApiResponse({ status: 201, description: 'Backtest started successfully' })
  async startBacktest(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: StartBacktestDto,
  ) {
    const result = await this.backtestService.startBacktest(user.userId, dto);
    return { success: true, data: result };
  }

  @Get('user/all')
  @ApiOperation({ summary: 'Get all backtests for user' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  async getUserBacktests(
    @CurrentUser() user: CurrentUserData,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('status') status?: string,
  ) {
    const pageLimit = limit || 10;
    const pageOffset = offset || 0;
    const page = Math.floor(pageOffset / pageLimit) + 1;
    
    const result = await this.backtestService.getBacktestRuns(user.userId, {
      page,
      limit: pageLimit,
      status,
    });
    
    const total = result.meta.total;
    
    // Transform to match Python API format
    return {
      success: true,
      data: {
        backtests: result.data,
        pagination: {
          total,
          limit: pageLimit,
          offset: pageOffset,
          has_more: (pageOffset + pageLimit) < total,
        },
      },
    };
  }

  @Get('runs')
  @ApiOperation({ summary: 'Get all backtest runs' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'strategyId', required: false, type: Number })
  async getBacktestRuns(
    @CurrentUser() user: CurrentUserData,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('strategyId') strategyId?: number,
  ) {
    const result = await this.backtestService.getBacktestRuns(user.userId, {
      page,
      limit,
      strategyId,
    });
    return { success: true, ...result };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get backtest by ID' })
  @ApiResponse({ status: 200, description: 'Backtest details' })
  @ApiResponse({ status: 404, description: 'Backtest not found' })
  async getBacktestById(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const result = await this.backtestService.getBacktestRunById(user.userId, id);
    // Extract transactions to match Python API format
    const { trades, ...backtestData } = result;
    return { 
      success: true, 
      data: backtestData,
      transactions: trades || [],
    };
  }

  @Get('runs/:id')
  @ApiOperation({ summary: 'Get backtest run by ID (alias)' })
  @ApiResponse({ status: 200, description: 'Backtest run details' })
  @ApiResponse({ status: 404, description: 'Backtest run not found' })
  async getBacktestRunById(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const result = await this.backtestService.getBacktestRunById(user.userId, id);
    // Extract transactions to match Python API format
    const { trades, ...backtestData } = result;
    return { 
      success: true, 
      data: backtestData,
      transactions: trades || [],
    };
  }

  @Get('runs/:id/trades')
  @ApiOperation({ summary: 'Get trades for a backtest run' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getBacktestTrades(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const result = await this.backtestService.getBacktestTrades(user.userId, id, { page, limit });
    return { success: true, ...result };
  }

  @Post('runs/:id/cancel')
  @ApiOperation({ summary: 'Cancel a running backtest' })
  async cancelBacktest(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const result = await this.backtestService.cancelBacktest(user.userId, id);
    return { success: true, data: result };
  }

  @Delete('runs/:id')
  @ApiOperation({ summary: 'Delete a backtest run' })
  async deleteBacktest(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const result = await this.backtestService.deleteBacktest(user.userId, id);
    return { success: true, data: result };
  }
}

// Trading controller for /trading endpoints
@ApiTags('Trading')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('trading')
export class TradingController {
  constructor(private readonly backtestService: BacktestService) {}

  @Post('backtest/start')
  @ApiOperation({ summary: 'Start a new backtest' })
  async startBacktest(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: StartBacktestDto,
  ) {
    const result = await this.backtestService.startBacktest(user.userId, dto);
    return { success: true, data: result };
  }

  @Get('backtest/:id')
  @ApiOperation({ summary: 'Get backtest by ID' })
  async getBacktest(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const result = await this.backtestService.getBacktestRunById(user.userId, id);
    return { success: true, data: result };
  }

  @Get('backtest/:id/trades')
  @ApiOperation({ summary: 'Get backtest trades' })
  async getBacktestTrades(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    const page = offset !== undefined ? Math.floor(offset / (limit || 10)) + 1 : 1;
    const result = await this.backtestService.getBacktestTrades(user.userId, id, { page, limit });
    return { success: true, ...result };
  }

  @Get('backtests')
  @ApiOperation({ summary: 'Get all backtests' })
  async getBacktests(
    @CurrentUser() user: CurrentUserData,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('strategy_id') strategyId?: number,
  ) {
    const result = await this.backtestService.getBacktestRuns(user.userId, {
      page,
      limit,
      strategyId,
    });
    return { success: true, ...result };
  }

  // Live trading endpoints (placeholder - can be implemented later)
  @Post('live/start')
  @ApiOperation({ summary: 'Start live trading' })
  async startLiveTrading(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: any,
  ) {
    return { 
      success: false, 
      message: 'Live trading is not yet implemented',
      data: null 
    };
  }

  @Post('live/stop/:strategyId')
  @ApiOperation({ summary: 'Stop live trading' })
  async stopLiveTrading(
    @CurrentUser() user: CurrentUserData,
    @Param('strategyId', ParseIntPipe) strategyId: number,
  ) {
    return { success: true, message: 'Live trading stopped' };
  }

  @Get('live/status/:strategyId')
  @ApiOperation({ summary: 'Get live trading status' })
  async getLiveTradingStatus(
    @CurrentUser() user: CurrentUserData,
    @Param('strategyId', ParseIntPipe) strategyId: number,
  ) {
    return { success: true, data: { status: 'stopped', strategyId } };
  }

  @Get('live/positions')
  @ApiOperation({ summary: 'Get live positions' })
  async getLivePositions(@CurrentUser() user: CurrentUserData) {
    return { success: true, data: [] };
  }

  @Get('live/sessions')
  @ApiOperation({ summary: 'Get live trading sessions' })
  async getLiveSessions(@CurrentUser() user: CurrentUserData) {
    return { success: true, data: [], sessions: [] };
  }
}
