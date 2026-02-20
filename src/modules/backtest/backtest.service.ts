import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BacktestEngine, BacktestResult, TradeConfig } from './backtest.engine';
import { YFinanceService } from '../market-data/yfinance.service';
import { StartBacktestDto } from './dto';
import { paginate, PaginationParams } from '../../common/interfaces/pagination.interface';

@Injectable()
export class BacktestService {
  private readonly logger = new Logger(BacktestService.name);

  constructor(
    private prisma: PrismaService,
    private backtestEngine: BacktestEngine,
    private yfinanceService: YFinanceService,
  ) {}

  // Helper to convert Prisma Decimal/string to number
  private toNumber(value: any): number {
    if (value === null || value === undefined) return 0;
    if (typeof value === 'number') return value;
    if (typeof value === 'string') return parseFloat(value) || 0;
    if (typeof value?.toNumber === 'function') return value.toNumber();
    return Number(value) || 0;
  }

  // Helper to transform execution results with snake_case fields
  private transformExecution(execution: any) {
    // Convert status to lowercase for frontend compatibility
    const statusLower = execution.status ? execution.status.toLowerCase() : null;
    
    // Extract strategy info
    const strategy = execution.strategy;
    const strategyName = strategy?.displayName || null;
    const tradeConfig = strategy?.tradeConfig || {};
    const instrumentGroups = tradeConfig?.instrumentGroups || [];
    
    // Ensure all numeric fields are proper numbers
    const totalProfit = this.toNumber(execution.totalProfit);
    const totalTrades = this.toNumber(execution.totalTrades);
    const winningTrades = this.toNumber(execution.winningTrades);
    const losingTrades = this.toNumber(execution.losingTrades);
    const winRate = this.toNumber(execution.winRate);
    const avgProfit = this.toNumber(execution.avgProfit);
    const avgLoss = this.toNumber(execution.avgLoss);
    const maxProfit = this.toNumber(execution.maxProfit);
    const maxLoss = this.toNumber(execution.maxLoss);
    const maxDrawdown = this.toNumber(execution.maxDrawdown);
    const longestWinStreak = this.toNumber(execution.longestWinStreak);
    const longestLossStreak = this.toNumber(execution.longestLossStreak);
    const initialCapital = this.toNumber(execution.initialCapital);
    
    return {
      ...execution,
      // Include both lowercase and original status
      status: statusLower,
      statusOriginal: execution.status,
      // ID aliases
      backtest_id: execution.id,
      backtestId: execution.id,
      strategy_id: execution.strategyId,
      start_date: execution.startDate,
      end_date: execution.endDate,
      // Numeric fields as proper numbers (both camelCase and snake_case)
      initialCapital,
      initial_capital: initialCapital,
      totalProfit,
      total_profit: totalProfit,
      totalTrades,
      total_trades: totalTrades,
      winningTrades,
      winning_trades: winningTrades,
      losingTrades,
      losing_trades: losingTrades,
      winRate,
      win_rate: winRate,
      avgProfit,
      avg_profit: avgProfit,
      avgLoss,
      avg_loss: avgLoss,
      maxProfit,
      max_profit: maxProfit,
      maxLoss,
      max_loss: maxLoss,
      maxDrawdown,
      max_drawdown: maxDrawdown,
      longestWinStreak,
      longest_win_streak: longestWinStreak,
      longestLossStreak,
      longest_loss_streak: longestLossStreak,
      equity_curve: execution.equityCurve,
      error_message: execution.errorMessage,
      completed_at: execution.completedAt,
      created_at: execution.createdAt,
      updated_at: execution.updatedAt,
      // Analytics fields (both camelCase and snake_case)
      analyticsByWeekday: execution.analyticsByWeekday || {},
      analytics_by_weekday: execution.analyticsByWeekday || {},
      analyticsByMonth: execution.analyticsByMonth || {},
      analytics_by_month: execution.analyticsByMonth || {},
      analyticsByYear: execution.analyticsByYear || {},
      analytics_by_year: execution.analyticsByYear || {},
      // Strategy info for list views
      strategy_name: strategyName,
      instrument_groups: instrumentGroups,
      // Transform nested strategy if present
      strategy: strategy ? {
        ...strategy,
        display_name: strategy.displayName,
        trade_config: strategy.tradeConfig,
      } : undefined,
    };
  }

  // Helper to transform trade results to match Python TransactionResponse format
  private transformTrade(trade: any) {
    const profitLoss = this.toNumber(trade.profitLoss);
    const entryPrice = this.toNumber(trade.entryPrice);
    const exitPrice = this.toNumber(trade.exitPrice);
    const quantity = this.toNumber(trade.quantity);
    
    return {
      id: trade.id,
      case_id: trade.caseId || 0,
      instrument: trade.instrument,
      instrument_token: trade.instrumentToken || null,
      transaction_type: trade.side || 'BUY',
      quantity: quantity,
      entry_price: entryPrice,
      exit_price: exitPrice,
      entry_time: trade.entryTime,
      exit_time: trade.exitTime,
      profit_loss: profitLoss,
      cumulative_pnl: this.toNumber(trade.cumulativePnl) || profitLoss,
      entry_signal_data: trade.entrySignalData || null,
      exit_signal_data: trade.exitSignalData || null,
      created_at: trade.createdAt,
      // Also include camelCase versions
      backtestExecutionId: trade.backtestExecutionId,
      backtest_execution_id: trade.backtestExecutionId,
      entryTime: trade.entryTime,
      entryPrice: entryPrice,
      exitTime: trade.exitTime,
      exitPrice: exitPrice,
      profitLoss: profitLoss,
      profitLossPercent: this.toNumber(trade.profitLossPercent),
      profit_loss_percent: this.toNumber(trade.profitLossPercent),
    };
  }

  async startBacktest(userId: number, dto: StartBacktestDto) {
    // Support both camelCase and snake_case
    const strategyId = dto.strategyId || dto.strategy_id;
    const startDate = dto.startDate || dto.start_date;
    const endDate = dto.endDate || dto.end_date;
    const initialCapital = dto.initialCapital || dto.initial_capital || 100000;
    const inlineTradeConfig = dto.tradeConfig || dto.trade_config;

    let strategy: any = null;

    // If strategyId provided, look up the strategy
    if (strategyId) {
      strategy = await this.prisma.strategy.findFirst({
        where: { id: strategyId, userId },
      });

      if (!strategy) {
        throw new NotFoundException('Strategy not found');
      }
    } else if (inlineTradeConfig) {
      // Create a temporary strategy for inline backtest
      strategy = await this.prisma.strategy.create({
        data: {
          userId,
          displayName: 'Backtest Strategy',
          tradeConfig: inlineTradeConfig,
          runType: 'HISTORIC',
          orderType: 'PAPER',
          granularity: dto.granularity || 'minute',
          startDate: startDate ? new Date(startDate) : null,
          endDate: endDate ? new Date(endDate) : null,
          status: 'DRAFT',
        },
      });
    } else {
      throw new BadRequestException('Either strategyId or trade_config must be provided');
    }

    const execution = await this.prisma.backtestExecution.create({
      data: {
        strategyId: strategy.id,
        userId,
        status: 'PENDING',
        startDate: startDate ? new Date(startDate) : strategy.startDate,
        endDate: endDate ? new Date(endDate) : strategy.endDate,
        granularity: dto.granularity || strategy.granularity || 'day',
        initialCapital,
      },
    });

    this.runBacktestAsync(execution.id, strategy, dto);

    return {
      id: execution.id,
      execution_id: execution.id,
      backtest_id: execution.id,
      backtestId: execution.id,
      strategyId: strategy.id,
      strategy_id: strategy.id,
      status: 'PENDING',
      message: 'Backtest started successfully',
    };
  }

  private async runBacktestAsync(
    executionId: number,
    strategy: any,
    dto: StartBacktestDto,
  ) {
    try {
      await this.prisma.backtestExecution.update({
        where: { id: executionId },
        data: { status: 'RUNNING' },
      });

      // Get trade config from dto or strategy (support snake_case)
      const inlineTradeConfig = dto.tradeConfig || dto.trade_config;
      const tradeConfig: TradeConfig = inlineTradeConfig || (strategy.tradeConfig as any) || {};

      const instrumentGroups = tradeConfig.instrumentGroups || [];
      const instrument =
        instrumentGroups[0]?.[0] || 'NIFTY';

      // Support both camelCase and snake_case
      const startDateStr = dto.startDate || dto.start_date;
      const endDateStr = dto.endDate || dto.end_date;

      const startDate = startDateStr
        ? new Date(startDateStr)
        : strategy.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const endDate = endDateStr
        ? new Date(endDateStr)
        : strategy.endDate || new Date();

      const granularity = dto.granularity || strategy.granularity || 'day';

      this.logger.log(
        `Fetching data for ${instrument} from ${startDate} to ${endDate}`,
      );

      const historicalData = await this.yfinanceService.getHistoricalData(
        instrument,
        startDate,
        endDate,
        granularity,
      );

      if (!historicalData.length) {
        throw new Error('No historical data available for the specified period');
      }

      this.logger.log(`Running simulation with ${historicalData.length} candles`);

      const initialCapital = dto.initialCapital || dto.initial_capital || 100000;
      const result = await this.backtestEngine.runSimulation(
        historicalData,
        tradeConfig,
        initialCapital,
      );

      await this.prisma.$transaction(async (tx) => {
        await tx.backtestExecution.update({
          where: { id: executionId },
          data: {
            status: 'COMPLETED',
            totalProfit: result.totalProfit,
            totalTrades: result.totalTrades,
            winningTrades: result.winningTrades,
            losingTrades: result.losingTrades,
            winRate: result.winRate,
            avgProfit: result.avgProfit,
            avgLoss: result.avgLoss,
            maxProfit: result.maxProfit,
            maxLoss: result.maxLoss,
            maxDrawdown: result.maxDrawdown,
            longestWinStreak: result.longestWinStreak,
            longestLossStreak: result.longestLossStreak,
            equityCurve: result.equityCurve.slice(-500),
            analyticsByWeekday: result.analyticsByWeekday as any,
            analyticsByMonth: result.analyticsByMonth as any,
            analyticsByYear: result.analyticsByYear as any,
            completedAt: new Date(),
          },
        });

        if (result.trades.length) {
          const tradesToInsert = result.trades.slice(0, 1000).map((trade) => ({
            backtestExecutionId: executionId,
            instrument: trade.instrument,
            side: trade.side,
            quantity: trade.quantity,
            entryTime: trade.entryTime,
            entryPrice: trade.entryPrice,
            exitTime: trade.exitTime,
            exitPrice: trade.exitPrice,
            profitLoss: trade.profitLoss,
            profitLossPercent: trade.profitLossPercent,
          }));

          await tx.backtestTrade.createMany({
            data: tradesToInsert,
          });
        }
      });

      this.logger.log(`Backtest ${executionId} completed successfully`);
    } catch (error) {
      this.logger.error(`Backtest ${executionId} failed: ${error.message}`);

      await this.prisma.backtestExecution.update({
        where: { id: executionId },
        data: {
          status: 'FAILED',
          errorMessage: error.message,
          completedAt: new Date(),
        },
      });
    }
  }

  async getBacktestRuns(userId: number, params: PaginationParams & { strategyId?: number; status?: string }) {
    const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc', strategyId, status } = params;
    const skip = (page - 1) * limit;

    const where: any = { userId };
    if (strategyId) {
      where.strategyId = strategyId;
    }
    if (status) {
      // Handle lowercase status from frontend
      where.status = status.toUpperCase();
    }

    const [executions, total] = await Promise.all([
      this.prisma.backtestExecution.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          strategy: {
            select: { id: true, displayName: true, tradeConfig: true },
          },
        },
      }),
      this.prisma.backtestExecution.count({ where }),
    ]);

    const transformedExecutions = executions.map((e) => this.transformExecution(e));
    return paginate(transformedExecutions, total, page, limit);
  }

  async getBacktestRunById(userId: number, executionId: number) {
    const execution = await this.prisma.backtestExecution.findFirst({
      where: { id: executionId, userId },
      include: {
        strategy: {
          select: { id: true, displayName: true, tradeConfig: true },
        },
        trades: {
          take: 1000,
          orderBy: { entryTime: 'asc' },
        },
      },
    });

    if (!execution) {
      throw new NotFoundException('Backtest execution not found');
    }

    // Transform trades and compute cumulative PnL
    const transformed = this.transformExecution(execution);
    if (transformed.trades) {
      let cumulativePnl = 0;
      transformed.trades = transformed.trades.map((t: any, index: number) => {
        const trade = this.transformTrade(t);
        cumulativePnl += trade.profit_loss || 0;
        trade.cumulative_pnl = cumulativePnl;
        trade.case_id = index + 1;
        return trade;
      });
    }
    return transformed;
  }

  async getBacktestTrades(userId: number, executionId: number, params: PaginationParams) {
    const { page = 1, limit = 50 } = params;
    const skip = (page - 1) * limit;

    const execution = await this.prisma.backtestExecution.findFirst({
      where: { id: executionId, userId },
      select: { id: true },
    });

    if (!execution) {
      throw new NotFoundException('Backtest execution not found');
    }

    const [trades, total] = await Promise.all([
      this.prisma.backtestTrade.findMany({
        where: { backtestExecutionId: executionId },
        skip,
        take: limit,
        orderBy: { entryTime: 'asc' },
      }),
      this.prisma.backtestTrade.count({ where: { backtestExecutionId: executionId } }),
    ]);

    const transformedTrades = trades.map((t) => this.transformTrade(t));
    return paginate(transformedTrades, total, page, limit);
  }

  async cancelBacktest(userId: number, executionId: number) {
    const execution = await this.prisma.backtestExecution.findFirst({
      where: { id: executionId, userId },
    });

    if (!execution) {
      throw new NotFoundException('Backtest execution not found');
    }

    if (execution.status !== 'PENDING' && execution.status !== 'RUNNING') {
      throw new BadRequestException('Cannot cancel a completed backtest');
    }

    await this.prisma.backtestExecution.update({
      where: { id: executionId },
      data: { status: 'CANCELLED' },
    });

    return { success: true, message: 'Backtest cancelled' };
  }

  async deleteBacktest(userId: number, executionId: number) {
    const execution = await this.prisma.backtestExecution.findFirst({
      where: { id: executionId, userId },
    });

    if (!execution) {
      throw new NotFoundException('Backtest execution not found');
    }

    await this.prisma.backtestExecution.delete({
      where: { id: executionId },
    });

    return { success: true, message: 'Backtest deleted' };
  }
}
