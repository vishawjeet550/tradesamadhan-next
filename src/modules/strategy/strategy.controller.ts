import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { StrategyService } from './strategy.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { CreateStrategyDto, UpdateStrategyDto, CreateIndicatorDto, UpdateIndicatorDto } from './dto';

@ApiTags('Strategies')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('strategies')
export class StrategyController {
  constructor(private readonly strategyService: StrategyService) {}

  // Main strategies endpoints - Frontend uses /strategies/strategies
  @Post('strategies')
  @ApiOperation({ summary: 'Create a new strategy' })
  @ApiResponse({ status: 201, description: 'Strategy created successfully' })
  async createStrategy(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateStrategyDto,
  ) {
    const strategy = await this.strategyService.createStrategy(user.userId, dto);
    return { success: true, data: strategy };
  }

  @Get('strategies')
  @ApiOperation({ summary: 'Get all strategies for current user' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  async getStrategies(
    @CurrentUser() user: CurrentUserData,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('status') status?: string,
  ) {
    const effectivePage = offset !== undefined ? Math.floor(offset / (limit || 10)) + 1 : page;
    const result = await this.strategyService.getStrategies(user.userId, {
      page: effectivePage,
      limit,
      status,
    });
    return { success: true, ...result };
  }

  @Get('strategies/:id')
  @ApiOperation({ summary: 'Get strategy by ID' })
  @ApiResponse({ status: 200, description: 'Strategy retrieved' })
  @ApiResponse({ status: 404, description: 'Strategy not found' })
  async getStrategyById(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const strategy = await this.strategyService.getStrategyById(user.userId, id);
    return { success: true, data: strategy };
  }

  @Put('strategies/:id')
  @ApiOperation({ summary: 'Update strategy' })
  @ApiResponse({ status: 200, description: 'Strategy updated' })
  async updateStrategy(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStrategyDto,
  ) {
    const strategy = await this.strategyService.updateStrategy(user.userId, id, dto);
    return { success: true, data: strategy };
  }

  @Delete('strategies/:id')
  @ApiOperation({ summary: 'Delete strategy' })
  @ApiResponse({ status: 200, description: 'Strategy deleted' })
  async deleteStrategy(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.strategyService.deleteStrategy(user.userId, id);
  }

  // User strategies endpoint
  @Get('user')
  @ApiOperation({ summary: 'Get user strategies' })
  async getUserStrategies(
    @CurrentUser() user: CurrentUserData,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    const page = offset !== undefined ? Math.floor(offset / (limit || 10)) + 1 : 1;
    const result = await this.strategyService.getStrategies(user.userId, { page, limit });
    return { success: true, ...result };
  }

  // Public strategies endpoint
  @Public()
  @Get('public')
  @ApiOperation({ summary: 'Get public strategies' })
  async getPublicStrategies(
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    // For now, return empty list - public strategies feature can be implemented later
    return { success: true, data: [], meta: { total: 0, page: 1, limit: limit || 10, totalPages: 0, hasNext: false, hasPrev: false } };
  }

  // Follow strategy
  @Post(':id/follow')
  @ApiOperation({ summary: 'Follow a strategy' })
  async followStrategy(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    // For now, just acknowledge - can implement following feature later
    return { success: true, message: 'Strategy followed' };
  }

  // Legacy endpoints (without /strategies prefix in path)
  @Post()
  @ApiOperation({ summary: 'Create a new strategy (legacy)' })
  async createStrategyLegacy(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateStrategyDto,
  ) {
    const strategy = await this.strategyService.createStrategy(user.userId, dto);
    return { success: true, data: strategy };
  }

  @Get()
  @ApiOperation({ summary: 'Get all strategies (legacy)' })
  async getStrategiesLegacy(
    @CurrentUser() user: CurrentUserData,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const result = await this.strategyService.getStrategies(user.userId, { page, limit });
    return { success: true, ...result };
  }

  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Duplicate a strategy' })
  @ApiResponse({ status: 201, description: 'Strategy duplicated' })
  async duplicateStrategy(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const strategy = await this.strategyService.duplicateStrategy(user.userId, id);
    return { success: true, data: strategy };
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Update strategy status' })
  async updateStrategyStatus(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
    @Body('status') status: string,
  ) {
    const strategy = await this.strategyService.updateStrategyStatus(user.userId, id, status);
    return { success: true, data: strategy };
  }

  // Indicator endpoints
  @Post('indicators')
  @ApiOperation({ summary: 'Create a custom indicator' })
  async createIndicator(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateIndicatorDto,
  ) {
    const indicator = await this.strategyService.createIndicator(user.userId, dto);
    return { success: true, data: indicator };
  }

  @Get('indicators/list')
  @ApiOperation({ summary: 'Get user custom indicators' })
  async getIndicators(@CurrentUser() user: CurrentUserData) {
    const indicators = await this.strategyService.getIndicators(user.userId);
    return { success: true, data: indicators };
  }

  @Get('indicators/defaults')
  @ApiOperation({ summary: 'Get default indicator types' })
  async getDefaultIndicators() {
    const indicators = await this.strategyService.getDefaultIndicators();
    return { success: true, data: indicators };
  }

  @Get('indicators/:id')
  @ApiOperation({ summary: 'Get indicator by ID' })
  async getIndicatorById(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const indicator = await this.strategyService.getIndicatorById(user.userId, id);
    return { success: true, data: indicator };
  }

  @Put('indicators/:id')
  @ApiOperation({ summary: 'Update indicator' })
  async updateIndicator(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateIndicatorDto,
  ) {
    const indicator = await this.strategyService.updateIndicator(user.userId, id, dto);
    return { success: true, data: indicator };
  }

  @Delete('indicators/:id')
  @ApiOperation({ summary: 'Delete indicator' })
  async deleteIndicator(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.strategyService.deleteIndicator(user.userId, id);
  }

  // Reference data for dropdowns
  @Get('reference/data')
  @ApiOperation({ summary: 'Get reference data for dropdowns' })
  async getReferenceData() {
    return {
      success: true,
      data: {
        orderTypes: ['MARKET', 'LIMIT', 'SL', 'SL-M'],
        productTypes: ['CNC', 'MIS', 'NRML'],
        exchanges: ['NSE', 'BSE', 'NFO', 'MCX'],
        segments: ['equity', 'future', 'option'],
        optionTypes: ['CE', 'PE'],
        expiryTypes: ['current_week', 'next_week', 'current_month', 'next_month'],
      },
    };
  }
}
