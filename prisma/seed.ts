import { PrismaClient, SubscriptionTier, RunType, OrderType, StrategyStatus } from '@prisma/client';

const prisma = new PrismaClient();

// Sample trading strategies with real configurations
const sampleStrategies = [
  {
    displayName: 'EMA Crossover - NIFTY 50',
    folderName: 'Trend Following',
    runType: RunType.HISTORIC,
    orderType: OrderType.PAPER,
    status: StrategyStatus.DRAFT,
    granularity: '5minute',
    startDate: new Date('2025-01-01'),
    endDate: new Date('2025-12-31'),
    tradeConfig: {
      version: '2.17',
      instrumentGroups: [['INDEX:NIFTY 50:26000']],
      tradingType: 'intraday',
      pipeConfigs: [
        {
          id: 'ema_fast',
          type: 'EMA',
          name: 'EMA 9',
          params: { period: 9, source: 'close' },
        },
        {
          id: 'ema_slow',
          type: 'EMA',
          name: 'EMA 21',
          params: { period: 21, source: 'close' },
        },
      ],
      entry: {
        conditions: [
          {
            leftOperand: 'ema_fast',
            operator: 'crossesAbove',
            rightOperand: 'ema_slow',
            logicalOperator: 'AND',
          },
          {
            leftOperand: 'currentClose',
            operator: 'isAbove',
            rightOperand: 'ema_fast',
          },
        ],
        intents: [
          {
            instrument: 'INDEX:NIFTY 50:26000',
            action: 'BUY',
            quantity: { type: 'lots', value: 1 },
          },
        ],
      },
      exit: {
        conditions: [
          {
            leftOperand: 'ema_fast',
            operator: 'crossesBelow',
            rightOperand: 'ema_slow',
          },
        ],
      },
      expiry: {
        tradeType: 'intraday',
        tradeDuring: { start: '09:30', end: '15:00' },
        maxTransactionsPerDay: 3,
        exitTime: '15:15',
      },
      targets: {
        transaction: {
          stopLoss: { type: 'percentage', value: 1 },
          takeProfit: { type: 'percentage', value: 2 },
        },
      },
    },
  },
  {
    displayName: 'RSI Reversal - Bank NIFTY',
    folderName: 'Mean Reversion',
    runType: RunType.HISTORIC,
    orderType: OrderType.PAPER,
    status: StrategyStatus.DRAFT,
    granularity: '15minute',
    startDate: new Date('2025-01-01'),
    endDate: new Date('2025-12-31'),
    tradeConfig: {
      version: '2.17',
      instrumentGroups: [['INDEX:BANKNIFTY:26009']],
      tradingType: 'intraday',
      pipeConfigs: [
        {
          id: 'rsi_14',
          type: 'RSI',
          name: 'RSI 14',
          params: { period: 14, source: 'close' },
        },
        {
          id: 'sma_20',
          type: 'SMA',
          name: 'SMA 20',
          params: { period: 20, source: 'close' },
        },
      ],
      entry: {
        conditions: [
          {
            leftOperand: 'rsi_14',
            operator: 'isBelow',
            rightOperand: '30',
            logicalOperator: 'AND',
          },
          {
            leftOperand: 'currentClose',
            operator: 'isAbove',
            rightOperand: 'sma_20',
          },
        ],
        intents: [
          {
            instrument: 'INDEX:BANKNIFTY:26009',
            action: 'BUY',
            quantity: { type: 'lots', value: 1 },
          },
        ],
      },
      exit: {
        conditions: [
          {
            leftOperand: 'rsi_14',
            operator: 'isAbove',
            rightOperand: '70',
          },
        ],
      },
      expiry: {
        tradeType: 'intraday',
        tradeDuring: { start: '09:30', end: '15:00' },
        maxTransactionsPerDay: 2,
        exitTime: '15:15',
      },
      targets: {
        transaction: {
          stopLoss: { type: 'percentage', value: 0.5 },
          takeProfit: { type: 'percentage', value: 1.5 },
        },
      },
    },
  },
  {
    displayName: 'MACD Signal Crossover - Reliance',
    folderName: 'Momentum',
    runType: RunType.HISTORIC,
    orderType: OrderType.PAPER,
    status: StrategyStatus.DRAFT,
    granularity: '15minute',
    startDate: new Date('2025-01-01'),
    endDate: new Date('2025-12-31'),
    tradeConfig: {
      version: '2.17',
      instrumentGroups: [['EQ:RELIANCE:2885']],
      tradingType: 'intraday',
      pipeConfigs: [
        {
          id: 'macd',
          type: 'MACD',
          name: 'MACD',
          params: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9, source: 'close' },
        },
      ],
      entry: {
        conditions: [
          {
            leftOperand: 'macd.line',
            operator: 'crossesAbove',
            rightOperand: 'macd.signal',
            logicalOperator: 'AND',
          },
          {
            leftOperand: 'macd.histogram',
            operator: 'isAbove',
            rightOperand: '0',
          },
        ],
        intents: [
          {
            instrument: 'EQ:RELIANCE:2885',
            action: 'BUY',
            quantity: { type: 'shares', value: 100 },
          },
        ],
      },
      exit: {
        conditions: [
          {
            leftOperand: 'macd.line',
            operator: 'crossesBelow',
            rightOperand: 'macd.signal',
          },
        ],
      },
      expiry: {
        tradeType: 'intraday',
        tradeDuring: { start: '09:30', end: '15:00' },
        maxTransactionsPerDay: 2,
        exitTime: '15:20',
      },
      targets: {
        transaction: {
          stopLoss: { type: 'points', value: 20 },
          takeProfit: { type: 'points', value: 40 },
        },
      },
    },
  },
  {
    displayName: 'Supertrend Breakout - TCS',
    folderName: 'Trend Following',
    runType: RunType.HISTORIC,
    orderType: OrderType.PAPER,
    status: StrategyStatus.DRAFT,
    granularity: '5minute',
    startDate: new Date('2025-01-01'),
    endDate: new Date('2025-12-31'),
    tradeConfig: {
      version: '2.17',
      instrumentGroups: [['EQ:TCS:2953']],
      tradingType: 'intraday',
      pipeConfigs: [
        {
          id: 'supertrend',
          type: 'SUPERTREND',
          name: 'Supertrend 10,3',
          params: { period: 10, multiplier: 3 },
        },
        {
          id: 'atr_14',
          type: 'ATR',
          name: 'ATR 14',
          params: { period: 14 },
        },
      ],
      entry: {
        conditions: [
          {
            leftOperand: 'currentClose',
            operator: 'crossesAbove',
            rightOperand: 'supertrend',
          },
        ],
        intents: [
          {
            instrument: 'EQ:TCS:2953',
            action: 'BUY',
            quantity: { type: 'shares', value: 50 },
          },
        ],
      },
      exit: {
        conditions: [
          {
            leftOperand: 'currentClose',
            operator: 'crossesBelow',
            rightOperand: 'supertrend',
          },
        ],
      },
      expiry: {
        tradeType: 'intraday',
        tradeDuring: { start: '09:20', end: '15:00' },
        maxTransactionsPerDay: 3,
        exitTime: '15:15',
      },
      targets: {
        transaction: {
          stopLoss: { type: 'atr', value: 1.5 },
          takeProfit: { type: 'atr', value: 3 },
        },
      },
    },
  },
  {
    displayName: 'Bollinger Bands Squeeze - HDFC Bank',
    folderName: 'Volatility',
    runType: RunType.HISTORIC,
    orderType: OrderType.PAPER,
    status: StrategyStatus.DRAFT,
    granularity: '15minute',
    startDate: new Date('2025-01-01'),
    endDate: new Date('2025-12-31'),
    tradeConfig: {
      version: '2.17',
      instrumentGroups: [['EQ:HDFCBANK:1333']],
      tradingType: 'intraday',
      pipeConfigs: [
        {
          id: 'bb',
          type: 'BOLLINGER',
          name: 'Bollinger Bands 20,2',
          params: { period: 20, stdDev: 2, source: 'close' },
        },
        {
          id: 'volume_sma',
          type: 'SMA',
          name: 'Volume SMA 20',
          params: { period: 20, source: 'volume' },
        },
      ],
      entry: {
        conditions: [
          {
            leftOperand: 'currentClose',
            operator: 'crossesAbove',
            rightOperand: 'bb.upper',
            logicalOperator: 'AND',
          },
          {
            leftOperand: 'currentVolume',
            operator: 'isAbove',
            rightOperand: 'volume_sma',
          },
        ],
        intents: [
          {
            instrument: 'EQ:HDFCBANK:1333',
            action: 'BUY',
            quantity: { type: 'shares', value: 100 },
          },
        ],
      },
      exit: {
        conditions: [
          {
            leftOperand: 'currentClose',
            operator: 'crossesBelow',
            rightOperand: 'bb.middle',
          },
        ],
      },
      expiry: {
        tradeType: 'intraday',
        tradeDuring: { start: '09:30', end: '14:30' },
        maxTransactionsPerDay: 2,
        exitTime: '15:10',
      },
      targets: {
        transaction: {
          stopLoss: { type: 'percentage', value: 0.8 },
          takeProfit: { type: 'percentage', value: 1.6 },
        },
      },
    },
  },
  {
    displayName: 'VWAP Pullback - Infosys',
    folderName: 'Mean Reversion',
    runType: RunType.HISTORIC,
    orderType: OrderType.PAPER,
    status: StrategyStatus.DRAFT,
    granularity: '5minute',
    startDate: new Date('2025-01-01'),
    endDate: new Date('2025-12-31'),
    tradeConfig: {
      version: '2.17',
      instrumentGroups: [['EQ:INFY:1594']],
      tradingType: 'intraday',
      pipeConfigs: [
        {
          id: 'vwap',
          type: 'VWAP',
          name: 'VWAP',
          params: {},
        },
        {
          id: 'ema_9',
          type: 'EMA',
          name: 'EMA 9',
          params: { period: 9, source: 'close' },
        },
      ],
      entry: {
        conditions: [
          {
            leftOperand: 'currentClose',
            operator: 'isBelow',
            rightOperand: 'vwap',
            logicalOperator: 'AND',
          },
          {
            leftOperand: 'currentClose',
            operator: 'crossesAbove',
            rightOperand: 'ema_9',
          },
        ],
        intents: [
          {
            instrument: 'EQ:INFY:1594',
            action: 'BUY',
            quantity: { type: 'shares', value: 100 },
          },
        ],
      },
      exit: {
        conditions: [
          {
            leftOperand: 'currentClose',
            operator: 'crossesAbove',
            rightOperand: 'vwap',
          },
        ],
      },
      expiry: {
        tradeType: 'intraday',
        tradeDuring: { start: '10:00', end: '14:30' },
        maxTransactionsPerDay: 4,
        exitTime: '15:15',
      },
      targets: {
        transaction: {
          stopLoss: { type: 'percentage', value: 0.5 },
          takeProfit: { type: 'percentage', value: 1 },
        },
      },
    },
  },
];

async function main() {
  console.log('Seeding subscription plans...');

  const plans = [
    {
      name: 'Free',
      tier: SubscriptionTier.FREE,
      priceMonthly: 0,
      priceYearly: 0,
      description: 'Perfect for getting started with algo trading',
      backtestingCredits: 5,
      paperTradingEnabled: true,
      liveStrategiesLimit: 1,
      learningModuleAccess: true,
      videoContentAccess: false,
      freeSessionsPerMonth: 2,
      prioritySupport: false,
      isActive: true,
    },
    {
      name: 'Basic',
      tier: SubscriptionTier.BASIC,
      priceMonthly: 499,
      priceYearly: 4999,
      description: 'Essential tools for active traders',
      backtestingCredits: 50,
      paperTradingEnabled: true,
      liveStrategiesLimit: 3,
      learningModuleAccess: true,
      videoContentAccess: true,
      freeSessionsPerMonth: 5,
      prioritySupport: false,
      isActive: true,
    },
    {
      name: 'Pro',
      tier: SubscriptionTier.PRO,
      priceMonthly: 1499,
      priceYearly: 14999,
      description: 'Advanced features for serious traders',
      backtestingCredits: 200,
      paperTradingEnabled: true,
      liveStrategiesLimit: 10,
      learningModuleAccess: true,
      videoContentAccess: true,
      freeSessionsPerMonth: 15,
      prioritySupport: true,
      isActive: true,
    },
    {
      name: 'Premium',
      tier: SubscriptionTier.PREMIUM,
      priceMonthly: 4999,
      priceYearly: 49999,
      description: 'Complete solution for professional traders',
      backtestingCredits: 1000,
      paperTradingEnabled: true,
      liveStrategiesLimit: 50,
      learningModuleAccess: true,
      videoContentAccess: true,
      freeSessionsPerMonth: 50,
      prioritySupport: true,
      isActive: true,
    },
  ];

  for (const plan of plans) {
    const existing = await prisma.subscriptionPlan.findFirst({
      where: { tier: plan.tier },
    });

    if (!existing) {
      await prisma.subscriptionPlan.create({
        data: plan,
      });
      console.log(`Created plan: ${plan.name}`);
    } else {
      console.log(`Plan already exists: ${plan.name}`);
    }
  }

  console.log('Seeding completed for subscription plans!');

  // Seed sample strategies
  console.log('\nSeeding sample strategies...');

  // Get or create a demo user for strategies
  let demoUser = await prisma.user.findFirst({
    where: { email: 'demo@tradesamadhan.com' },
  });

  if (!demoUser) {
    // Create demo user
    demoUser = await prisma.user.create({
      data: {
        email: 'demo@tradesamadhan.com',
        hashedPassword: '$2b$10$dummy.hashed.password.for.demo.user.only',
        firstName: 'Demo',
        lastName: 'User',
        status: 'ACTIVE',
        isVerified: true,
        role: 'USER',
      },
    });
    console.log('Created demo user: demo@tradesamadhan.com');
  }

  for (const strategy of sampleStrategies) {
    const existing = await prisma.strategy.findFirst({
      where: {
        userId: demoUser.id,
        displayName: strategy.displayName,
      },
    });

    if (!existing) {
      await prisma.strategy.create({
        data: {
          ...strategy,
          userId: demoUser.id,
        },
      });
      console.log(`Created strategy: ${strategy.displayName}`);
    } else {
      console.log(`Strategy already exists: ${strategy.displayName}`);
    }
  }

  console.log('\nAll seeding completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
