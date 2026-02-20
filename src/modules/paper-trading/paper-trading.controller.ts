import {
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PaperTradingService, PaperTradingSession } from './paper-trading.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';

@ApiTags('Paper Trading')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('paper-trading')
export class PaperTradingController {
  constructor(private readonly paperTradingService: PaperTradingService) {}

  @Get('sessions')
  @ApiOperation({ summary: 'Get all paper trading sessions' })
  async getSessions(@CurrentUser() user: CurrentUserData) {
    const sessions = await this.paperTradingService.getSessions(user.userId);
    return { success: true, data: sessions, sessions };
  }

  @Post('strategies/:strategyId/start')
  @ApiOperation({ summary: 'Start paper trading for a strategy' })
  async startSession(
    @CurrentUser() user: CurrentUserData,
    @Param('strategyId', ParseIntPipe) strategyId: number,
  ) {
    const result = await this.paperTradingService.startSession(user.userId, strategyId);
    return { success: true, data: result };
  }

  @Post('strategies/:strategyId/stop')
  @ApiOperation({ summary: 'Stop paper trading for a strategy' })
  async stopSession(
    @CurrentUser() user: CurrentUserData,
    @Param('strategyId', ParseIntPipe) strategyId: number,
  ) {
    const result = await this.paperTradingService.stopSession(user.userId, strategyId);
    return { success: true, data: result };
  }

  @Get('session/:sessionId')
  @ApiOperation({ summary: 'Get paper trading session by ID' })
  async getSessionById(
    @CurrentUser() user: CurrentUserData,
    @Param('sessionId') sessionId: string,
  ) {
    const session = await this.paperTradingService.getSessionById(user.userId, sessionId);
    return { success: true, data: session };
  }

  @Get('session/:sessionId/trades')
  @ApiOperation({ summary: 'Get trades for a paper trading session' })
  async getSessionTrades(
    @CurrentUser() user: CurrentUserData,
    @Param('sessionId') sessionId: string,
  ) {
    const trades = await this.paperTradingService.getSessionTrades(user.userId, sessionId);
    return { success: true, data: trades };
  }
}

@ApiTags('Live Trading')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('live-trading')
export class LiveTradingController {
  @Get('sessions')
  @ApiOperation({ summary: 'Get all live trading sessions' })
  async getSessions(@CurrentUser() user: CurrentUserData) {
    return { success: true, data: [], sessions: [] };
  }
}
