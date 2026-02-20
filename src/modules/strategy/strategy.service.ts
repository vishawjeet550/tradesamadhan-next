import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateStrategyDto, UpdateStrategyDto, CreateIndicatorDto, UpdateIndicatorDto } from './dto';
import { paginate, PaginationParams } from '../../common/interfaces/pagination.interface';

@Injectable()
export class StrategyService {
  private readonly logger = new Logger(StrategyService.name);

  constructor(private prisma: PrismaService) {}

  // Helper to transform strategy to include snake_case fields for frontend compatibility
  private transformStrategy(strategy: any) {
    return {
      ...strategy,
      display_name: strategy.displayName,
      folder_name: strategy.folderName,
      trade_config: strategy.tradeConfig,
      run_type: strategy.runType,
      order_type: strategy.orderType,
      start_date: strategy.startDate,
      end_date: strategy.endDate,
      is_admin_strategy: strategy.isAdminStrategy,
      created_at: strategy.createdAt,
      updated_at: strategy.updatedAt,
    };
  }

  async createStrategy(userId: number, dto: CreateStrategyDto) {
    // Get normalized values from DTO (supports both camelCase and snake_case)
    const displayName = dto.displayName || dto.display_name || 'Untitled Strategy';
    const folderName = dto.folderName || dto.folder_name || null;
    const tradeConfig = dto.tradeConfig || dto.trade_config || {};
    const runTypeValue = dto.runType || dto.run_type || 'HISTORIC';
    const orderTypeValue = dto.orderType || dto.order_type || 'PAPER';
    const startDate = dto.startDate || dto.start_date || null;
    const endDate = dto.endDate || dto.end_date || null;

    const strategy = await this.prisma.strategy.create({
      data: {
        userId,
        displayName,
        folderName,
        tradeConfig,
        runType: runTypeValue.toUpperCase() as any,
        orderType: orderTypeValue.toUpperCase() as any,
        granularity: dto.granularity || 'minute',
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        status: 'DRAFT',
      },
    });

    return this.transformStrategy(strategy);
  }

  async getStrategies(userId: number, params: PaginationParams & { status?: string }) {
    const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc', status } = params;
    const skip = (page - 1) * limit;

    const where: any = { userId };
    if (status) {
      where.status = status;
    }

    const [strategies, total] = await Promise.all([
      this.prisma.strategy.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          _count: {
            select: { backtestExecutions: true },
          },
        },
      }),
      this.prisma.strategy.count({ where }),
    ]);

    // Transform strategies to include snake_case fields
    const transformedStrategies = strategies.map((s) => this.transformStrategy(s));

    return paginate(transformedStrategies, total, page, limit);
  }

  async getStrategyById(userId: number, strategyId: number) {
    const strategy = await this.prisma.strategy.findFirst({
      where: { id: strategyId, userId },
      include: {
        backtestExecutions: {
          take: 5,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!strategy) {
      throw new NotFoundException('Strategy not found');
    }

    return this.transformStrategy(strategy);
  }

  async updateStrategy(userId: number, strategyId: number, dto: UpdateStrategyDto) {
    const existing = await this.prisma.strategy.findFirst({
      where: { id: strategyId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Strategy not found');
    }

    // Get normalized values from DTO (supports both camelCase and snake_case)
    const displayName = dto.displayName || dto.display_name;
    const folderName = dto.folderName ?? dto.folder_name;
    const tradeConfig = dto.tradeConfig || dto.trade_config;
    const runTypeValue = dto.runType || dto.run_type;
    const orderTypeValue = dto.orderType || dto.order_type;
    const startDate = dto.startDate || dto.start_date;
    const endDate = dto.endDate || dto.end_date;
    const isAdminStrategy = dto.isAdminStrategy ?? dto.is_admin_strategy;

    const strategy = await this.prisma.strategy.update({
      where: { id: strategyId },
      data: {
        ...(displayName && { displayName }),
        ...(folderName !== undefined && { folderName }),
        ...(tradeConfig && { tradeConfig }),
        ...(runTypeValue && { runType: runTypeValue.toUpperCase() as any }),
        ...(orderTypeValue && { orderType: orderTypeValue.toUpperCase() as any }),
        ...(dto.granularity && { granularity: dto.granularity }),
        ...(startDate && { startDate: new Date(startDate) }),
        ...(endDate && { endDate: new Date(endDate) }),
        ...(isAdminStrategy !== undefined && { isAdminStrategy }),
      },
    });

    return this.transformStrategy(strategy);
  }

  async deleteStrategy(userId: number, strategyId: number) {
    const existing = await this.prisma.strategy.findFirst({
      where: { id: strategyId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Strategy not found');
    }

    await this.prisma.strategy.delete({
      where: { id: strategyId },
    });

    return { success: true, message: 'Strategy deleted successfully' };
  }

  async duplicateStrategy(userId: number, strategyId: number) {
    const original = await this.prisma.strategy.findFirst({
      where: { id: strategyId, userId },
    });

    if (!original) {
      throw new NotFoundException('Strategy not found');
    }

    const duplicate = await this.prisma.strategy.create({
      data: {
        userId,
        displayName: `${original.displayName} (Copy)`,
        folderName: original.folderName,
        tradeConfig: original.tradeConfig as any,
        runType: original.runType,
        orderType: original.orderType,
        granularity: original.granularity,
        startDate: original.startDate,
        endDate: original.endDate,
        status: 'DRAFT',
      },
    });

    return this.transformStrategy(duplicate);
  }

  async updateStrategyStatus(userId: number, strategyId: number, status: string) {
    const existing = await this.prisma.strategy.findFirst({
      where: { id: strategyId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Strategy not found');
    }

    const validStatuses = ['DRAFT', 'ACTIVE', 'RUNNING', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELLED'];
    if (!validStatuses.includes(status.toUpperCase())) {
      throw new BadRequestException('Invalid status');
    }

    const strategy = await this.prisma.strategy.update({
      where: { id: strategyId },
      data: { status: status.toUpperCase() as any },
    });

    return this.transformStrategy(strategy);
  }

  // Indicator methods
  async createIndicator(userId: number, dto: CreateIndicatorDto) {
    const existing = await this.prisma.indicator.findFirst({
      where: { userId, name: dto.name },
    });

    if (existing) {
      throw new BadRequestException('Indicator with this name already exists');
    }

    const indicator = await this.prisma.indicator.create({
      data: {
        userId,
        name: dto.name,
        type: dto.type,
        displayName: dto.displayName,
        description: dto.description,
        config: dto.config || {},
        isFavorite: dto.isFavorite || false,
      },
    });

    return indicator;
  }

  async getIndicators(userId: number) {
    const indicators = await this.prisma.indicator.findMany({
      where: { userId },
      orderBy: [{ isFavorite: 'desc' }, { createdAt: 'desc' }],
    });

    return indicators;
  }

  async getIndicatorById(userId: number, indicatorId: number) {
    const indicator = await this.prisma.indicator.findFirst({
      where: { id: indicatorId, userId },
    });

    if (!indicator) {
      throw new NotFoundException('Indicator not found');
    }

    return indicator;
  }

  async updateIndicator(userId: number, indicatorId: number, dto: UpdateIndicatorDto) {
    const existing = await this.prisma.indicator.findFirst({
      where: { id: indicatorId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Indicator not found');
    }

    if (dto.name && dto.name !== existing.name) {
      const duplicate = await this.prisma.indicator.findFirst({
        where: { userId, name: dto.name, id: { not: indicatorId } },
      });
      if (duplicate) {
        throw new BadRequestException('Indicator with this name already exists');
      }
    }

    const indicator = await this.prisma.indicator.update({
      where: { id: indicatorId },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.type && { type: dto.type }),
        ...(dto.displayName !== undefined && { displayName: dto.displayName }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.config && { config: dto.config }),
        ...(dto.isFavorite !== undefined && { isFavorite: dto.isFavorite }),
      },
    });

    return indicator;
  }

  async deleteIndicator(userId: number, indicatorId: number) {
    const existing = await this.prisma.indicator.findFirst({
      where: { id: indicatorId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Indicator not found');
    }

    await this.prisma.indicator.delete({
      where: { id: indicatorId },
    });

    return { success: true, message: 'Indicator deleted successfully' };
  }

  async getDefaultIndicators() {
    // Return default indicator types available in the system
    return [
      { type: 'relativeStrengthIndex', displayName: 'RSI (Relative Strength Index)', category: 'momentum', defaultConfig: { period: 14, source: 'close' } },
      { type: 'movingAverage', displayName: 'Moving Average (SMA)', category: 'trend', defaultConfig: { period: 20, source: 'close' } },
      { type: 'exponentialMovingAverage', displayName: 'EMA (Exponential Moving Average)', category: 'trend', defaultConfig: { period: 20, source: 'close' } },
      { type: 'bollingerBands', displayName: 'Bollinger Bands', category: 'volatility', defaultConfig: { period: 20, stdDev: 2, source: 'close' } },
      { type: 'macd', displayName: 'MACD', category: 'momentum', defaultConfig: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9, source: 'close' } },
      { type: 'stochasticOscillator', displayName: 'Stochastic Oscillator', category: 'momentum', defaultConfig: { kPeriod: 14, dPeriod: 3, smooth: 3 } },
      { type: 'averageTrueRange', displayName: 'ATR (Average True Range)', category: 'volatility', defaultConfig: { period: 14 } },
      { type: 'adx', displayName: 'ADX (Average Directional Index)', category: 'trend', defaultConfig: { period: 14 } },
      { type: 'vwap', displayName: 'VWAP (Volume Weighted Average Price)', category: 'volume', defaultConfig: {} },
      { type: 'supertrend', displayName: 'SuperTrend', category: 'trend', defaultConfig: { period: 10, multiplier: 3 } },
    ];
  }
}
