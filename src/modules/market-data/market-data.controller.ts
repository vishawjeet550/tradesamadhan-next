import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { YFinanceService } from './yfinance.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Market Data')
@Controller('market-data')
export class MarketDataController {
  constructor(private readonly yfinanceService: YFinanceService) {}

  @Public()
  @Get('quote/:symbol')
  @ApiOperation({ summary: 'Get current quote for a symbol' })
  async getQuote(@Param('symbol') symbol: string) {
    try {
      const quote = await this.yfinanceService.getQuote(symbol);
      return { success: true, data: quote };
    } catch (error) {
      return { success: false, error: error.message, data: null };
    }
  }

  @Public()
  @Post('quotes/batch')
  @ApiOperation({ summary: 'Get quotes for multiple symbols' })
  async getBatchQuotes(@Body('symbols') symbols: string[]) {
    try {
      const quotes = await Promise.all(
        symbols.map(async (symbol) => {
          try {
            return await this.yfinanceService.getQuote(symbol);
          } catch {
            return { symbol, error: 'Failed to fetch quote' };
          }
        }),
      );
      return { success: true, data: quotes };
    } catch (error) {
      return { success: false, error: error.message, data: [] };
    }
  }

  @Public()
  @Post('historical')
  @ApiOperation({ summary: 'Get historical data for a symbol' })
  async getHistoricalData(
    @Body('symbol') symbol: string,
    @Body('start_date') startDate: string,
    @Body('end_date') endDate: string,
    @Body('interval') interval?: string,
  ) {
    try {
      const data = await this.yfinanceService.getHistoricalData(
        symbol,
        new Date(startDate),
        new Date(endDate),
        interval || '1d',
      );
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error.message, data: [] };
    }
  }

  @Public()
  @Get('historical/:symbol')
  @ApiOperation({ summary: 'Get historical data for a symbol' })
  async getHistoricalDataGet(
    @Param('symbol') symbol: string,
    @Query('start_date') startDate: string,
    @Query('end_date') endDate: string,
    @Query('interval') interval?: string,
  ) {
    try {
      const data = await this.yfinanceService.getHistoricalData(
        symbol,
        new Date(startDate),
        new Date(endDate),
        interval || '1d',
      );
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error.message, data: [] };
    }
  }

  @Public()
  @Get('search/:query')
  @ApiOperation({ summary: 'Search for instruments' })
  async searchInstruments(
    @Param('query') query: string,
    @Query('limit') limit?: number,
  ) {
    const instruments = [
      { symbol: 'RELIANCE.NS', name: 'Reliance Industries', exchange: 'NSE' },
      { symbol: 'TCS.NS', name: 'Tata Consultancy Services', exchange: 'NSE' },
      { symbol: 'INFY.NS', name: 'Infosys', exchange: 'NSE' },
      { symbol: 'HDFCBANK.NS', name: 'HDFC Bank', exchange: 'NSE' },
      { symbol: 'ICICIBANK.NS', name: 'ICICI Bank', exchange: 'NSE' },
      { symbol: 'SBIN.NS', name: 'State Bank of India', exchange: 'NSE' },
      { symbol: 'BHARTIARTL.NS', name: 'Bharti Airtel', exchange: 'NSE' },
      { symbol: 'WIPRO.NS', name: 'Wipro', exchange: 'NSE' },
      { symbol: 'TATAMOTORS.NS', name: 'Tata Motors', exchange: 'NSE' },
      { symbol: 'MARUTI.NS', name: 'Maruti Suzuki', exchange: 'NSE' },
      { symbol: '^NSEI', name: 'NIFTY 50', exchange: 'NSE' },
      { symbol: '^NSEBANK', name: 'NIFTY Bank', exchange: 'NSE' },
    ];

    const filtered = instruments.filter(
      (i) =>
        i.symbol.toLowerCase().includes(query.toLowerCase()) ||
        i.name.toLowerCase().includes(query.toLowerCase()),
    );

    return {
      success: true,
      data: filtered.slice(0, limit || 10),
    };
  }

  @Public()
  @Get('option-chain/:symbol')
  @ApiOperation({ summary: 'Get option chain for a symbol' })
  async getOptionChain(@Param('symbol') symbol: string) {
    return {
      success: true,
      data: {
        underlying: symbol,
        spotPrice: 0,
        expiryDates: [],
        calls: [],
        puts: [],
        message: 'Option chain data not yet implemented',
      },
    };
  }
}

@ApiTags('Market')
@Controller('market')
export class MarketController {
  constructor(private readonly yfinanceService: YFinanceService) {}

  @Public()
  @Post('market-status')
  @ApiOperation({ summary: 'Get market status' })
  async getMarketStatus() {
    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();
    const day = now.getDay();

    const isWeekday = day >= 1 && day <= 5;
    const isMarketHours =
      isWeekday &&
      ((hour === 9 && minute >= 15) || (hour > 9 && hour < 15) || (hour === 15 && minute <= 30));

    return {
      success: true,
      data: {
        nse: {
          status: isMarketHours ? 'open' : 'closed',
          openTime: '09:15',
          closeTime: '15:30',
        },
        bse: {
          status: isMarketHours ? 'open' : 'closed',
          openTime: '09:15',
          closeTime: '15:30',
        },
        currentTime: now.toISOString(),
      },
    };
  }
}
