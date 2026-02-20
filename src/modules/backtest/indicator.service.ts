import { Injectable, Logger } from '@nestjs/common';

export interface OHLCVData {
  timestamp: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IndicatorConfig {
  type: string;
  name: string;
  config: Record<string, any>;
}

@Injectable()
export class IndicatorService {
  private readonly logger = new Logger(IndicatorService.name);

  private readonly INDICATOR_TYPE_MAP: Record<string, string> = {
    'RSI (Relative Strength Index)': 'relativeStrengthIndex',
    'RSI': 'relativeStrengthIndex',
    'Moving Average (SMA)': 'movingAverage',
    'SMA': 'movingAverage',
    'EMA (Exponential Moving Average)': 'exponentialMovingAverage',
    'EMA': 'exponentialMovingAverage',
    'Bollinger Bands': 'bollingerBands',
    'BB': 'bollingerBands',
    'MACD': 'macd',
    'Stochastic Oscillator': 'stochasticOscillator',
    'Stochastic': 'stochasticOscillator',
    'ATR (Average True Range)': 'averageTrueRange',
    'ATR': 'averageTrueRange',
    'ADX': 'adx',
    'VWAP': 'vwap',
    'SuperTrend': 'supertrend',
  };

  normalizeIndicatorType(type: string): string {
    return this.INDICATOR_TYPE_MAP[type] || type;
  }

  calculateIndicators(
    data: OHLCVData[],
    indicators: IndicatorConfig[],
  ): Map<string, number[]> {
    const results = new Map<string, number[]>();

    for (const indicator of indicators) {
      const normalizedType = this.normalizeIndicatorType(indicator.type);
      this.logger.debug(`Calculating indicator: ${indicator.name} (type: ${normalizedType})`);

      try {
        let values: number[];

        switch (normalizedType) {
          case 'relativeStrengthIndex':
            values = this.calculateRSI(data, indicator.config.period || 14);
            break;
          case 'movingAverage':
            values = this.calculateSMA(data, indicator.config.period || 20);
            break;
          case 'exponentialMovingAverage':
            values = this.calculateEMA(data, indicator.config.period || 20);
            break;
          case 'bollingerBands':
            const bb = this.calculateBollingerBands(
              data,
              indicator.config.period || 20,
              indicator.config.stdDev || 2,
            );
            results.set(`${indicator.name}_upper`, bb.upper);
            results.set(`${indicator.name}_middle`, bb.middle);
            results.set(`${indicator.name}_lower`, bb.lower);
            values = bb.middle;
            break;
          case 'macd':
            const macd = this.calculateMACD(
              data,
              indicator.config.fastPeriod || 12,
              indicator.config.slowPeriod || 26,
              indicator.config.signalPeriod || 9,
            );
            results.set(`${indicator.name}_line`, macd.macdLine);
            results.set(`${indicator.name}_signal`, macd.signalLine);
            results.set(`${indicator.name}_histogram`, macd.histogram);
            values = macd.macdLine;
            break;
          case 'stochasticOscillator':
            const stoch = this.calculateStochastic(
              data,
              indicator.config.kPeriod || 14,
              indicator.config.dPeriod || 3,
            );
            results.set(`${indicator.name}_k`, stoch.k);
            results.set(`${indicator.name}_d`, stoch.d);
            values = stoch.k;
            break;
          case 'averageTrueRange':
            values = this.calculateATR(data, indicator.config.period || 14);
            break;
          case 'supertrend':
            const st = this.calculateSupertrend(
              data,
              indicator.config.period || 10,
              indicator.config.multiplier || 3,
            );
            results.set(`${indicator.name}_trend`, st.trend);
            results.set(`${indicator.name}_direction`, st.direction);
            values = st.trend;
            break;
          default:
            this.logger.warn(`Unknown indicator type: ${normalizedType}`);
            values = new Array(data.length).fill(0);
        }

        results.set(indicator.name, values);
      } catch (error) {
        this.logger.error(`Error calculating ${indicator.name}: ${error.message}`);
        results.set(indicator.name, new Array(data.length).fill(0));
      }
    }

    return results;
  }

  private calculateRSI(data: OHLCVData[], period: number): number[] {
    const closes = data.map((d) => d.close);
    const rsi = new Array(closes.length).fill(0);

    if (closes.length < period + 1) return rsi;

    let gains = 0;
    let losses = 0;

    for (let i = 1; i <= period; i++) {
      const change = closes[i] - closes[i - 1];
      if (change > 0) gains += change;
      else losses -= change;
    }

    let avgGain = gains / period;
    let avgLoss = losses / period;

    if (avgLoss === 0) rsi[period] = 100;
    else rsi[period] = 100 - 100 / (1 + avgGain / avgLoss);

    for (let i = period + 1; i < closes.length; i++) {
      const change = closes[i] - closes[i - 1];
      const gain = change > 0 ? change : 0;
      const loss = change < 0 ? -change : 0;

      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;

      if (avgLoss === 0) rsi[i] = 100;
      else rsi[i] = 100 - 100 / (1 + avgGain / avgLoss);
    }

    return rsi;
  }

  private calculateSMA(data: OHLCVData[], period: number): number[] {
    const closes = data.map((d) => d.close);
    const sma = new Array(closes.length).fill(0);

    for (let i = period - 1; i < closes.length; i++) {
      let sum = 0;
      for (let j = 0; j < period; j++) {
        sum += closes[i - j];
      }
      sma[i] = sum / period;
    }

    return sma;
  }

  private calculateEMA(data: OHLCVData[], period: number): number[] {
    const closes = data.map((d) => d.close);
    const ema = new Array(closes.length).fill(0);
    const multiplier = 2 / (period + 1);

    let sum = 0;
    for (let i = 0; i < period; i++) {
      sum += closes[i];
    }
    ema[period - 1] = sum / period;

    for (let i = period; i < closes.length; i++) {
      ema[i] = (closes[i] - ema[i - 1]) * multiplier + ema[i - 1];
    }

    return ema;
  }

  private calculateBollingerBands(
    data: OHLCVData[],
    period: number,
    stdDev: number,
  ): { upper: number[]; middle: number[]; lower: number[] } {
    const closes = data.map((d) => d.close);
    const upper = new Array(closes.length).fill(0);
    const middle = new Array(closes.length).fill(0);
    const lower = new Array(closes.length).fill(0);

    for (let i = period - 1; i < closes.length; i++) {
      let sum = 0;
      for (let j = 0; j < period; j++) {
        sum += closes[i - j];
      }
      const sma = sum / period;

      let variance = 0;
      for (let j = 0; j < period; j++) {
        variance += Math.pow(closes[i - j] - sma, 2);
      }
      const std = Math.sqrt(variance / period);

      middle[i] = sma;
      upper[i] = sma + stdDev * std;
      lower[i] = sma - stdDev * std;
    }

    return { upper, middle, lower };
  }

  private calculateMACD(
    data: OHLCVData[],
    fastPeriod: number,
    slowPeriod: number,
    signalPeriod: number,
  ): { macdLine: number[]; signalLine: number[]; histogram: number[] } {
    const fastEMA = this.calculateEMA(data, fastPeriod);
    const slowEMA = this.calculateEMA(data, slowPeriod);

    const macdLine = fastEMA.map((fast, i) => fast - slowEMA[i]);

    const signalLine = new Array(macdLine.length).fill(0);
    const multiplier = 2 / (signalPeriod + 1);

    let sum = 0;
    const startIdx = slowPeriod - 1;
    for (let i = startIdx; i < startIdx + signalPeriod; i++) {
      sum += macdLine[i];
    }
    signalLine[startIdx + signalPeriod - 1] = sum / signalPeriod;

    for (let i = startIdx + signalPeriod; i < macdLine.length; i++) {
      signalLine[i] =
        (macdLine[i] - signalLine[i - 1]) * multiplier + signalLine[i - 1];
    }

    const histogram = macdLine.map((macd, i) => macd - signalLine[i]);

    return { macdLine, signalLine, histogram };
  }

  private calculateStochastic(
    data: OHLCVData[],
    kPeriod: number,
    dPeriod: number,
  ): { k: number[]; d: number[] } {
    const k = new Array(data.length).fill(0);
    const d = new Array(data.length).fill(0);

    for (let i = kPeriod - 1; i < data.length; i++) {
      let highest = data[i].high;
      let lowest = data[i].low;

      for (let j = 0; j < kPeriod; j++) {
        if (data[i - j].high > highest) highest = data[i - j].high;
        if (data[i - j].low < lowest) lowest = data[i - j].low;
      }

      if (highest !== lowest) {
        k[i] = ((data[i].close - lowest) / (highest - lowest)) * 100;
      }
    }

    for (let i = kPeriod - 1 + dPeriod - 1; i < data.length; i++) {
      let sum = 0;
      for (let j = 0; j < dPeriod; j++) {
        sum += k[i - j];
      }
      d[i] = sum / dPeriod;
    }

    return { k, d };
  }

  private calculateATR(data: OHLCVData[], period: number): number[] {
    const atr = new Array(data.length).fill(0);
    const tr = new Array(data.length).fill(0);

    tr[0] = data[0].high - data[0].low;

    for (let i = 1; i < data.length; i++) {
      const hl = data[i].high - data[i].low;
      const hc = Math.abs(data[i].high - data[i - 1].close);
      const lc = Math.abs(data[i].low - data[i - 1].close);
      tr[i] = Math.max(hl, hc, lc);
    }

    let sum = 0;
    for (let i = 0; i < period; i++) {
      sum += tr[i];
    }
    atr[period - 1] = sum / period;

    for (let i = period; i < data.length; i++) {
      atr[i] = (atr[i - 1] * (period - 1) + tr[i]) / period;
    }

    return atr;
  }

  private calculateSupertrend(
    data: OHLCVData[],
    period: number,
    multiplier: number,
  ): { trend: number[]; direction: number[] } {
    const atr = this.calculateATR(data, period);
    const trend = new Array(data.length).fill(0);
    const direction = new Array(data.length).fill(1);

    const upperBand = new Array(data.length).fill(0);
    const lowerBand = new Array(data.length).fill(0);

    for (let i = period - 1; i < data.length; i++) {
      const hl2 = (data[i].high + data[i].low) / 2;
      upperBand[i] = hl2 + multiplier * atr[i];
      lowerBand[i] = hl2 - multiplier * atr[i];

      if (i === period - 1) {
        trend[i] = lowerBand[i];
        direction[i] = 1;
        continue;
      }

      if (data[i - 1].close > upperBand[i - 1]) {
        direction[i] = 1;
      } else if (data[i - 1].close < lowerBand[i - 1]) {
        direction[i] = -1;
      } else {
        direction[i] = direction[i - 1];
      }

      if (direction[i] === 1) {
        trend[i] = Math.max(lowerBand[i], trend[i - 1]);
      } else {
        trend[i] = Math.min(upperBand[i], trend[i - 1]);
      }
    }

    return { trend, direction };
  }
}
