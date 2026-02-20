import { Module } from '@nestjs/common';
import { BacktestController, TradingController } from './backtest.controller';
import { BacktestService } from './backtest.service';
import { BacktestEngine } from './backtest.engine';
import { IndicatorService } from './indicator.service';
import { MarketDataModule } from '../market-data/market-data.module';

@Module({
  imports: [MarketDataModule],
  controllers: [BacktestController, TradingController],
  providers: [BacktestService, BacktestEngine, IndicatorService],
  exports: [BacktestService],
})
export class BacktestModule {}
