import { Module } from '@nestjs/common';
import { YFinanceService } from './yfinance.service';
import { MarketDataController, MarketController } from './market-data.controller';

@Module({
  controllers: [MarketDataController, MarketController],
  providers: [YFinanceService],
  exports: [YFinanceService],
})
export class MarketDataModule {}
