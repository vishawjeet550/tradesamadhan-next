import { Injectable, Logger } from '@nestjs/common';
import { OHLCVData } from '../backtest/indicator.service';

// yahoo-finance2 dynamic import (avoid ESM issues)
let yahooFinance: any = null;
const loadYahooFinance = async (): Promise<any> => {
  if (!yahooFinance) {
    try {
      // Use Function constructor to avoid TypeScript checking ESM imports
      const importModule = new Function('moduleName', 'return import(moduleName)');
      const module = await importModule('yahoo-finance2');
      yahooFinance = module.default;
    } catch (e: any) {
      // If import fails, will use mock data
      console.warn('yahoo-finance2 import failed:', e?.message || 'unknown error');
    }
  }
  return yahooFinance;
};

const INDIAN_SYMBOLS: Record<string, string> = {
  NIFTY: '^NSEI',
  'NIFTY 50': '^NSEI',
  NIFTY50: '^NSEI',
  BANKNIFTY: '^NSEBANK',
  'BANK NIFTY': '^NSEBANK',
  SENSEX: '^BSESN',
  RELIANCE: 'RELIANCE.NS',
  TCS: 'TCS.NS',
  INFY: 'INFY.NS',
  INFOSYS: 'INFY.NS',
  HDFCBANK: 'HDFCBANK.NS',
  ICICIBANK: 'ICICIBANK.NS',
  KOTAKBANK: 'KOTAKBANK.NS',
  SBIN: 'SBIN.NS',
  AXISBANK: 'AXISBANK.NS',
  HDFC: 'HDFC.NS',
  ITC: 'ITC.NS',
  LT: 'LT.NS',
  WIPRO: 'WIPRO.NS',
  MARUTI: 'MARUTI.NS',
  TATAMOTORS: 'TATAMOTORS.NS',
  TATASTEEL: 'TATASTEEL.NS',
  BHARTIARTL: 'BHARTIARTL.NS',
  ASIANPAINT: 'ASIANPAINT.NS',
  BAJFINANCE: 'BAJFINANCE.NS',
  HCLTECH: 'HCLTECH.NS',
  HINDUNILVR: 'HINDUNILVR.NS',
  ULTRACEMCO: 'ULTRACEMCO.NS',
  SUNPHARMA: 'SUNPHARMA.NS',
  TITAN: 'TITAN.NS',
  ONGC: 'ONGC.NS',
  POWERGRID: 'POWERGRID.NS',
  NTPC: 'NTPC.NS',
  TECHM: 'TECHM.NS',
  ADANIENT: 'ADANIENT.NS',
  ADANIPORTS: 'ADANIPORTS.NS',
  JSWSTEEL: 'JSWSTEEL.NS',
  M_M: 'M&M.NS',
  MM: 'M&M.NS',
  DRREDDY: 'DRREDDY.NS',
  BAJAJFINSV: 'BAJAJFINSV.NS',
  CIPLA: 'CIPLA.NS',
  COALINDIA: 'COALINDIA.NS',
  DIVISLAB: 'DIVISLAB.NS',
  EICHERMOT: 'EICHERMOT.NS',
  GRASIM: 'GRASIM.NS',
  HEROMOTOCO: 'HEROMOTOCO.NS',
  HINDALCO: 'HINDALCO.NS',
  INDUSINDBK: 'INDUSINDBK.NS',
  APOLLOHOSP: 'APOLLOHOSP.NS',
  BRITANNIA: 'BRITANNIA.NS',
  NESTLEIND: 'NESTLEIND.NS',
  SBILIFE: 'SBILIFE.NS',
  TATACONSUM: 'TATACONSUM.NS',
  UPL: 'UPL.NS',
  BPCL: 'BPCL.NS',
  SHREECEM: 'SHREECEM.NS',
};

const INTERVAL_MAP: Record<string, string> = {
  minute: '1m',
  '1minute': '1m',
  '5minute': '5m',
  '15minute': '15m',
  '30minute': '30m',
  hour: '1h',
  '1hour': '1h',
  day: '1d',
  '1day': '1d',
  week: '1wk',
  '1week': '1wk',
  month: '1mo',
  '1month': '1mo',
};

@Injectable()
export class YFinanceService {
  private readonly logger = new Logger(YFinanceService.name);

  toYahooSymbol(symbol: string): string {
    const normalized = symbol.toUpperCase().trim();

    if (INDIAN_SYMBOLS[normalized]) {
      return INDIAN_SYMBOLS[normalized];
    }

    if (normalized.endsWith('.NS') || normalized.endsWith('.BO')) {
      return normalized;
    }

    if (normalized.startsWith('^')) {
      return normalized;
    }

    return `${normalized}.NS`;
  }

  async getHistoricalData(
    symbol: string,
    startDate: Date,
    endDate: Date,
    interval: string = 'day',
  ): Promise<OHLCVData[]> {
    const yahooSymbol = this.toYahooSymbol(symbol);
    const yahooInterval = INTERVAL_MAP[interval] || '1d';

    this.logger.log(
      `Fetching ${yahooSymbol} from ${startDate.toISOString()} to ${endDate.toISOString()}, interval: ${yahooInterval}`,
    );

    try {
      // Try to load yahoo-finance2 dynamically
      const yf = await loadYahooFinance();
      
      if (!yf) {
        this.logger.warn('yahoo-finance2 not available, using mock data');
        return this.generateMockData(startDate, endDate, interval, symbol);
      }

      // Use chart API for yahoo-finance2 v2.x
      const queryOptions: any = {
        period1: startDate,
        period2: endDate,
        interval: yahooInterval,
      };

      const result = await yf.chart(yahooSymbol, queryOptions);

      if (!result || !result.quotes || !result.quotes.length) {
        this.logger.warn(`No data returned for ${yahooSymbol}, using mock data`);
        return this.generateMockData(startDate, endDate, interval, symbol);
      }

      const data: OHLCVData[] = result.quotes
        .filter((quote: any) => quote.open && quote.high && quote.low && quote.close)
        .map((quote: any) => ({
          timestamp: new Date(quote.date),
          open: quote.open,
          high: quote.high,
          low: quote.low,
          close: quote.close,
          volume: quote.volume || 0,
        }));

      this.logger.log(`Retrieved ${data.length} candles for ${yahooSymbol}`);
      return data;
    } catch (error: any) {
      this.logger.error(`Error fetching data for ${yahooSymbol}: ${error.message}`);
      // Return mock data for development/testing if real data fails
      return this.generateMockData(startDate, endDate, interval, symbol);
    }
  }

  // Generate mock data for testing when real API fails
  // Creates realistic-looking price data with trends and reversals
  private generateMockData(startDate: Date, endDate: Date, interval: string, symbol?: string): OHLCVData[] {
    this.logger.warn('Generating mock data for backtesting');
    const data: OHLCVData[] = [];
    let currentDate = new Date(startDate);
    
    // Starting prices based on symbol
    const BASE_PRICES: Record<string, number> = {
      NIFTY: 22000,
      BANKNIFTY: 48000,
      SENSEX: 72000,
      RELIANCE: 2400,
      TCS: 3800,
      DEFAULT: 1000,
    };
    
    let price = BASE_PRICES[symbol?.toUpperCase() || 'DEFAULT'] || BASE_PRICES.DEFAULT;
    let trend = Math.random() > 0.5 ? 1 : -1; // Initial trend direction
    let trendStrength = 0.001 + Math.random() * 0.002; // 0.1% to 0.3% per candle
    let candlesSinceTrendChange = 0;
    const avgTrendLength = 50 + Math.floor(Math.random() * 100); // 50-150 candles per trend

    while (currentDate <= endDate) {
      // Skip weekends
      if (currentDate.getDay() !== 0 && currentDate.getDay() !== 6) {
        // For intraday, only generate during market hours (9:15 to 15:30 IST)
        const hour = currentDate.getHours();
        const minute = currentDate.getMinutes();
        const timeInMinutes = hour * 60 + minute;
        const marketOpen = 9 * 60 + 15; // 9:15
        const marketClose = 15 * 60 + 30; // 15:30
        
        const isIntraday = interval === 'minute' || interval === '1minute' || 
                          interval === '5minute' || interval === '15minute' ||
                          interval === '30minute';
        
        const shouldGenerate = !isIntraday || (timeInMinutes >= marketOpen && timeInMinutes <= marketClose);
        
        if (shouldGenerate) {
          // Maybe change trend
          candlesSinceTrendChange++;
          if (candlesSinceTrendChange > avgTrendLength && Math.random() < 0.1) {
            trend = -trend;
            trendStrength = 0.001 + Math.random() * 0.002;
            candlesSinceTrendChange = 0;
          }
          
          // Price movement with trend bias + random noise
          const trendMove = trend * trendStrength * price;
          const randomMove = (Math.random() - 0.5) * 0.01 * price; // Random noise ±0.5%
          const change = trendMove + randomMove;
          
          const open = price;
          const close = price + change;
          
          // Ensure high/low properly contain open/close
          const highExtra = Math.random() * 0.005 * price; // Up to 0.5% above
          const lowExtra = Math.random() * 0.005 * price; // Up to 0.5% below
          const high = Math.max(open, close) + highExtra;
          const low = Math.min(open, close) - lowExtra;
          
          data.push({
            timestamp: new Date(currentDate),
            open: Math.round(open * 100) / 100,
            high: Math.round(high * 100) / 100,
            low: Math.round(low * 100) / 100,
            close: Math.round(close * 100) / 100,
            volume: Math.floor(100000 + Math.random() * 10000000),
          });

          price = close;
        }
      }

      // Increment date based on interval
      if (interval === 'minute' || interval === '1minute') {
        currentDate = new Date(currentDate.getTime() + 60 * 1000);
      } else if (interval === '5minute') {
        currentDate = new Date(currentDate.getTime() + 5 * 60 * 1000);
      } else if (interval === '15minute') {
        currentDate = new Date(currentDate.getTime() + 15 * 60 * 1000);
      } else if (interval === '30minute') {
        currentDate = new Date(currentDate.getTime() + 30 * 60 * 1000);
      } else if (interval === 'hour' || interval === '1hour') {
        currentDate = new Date(currentDate.getTime() + 60 * 60 * 1000);
      } else {
        currentDate = new Date(currentDate.getTime() + 24 * 60 * 60 * 1000);
      }
    }

    this.logger.log(`Generated ${data.length} mock candles for ${symbol || 'unknown'}`);
    return data;
  }

  async getQuote(symbol: string): Promise<any> {
    const yahooSymbol = this.toYahooSymbol(symbol);

    try {
      const yf = await loadYahooFinance();
      if (!yf) {
        throw new Error('yahoo-finance2 not available');
      }
      
      const quote = await yf.quote(yahooSymbol);
      return {
        symbol: symbol,
        yahooSymbol,
        price: quote.regularMarketPrice,
        change: quote.regularMarketChange,
        changePercent: quote.regularMarketChangePercent,
        high: quote.regularMarketDayHigh,
        low: quote.regularMarketDayLow,
        open: quote.regularMarketOpen,
        previousClose: quote.regularMarketPreviousClose,
        volume: quote.regularMarketVolume,
        marketCap: quote.marketCap,
        timestamp: quote.regularMarketTime,
      };
    } catch (error: any) {
      this.logger.error(`Error fetching quote for ${yahooSymbol}: ${error.message}`);
      // Return mock quote data
      return {
        symbol: symbol,
        yahooSymbol,
        price: 20000 + Math.random() * 1000,
        change: (Math.random() - 0.5) * 200,
        changePercent: (Math.random() - 0.5) * 2,
        high: 20500,
        low: 19800,
        open: 20100,
        previousClose: 20050,
        volume: 10000000,
        marketCap: null,
        timestamp: new Date(),
      };
    }
  }

  getAvailableSymbols(): string[] {
    return Object.keys(INDIAN_SYMBOLS);
  }
}
