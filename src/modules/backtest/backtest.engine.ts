import { Injectable, Logger } from '@nestjs/common';
import { IndicatorService, OHLCVData, IndicatorConfig } from './indicator.service';

export interface TradeConfig {
  instrumentGroups?: string[][];
  indicators?: IndicatorConfig[];
  pipeConfigs?: any[];
  entry?: {
    conditions?: Condition[];
    intents?: Intent[];
  };
  exit?: {
    conditions?: Condition[];
    intents?: Intent[];
  };
  cases?: Case[];
  advancedSettings?: Record<string, any>;
  expiry?: {
    tradeType?: string;
    tradeDuring?: {
      start?: string;
      end?: string;
      startTime?: string;
      endTime?: string;
    };
    exitTime?: string;
    expiryHandling?: {
      exitTime?: string;
    };
    maxTransactionsPerDay?: number;
  };
  targets?: {
    daily?: {
      stopLoss?: { type?: string; value?: number };
      takeProfit?: { type?: string; value?: number };
    };
    transaction?: {
      stopLoss?: { type?: string; value?: number };
      takeProfit?: { type?: string; value?: number };
    };
  };
}

export interface Condition {
  id?: string;
  leftOperand?: string | Operand;
  operator?: string;
  rightOperand?: string | Operand;
  rightValue?: number;
  logicalOperator?: string;
}

export interface Operand {
  type?: string;
  indicatorId?: string;
  property?: string;
  value?: number;
}

export interface Intent {
  id?: string;
  segmentType?: string;
  optionType?: string;
  strikeSelection?: string;
  expiryType?: string;
  side?: string;
  quantity?: number | { type?: string; value?: number };
  quantityType?: string;
  instrument?: {
    segment?: string;
    optionType?: string;
  };
  stopLoss?: { type?: string; value?: number };
  takeProfit?: { type?: string; value?: number };
}

export interface Case {
  entry?: {
    signal?: Condition[];
    intents?: Intent[];
  };
  exitSignal?: Condition[];
  exitIntents?: Intent[];
}

export interface Trade {
  instrument: string;
  side: string;
  quantity: number;
  entryTime: Date;
  entryPrice: number;
  exitTime?: Date;
  exitPrice?: number;
  profitLoss?: number;
  profitLossPercent?: number;
  exitReason?: string;
}

export interface WeekdayStats {
  profit: number;
  trades: number;
}

export interface BacktestResult {
  totalProfit: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  avgProfit: number;
  avgLoss: number;
  maxProfit: number;
  maxLoss: number;
  maxDrawdown: number;
  longestWinStreak: number;
  longestLossStreak: number;
  equityCurve: number[];
  trades: Trade[];
  analyticsByWeekday: Record<string, WeekdayStats>;
  analyticsByMonth: Record<string, number>;
  analyticsByYear: Record<string, number>;
}

const LOT_SIZES: Record<string, number> = {
  NIFTY: 50,
  BANKNIFTY: 15,
  FINNIFTY: 40,
  MIDCPNIFTY: 75,
  SENSEX: 10,
  BANKEX: 15,
};

// Map frontend operand names to OHLCV column names (matching Python trading_engine.py)
const PRICE_MAPPING: Record<string, string> = {
  currentClose: 'close',
  currentOpen: 'open',
  currentHigh: 'high',
  currentLow: 'low',
  currentVolume: 'volume',
  close: 'close',
  open: 'open',
  high: 'high',
  low: 'low',
  volume: 'volume',
  candle_close: 'close',
  candle_open: 'open',
  candle_high: 'high',
  candle_low: 'low',
  candle_volume: 'volume',
};

// Previous candle mappings
const PREV_PRICE_MAPPING: Record<string, string> = {
  previousClose: 'close',
  previousOpen: 'open',
  previousHigh: 'high',
  previousLow: 'low',
  previousVolume: 'volume',
};

@Injectable()
export class BacktestEngine {
  private readonly logger = new Logger(BacktestEngine.name);
  private previousValues: Map<string, number> = new Map();

  constructor(private indicatorService: IndicatorService) {}

  async runSimulation(
    data: OHLCVData[],
    tradeConfig: TradeConfig,
    initialCapital: number,
  ): Promise<BacktestResult> {
    this.logger.log(`Starting simulation with ${data.length} candles`);
    this.previousValues.clear();

    // Convert pipeConfigs to IndicatorConfig format and calculate indicators
    const pipeConfigs = tradeConfig.pipeConfigs || [];
    const indicators: IndicatorConfig[] = tradeConfig.indicators || [];
    
    // Convert pipeConfigs to indicator configs
    for (const pipe of pipeConfigs) {
      const indicatorConfig: IndicatorConfig = {
        type: pipe.type || '',
        name: pipe.id || pipe.name || '', // Use id as the name for lookups
        config: pipe.params || {},
      };
      indicators.push(indicatorConfig);
      this.logger.log(`Added indicator from pipeConfig: ${indicatorConfig.name} (type: ${indicatorConfig.type})`);
    }
    
    // Calculate all indicators
    const indicatorValues = this.indicatorService.calculateIndicators(data, indicators);
    
    // Log calculated indicators
    for (const [name, values] of indicatorValues.entries()) {
      const lastValue = values[values.length - 1];
      this.logger.log(`Indicator ${name}: last value = ${lastValue?.toFixed(2) || 'N/A'}`);
    }

    // Build indicator ID mapping for lookup
    const indicatorIdMap = new Map<string, string>();
    for (const pipe of pipeConfigs) {
      const id = pipe.id || '';
      const name = pipe.name || '';
      if (id) {
        // Map various formats to the indicator name we stored
        indicatorIdMap.set(id, id);
        indicatorIdMap.set(`indicator_${id}_value`, id);
        indicatorIdMap.set(`indicator_${id}`, id);
        if (name) {
          indicatorIdMap.set(name, id);
        }
      }
    }
    
    // Also build from indicators array
    for (const indicator of indicators) {
      const indicatorId = indicator.config?.id || indicator.name;
      indicatorIdMap.set(`indicator_${indicatorId}_value`, indicator.name);
      indicatorIdMap.set(indicatorId, indicator.name);
    }

    // Convert entry/exit format to case format if needed
    let cases = tradeConfig.cases || [];
    if (!cases.length) {
      const entryConfig = tradeConfig.entry || {};
      const exitConfig = tradeConfig.exit || {};

      if (entryConfig.conditions?.length || entryConfig.intents?.length) {
        cases = [
          {
            entry: {
              signal: entryConfig.conditions || [],
              intents: entryConfig.intents || [],
            },
            exitSignal: exitConfig.conditions || [],
            exitIntents: exitConfig.intents || [],
          },
        ];
        this.logger.log('Converted entry/exit format to case format');
      }
    }

    if (!cases.length) {
      this.logger.warn('No cases found, returning empty result');
      return this.createEmptyResult();
    }

    const caseConfig = cases[0];
    const entryConditions = caseConfig.entry?.signal || [];
    const entryIntents = caseConfig.entry?.intents || [];
    const exitConditions = caseConfig.exitSignal || [];

    // Log conditions for debugging
    if (entryConditions.length > 0) {
      this.logger.log(`Entry conditions: ${JSON.stringify(entryConditions.map(c => ({
        left: c.leftOperand,
        op: c.operator,
        right: c.rightOperand || c.rightValue
      })))}`);
    }
    if (exitConditions.length > 0) {
      this.logger.log(`Exit conditions: ${JSON.stringify(exitConditions.map(c => ({
        left: c.leftOperand,
        op: c.operator,
        right: c.rightOperand || c.rightValue
      })))}`);
    }

    const trades: Trade[] = [];
    const equityCurve: number[] = [];
    let capital = initialCapital;
    let openTrade: Trade | null = null;
    let tradeCountToday = 0;
    let currentDate: string | null = null;

    const instrument = this.getInstrument(tradeConfig);
    const firstIntent = entryIntents[0] as any;
    const intentInstrument = firstIntent?.instrument;
    const segmentType = firstIntent?.segmentType || intentInstrument?.segment || 'equity';
    const side = firstIntent?.side || 'buy';
    const quantity = this.getQuantity(firstIntent, instrument);

    // Get trading configuration
    const expiry = tradeConfig.expiry || {};
    const tradeDuring = expiry.tradeDuring || {};
    const startTime = tradeDuring.start || tradeDuring.startTime || '09:15';
    const endTime = tradeDuring.end || tradeDuring.endTime || '15:25';
    const maxTransactionsPerDay = expiry.maxTransactionsPerDay || 10;
    const exitTime = expiry.exitTime || expiry.expiryHandling?.exitTime || '15:25';
    const tradeType = expiry.tradeType || 'intraday';

    // Get transaction-level stop loss/take profit
    const targets = tradeConfig.targets || {};
    const txnTargets = targets.transaction || {};
    const txnStopLoss = txnTargets.stopLoss;
    const txnTakeProfit = txnTargets.takeProfit;

    this.logger.log(`Trading ${instrument}, segment: ${segmentType}, side: ${side}, qty: ${quantity}`);
    this.logger.log(`Trade type: ${tradeType}, Time: ${startTime} to ${endTime}, Max trades/day: ${maxTransactionsPerDay}`);

    // Start from index 50 to have enough data for indicators
    for (let i = 50; i < data.length; i++) {
      const candle = data[i];
      const timestamp = candle.timestamp;
      const dateStr = timestamp.toISOString().split('T')[0];
      
      // Reset daily counters on new day
      if (dateStr !== currentDate) {
        currentDate = dateStr;
        tradeCountToday = 0;
        this.logger.debug(`New trading day: ${dateStr}`);
      }

      // Check time bounds for intraday
      if (tradeType === 'intraday') {
        const timeStr = timestamp.toTimeString().substring(0, 5);
        
        // Force exit at end of day
        if (timeStr >= exitTime && openTrade) {
          const pnl = this.calculatePnL(openTrade, candle.close, segmentType);
          openTrade.exitTime = timestamp;
          openTrade.exitPrice = candle.close;
          openTrade.profitLoss = pnl;
          openTrade.profitLossPercent = (pnl / (openTrade.entryPrice * openTrade.quantity)) * 100;
          openTrade.exitReason = 'intraday_forced_exit';
          
          capital += pnl;
          trades.push({ ...openTrade });
          this.logger.log(`Forced exit at EOD: P&L = ${pnl.toFixed(2)}`);
          openTrade = null;
          tradeCountToday++;
          continue;
        }

        // Skip if outside trading hours
        if (timeStr < startTime || timeStr > endTime) {
          equityCurve.push(capital);
          continue;
        }
      }

      // Check max trades per day
      if (tradeCountToday >= maxTransactionsPerDay) {
        equityCurve.push(capital);
        continue;
      }

      // Check stop loss / take profit for open trade
      if (openTrade && (txnStopLoss?.value || txnTakeProfit?.value)) {
        const currentPnL = this.calculatePnL(openTrade, candle.close, segmentType);
        const pnlPercent = ((candle.close - openTrade.entryPrice) / openTrade.entryPrice) * 100 * (openTrade.side === 'buy' ? 1 : -1);
        
        let shouldExit = false;
        let exitReason = '';

        // Check stop loss
        if (txnStopLoss?.value) {
          const slValue = txnStopLoss.value;
          const slType = txnStopLoss.type || 'percentage';
          
          if ((slType === '%' || slType === 'percentage') && pnlPercent <= -slValue) {
            shouldExit = true;
            exitReason = `stop_loss_${slValue}%`;
          } else if ((slType === '₹' || slType === 'points' || slType === 'amount') && currentPnL <= -slValue) {
            shouldExit = true;
            exitReason = `stop_loss_₹${slValue}`;
          }
        }

        // Check take profit
        if (!shouldExit && txnTakeProfit?.value) {
          const tpValue = txnTakeProfit.value;
          const tpType = txnTakeProfit.type || 'percentage';
          
          if ((tpType === '%' || tpType === 'percentage') && pnlPercent >= tpValue) {
            shouldExit = true;
            exitReason = `take_profit_${tpValue}%`;
          } else if ((tpType === '₹' || tpType === 'points' || tpType === 'amount') && currentPnL >= tpValue) {
            shouldExit = true;
            exitReason = `take_profit_₹${tpValue}`;
          }
        }

        if (shouldExit) {
          openTrade.exitTime = timestamp;
          openTrade.exitPrice = candle.close;
          openTrade.profitLoss = currentPnL;
          openTrade.profitLossPercent = pnlPercent;
          openTrade.exitReason = exitReason;
          
          capital += currentPnL;
          trades.push({ ...openTrade });
          this.logger.log(`Exit on ${exitReason}: P&L = ${currentPnL.toFixed(2)}`);
          openTrade = null;
          tradeCountToday++;
          equityCurve.push(capital);
          continue;
        }
      }

      // Check exit signal if we have an open trade
      if (openTrade) {
        const exitSignal = this.evaluateConditions(
          exitConditions,
          data,
          i,
          indicatorValues,
          indicatorIdMap,
        );

        if (exitSignal) {
          const pnl = this.calculatePnL(openTrade, candle.close, segmentType);
          openTrade.exitTime = timestamp;
          openTrade.exitPrice = candle.close;
          openTrade.profitLoss = pnl;
          openTrade.profitLossPercent = (pnl / (openTrade.entryPrice * openTrade.quantity)) * 100;
          openTrade.exitReason = 'exit_signal';

          capital += pnl;
          trades.push({ ...openTrade });
          this.logger.log(`Exit signal at ${timestamp}: price=${candle.close}, P&L=${pnl.toFixed(2)}`);
          openTrade = null;
          tradeCountToday++;
        }
      }

      // Check entry signal if no open trade
      if (!openTrade) {
        const entrySignal = this.evaluateConditions(
          entryConditions,
          data,
          i,
          indicatorValues,
          indicatorIdMap,
        );

        if (entrySignal) {
          openTrade = {
            instrument,
            side,
            quantity,
            entryTime: timestamp,
            entryPrice: candle.close,
          };
          this.logger.log(`Entry signal at ${timestamp}: price=${candle.close}, qty=${quantity}`);
        }
      }

      equityCurve.push(capital);
    }

    // Close any remaining open position at end of simulation
    if (openTrade && data.length > 0) {
      const lastCandle = data[data.length - 1];
      const pnl = this.calculatePnL(openTrade, lastCandle.close, segmentType);
      openTrade.exitTime = lastCandle.timestamp;
      openTrade.exitPrice = lastCandle.close;
      openTrade.profitLoss = pnl;
      openTrade.profitLossPercent = (pnl / (openTrade.entryPrice * openTrade.quantity)) * 100;
      openTrade.exitReason = 'simulation_end';

      capital += pnl;
      trades.push({ ...openTrade });
      this.logger.log(`Forced exit at simulation end: P&L = ${pnl.toFixed(2)}`);
    }

    this.logger.log(`Simulation complete: ${trades.length} trades, Total P&L: ${(capital - initialCapital).toFixed(2)}`);
    return this.calculateResults(trades, equityCurve, initialCapital);
  }

  private getInstrument(tradeConfig: TradeConfig): string {
    const instrumentGroups = tradeConfig.instrumentGroups || [];
    if (instrumentGroups.length && instrumentGroups[0].length) {
      return instrumentGroups[0][0];
    }
    return 'NIFTY';
  }

  private getQuantity(intent: Intent | undefined, instrument: string): number {
    if (!intent) return 1;

    let qtyValue = 1;
    let qtyType = intent.quantityType;

    // Handle frontend format where quantity is an object { type: "lots", value: 1 }
    if (typeof intent.quantity === 'object' && intent.quantity !== null) {
      qtyValue = (intent.quantity as any).value || 1;
      qtyType = (intent.quantity as any).type || 'lots';
    } else if (typeof intent.quantity === 'number') {
      qtyValue = intent.quantity;
    }

    if (qtyType === 'lots') {
      const lotSize = LOT_SIZES[instrument] || 1;
      return qtyValue * lotSize;
    }

    return qtyValue;
  }

  private calculatePnL(trade: Trade, exitPrice: number, segmentType: string): number {
    const priceDiff = exitPrice - trade.entryPrice;
    const direction = trade.side === 'buy' ? 1 : -1;
    return priceDiff * direction * trade.quantity;
  }

  /**
   * Evaluate multiple conditions with AND/OR logic
   * Matches Python ConditionEvaluator.evaluate_conditions()
   */
  private evaluateConditions(
    conditions: Condition[],
    data: OHLCVData[],
    index: number,
    indicatorValues: Map<string, number[]>,
    indicatorIdMap: Map<string, string>,
  ): boolean {
    if (!conditions.length) return false;

    let result = true;
    let logicalOp = 'AND';

    for (const condition of conditions) {
      const condResult = this.evaluateCondition(
        condition,
        data,
        index,
        indicatorValues,
        indicatorIdMap,
      );

      if (logicalOp === 'AND') {
        result = result && condResult;
      } else {
        result = result || condResult;
      }

      // Get next logical operator from this condition
      logicalOp = condition.logicalOperator || 'AND';
    }

    return result;
  }

  /**
   * Evaluate a single condition
   * Matches Python ConditionEvaluator.evaluate_condition()
   */
  private evaluateCondition(
    condition: Condition,
    data: OHLCVData[],
    index: number,
    indicatorValues: Map<string, number[]>,
    indicatorIdMap: Map<string, string>,
  ): boolean {
    const leftOperand = condition.leftOperand;
    const rightOperand = condition.rightOperand;
    const rightValue = condition.rightValue;
    const operator = condition.operator || 'isAbove';

    // Get left value
    const leftVal = this.getOperandValue(
      leftOperand,
      data,
      index,
      indicatorValues,
      indicatorIdMap,
    );

    if (leftVal === null) {
      return false;
    }

    // Get right value (could be another operand or a fixed value)
    let rightVal: number | null;
    if (rightValue !== undefined && rightValue !== null) {
      rightVal = rightValue;
    } else {
      rightVal = this.getOperandValue(
        rightOperand,
        data,
        index,
        indicatorValues,
        indicatorIdMap,
      );
    }

    if (rightVal === null) {
      return false;
    }

    // Handle crossing operators (need previous values)
    if (operator.startsWith('crosses')) {
      const leftKey = `prev_${String(leftOperand)}`;
      const rightKey = `prev_${String(rightOperand)}`;
      
      const prevLeft = this.previousValues.get(leftKey) ?? leftVal;
      const prevRight = this.previousValues.get(rightKey) ?? rightVal;
      
      const result = this.compareCrossing(leftVal, rightVal, prevLeft, prevRight, operator);
      
      // Store current as previous for next evaluation
      this.previousValues.set(leftKey, leftVal);
      this.previousValues.set(rightKey, rightVal);
      
      return result;
    }

    return this.compareValues(leftVal, rightVal, operator);
  }

  /**
   * Get value for an operand
   * Matches Python ConditionEvaluator.get_operand_value()
   */
  private getOperandValue(
    operand: string | Operand | undefined,
    data: OHLCVData[],
    index: number,
    indicatorValues: Map<string, number[]>,
    indicatorIdMap: Map<string, string>,
  ): number | null {
    if (!operand) return null;

    const candle = data[index];
    if (!candle) return null;

    // Handle string operands (frontend format)
    if (typeof operand === 'string') {
      // Check direct OHLCV mapping (currentClose -> close, etc.)
      if (PRICE_MAPPING[operand]) {
        const prop = PRICE_MAPPING[operand];
        return candle[prop as keyof OHLCVData] as number;
      }

      // Check previous candle mapping
      if (PREV_PRICE_MAPPING[operand]) {
        const prevIndex = index - 1;
        if (prevIndex < 0 || !data[prevIndex]) return null;
        const prop = PREV_PRICE_MAPPING[operand];
        return data[prevIndex][prop as keyof OHLCVData] as number;
      }

      // Check indicator values - try multiple lookup strategies
      // Strategy 1: Direct lookup via indicatorIdMap
      if (indicatorIdMap.has(operand)) {
        const indicatorName = indicatorIdMap.get(operand)!;
        const values = indicatorValues.get(indicatorName);
        if (values && values[index] !== undefined && !isNaN(values[index])) {
          return values[index];
        }
      }

      // Strategy 2: Direct lookup in indicatorValues
      if (indicatorValues.has(operand)) {
        const values = indicatorValues.get(operand);
        if (values && values[index] !== undefined && !isNaN(values[index])) {
          return values[index];
        }
      }
      
      // Strategy 3: Check for sub-indicator (e.g., macd.line, bb.upper)
      if (operand.includes('.')) {
        const [baseId, subKey] = operand.split('.');
        const subIndicatorKey = `${baseId}_${subKey}`;
        if (indicatorValues.has(subIndicatorKey)) {
          const values = indicatorValues.get(subIndicatorKey);
          if (values && values[index] !== undefined && !isNaN(values[index])) {
            return values[index];
          }
        }
      }
      
      // Strategy 4: Partial/case-insensitive match
      for (const [key, values] of indicatorValues.entries()) {
        if (key === operand || key.toLowerCase() === operand.toLowerCase()) {
          if (values && values[index] !== undefined && !isNaN(values[index])) {
            return values[index];
          }
        }
      }

      // Try as numeric value
      const numVal = parseFloat(operand);
      if (!isNaN(numVal)) {
        return numVal;
      }

      this.logger.debug(`Could not resolve operand: ${operand}`);
      return null;
    }

    // Handle object operands
    if (typeof operand === 'object') {
      const type = operand.type || '';
      const property = operand.property || 'close';

      if (type === 'fixedNumber') {
        return operand.value ?? 0;
      }

      if (type === 'candle' || type.includes('candle')) {
        return candle[property as keyof OHLCVData] as number;
      }

      if (type === 'candle_prev') {
        const prevIndex = index - 1;
        if (prevIndex < 0 || !data[prevIndex]) return null;
        return data[prevIndex][property as keyof OHLCVData] as number;
      }

      if (operand.indicatorId) {
        const lookupKey = `indicator_${operand.indicatorId}_value`;
        const indicatorName = indicatorIdMap.get(lookupKey) || operand.indicatorId;
        const values = indicatorValues.get(indicatorName);
        if (values && values[index] !== undefined) {
          return values[index];
        }
      }
    }

    return null;
  }

  /**
   * Compare two values using the specified operator
   * Matches Python OPERATORS mapping
   */
  private compareValues(left: number, right: number, operator: string): boolean {
    switch (operator) {
      case 'isAbove':
      case 'is_above':
      case '>':
      case 'greaterThan':
        return left > right;
      case 'isBelow':
      case 'is_below':
      case '<':
      case 'lessThan':
        return left < right;
      case 'equalTo':
      case 'isEqual':
      case 'is_equal':
      case '==':
      case '===':
        return Math.abs(left - right) < 1e-6;
      case 'notEqualTo':
      case 'isNotEqual':
      case 'is_not_equal':
      case '!=':
      case '!==':
        return Math.abs(left - right) >= 1e-6;
      case 'isGreaterThanOrEqual':
      case 'greaterThanOrEqual':
      case '>=':
        return left >= right;
      case 'isLessThanOrEqual':
      case 'lessThanOrEqual':
      case '<=':
        return left <= right;
      default:
        this.logger.warn(`Unknown operator: ${operator}`);
        return false;
    }
  }

  /**
   * Compare values for crossing operators
   * Matches Python crossesAbove/crossesBelow logic
   */
  private compareCrossing(
    left: number,
    right: number,
    prevLeft: number,
    prevRight: number,
    operator: string,
  ): boolean {
    switch (operator) {
      case 'crossesAbove':
      case 'crosses_above':
        // Previous left was below or equal, current left is above
        return prevLeft <= prevRight && left > right;
      case 'crossesBelow':
      case 'crosses_below':
        // Previous left was above or equal, current left is below
        return prevLeft >= prevRight && left < right;
      default:
        return false;
    }
  }

  private calculateResults(
    trades: Trade[],
    equityCurve: number[],
    initialCapital: number,
  ): BacktestResult {
    if (!trades.length) {
      return this.createEmptyResult();
    }

    const profits = trades.map((t) => t.profitLoss || 0);
    const winningTrades = trades.filter((t) => (t.profitLoss || 0) > 0);
    const losingTrades = trades.filter((t) => (t.profitLoss || 0) <= 0);

    const totalProfit = profits.reduce((sum, p) => sum + p, 0);
    const avgProfit =
      winningTrades.length > 0
        ? winningTrades.reduce((sum, t) => sum + (t.profitLoss || 0), 0) / winningTrades.length
        : 0;
    const avgLoss =
      losingTrades.length > 0
        ? losingTrades.reduce((sum, t) => sum + (t.profitLoss || 0), 0) / losingTrades.length
        : 0;

    let maxDrawdown = 0;
    let peak = initialCapital;
    for (const equity of equityCurve) {
      if (equity > peak) peak = equity;
      const drawdown = ((peak - equity) / peak) * 100;
      if (drawdown > maxDrawdown) maxDrawdown = drawdown;
    }

    let longestWinStreak = 0;
    let longestLossStreak = 0;
    let currentWinStreak = 0;
    let currentLossStreak = 0;

    for (const trade of trades) {
      if ((trade.profitLoss || 0) > 0) {
        currentWinStreak++;
        currentLossStreak = 0;
        if (currentWinStreak > longestWinStreak) longestWinStreak = currentWinStreak;
      } else {
        currentLossStreak++;
        currentWinStreak = 0;
        if (currentLossStreak > longestLossStreak) longestLossStreak = currentLossStreak;
      }
    }

    return {
      totalProfit,
      totalTrades: trades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate: trades.length > 0 ? (winningTrades.length / trades.length) * 100 : 0,
      avgProfit,
      avgLoss,
      maxProfit: Math.max(...profits, 0),
      maxLoss: Math.min(...profits, 0),
      maxDrawdown,
      longestWinStreak,
      longestLossStreak,
      equityCurve,
      trades,
      analyticsByWeekday: this.calculateWeekdayAnalytics(trades),
      analyticsByMonth: this.calculateMonthAnalytics(trades),
      analyticsByYear: this.calculateYearAnalytics(trades),
    };
  }

  private calculateWeekdayAnalytics(trades: Trade[]): Record<string, WeekdayStats> {
    const weekdayStats: Record<string, WeekdayStats> = {};
    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    for (const trade of trades) {
      if (!trade.exitTime) continue;
      
      const exitDate = new Date(trade.exitTime);
      const weekday = weekdays[exitDate.getDay()];
      
      if (!weekdayStats[weekday]) {
        weekdayStats[weekday] = { profit: 0, trades: 0 };
      }
      
      weekdayStats[weekday].profit += trade.profitLoss || 0;
      weekdayStats[weekday].trades += 1;
    }

    return weekdayStats;
  }

  private calculateMonthAnalytics(trades: Trade[]): Record<string, number> {
    const monthStats: Record<string, number> = {};
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (const trade of trades) {
      if (!trade.exitTime) continue;
      
      const exitDate = new Date(trade.exitTime);
      const month = months[exitDate.getMonth()];
      
      if (!monthStats[month]) {
        monthStats[month] = 0;
      }
      
      monthStats[month] += trade.profitLoss || 0;
    }

    return monthStats;
  }

  private calculateYearAnalytics(trades: Trade[]): Record<string, number> {
    const yearStats: Record<string, number> = {};

    for (const trade of trades) {
      if (!trade.exitTime) continue;
      
      const exitDate = new Date(trade.exitTime);
      const year = exitDate.getFullYear().toString();
      
      if (!yearStats[year]) {
        yearStats[year] = 0;
      }
      
      yearStats[year] += trade.profitLoss || 0;
    }

    return yearStats;
  }

  private createEmptyResult(): BacktestResult {
    return {
      totalProfit: 0,
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      winRate: 0,
      avgProfit: 0,
      avgLoss: 0,
      maxProfit: 0,
      maxLoss: 0,
      maxDrawdown: 0,
      longestWinStreak: 0,
      longestLossStreak: 0,
      equityCurve: [],
      trades: [],
      analyticsByWeekday: {},
      analyticsByMonth: {},
      analyticsByYear: {},
    };
  }
}
