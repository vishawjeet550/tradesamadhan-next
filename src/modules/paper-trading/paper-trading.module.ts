import { Module } from '@nestjs/common';
import { PaperTradingController, LiveTradingController } from './paper-trading.controller';
import { PaperTradingService } from './paper-trading.service';

@Module({
  controllers: [PaperTradingController, LiveTradingController],
  providers: [PaperTradingService],
  exports: [PaperTradingService],
})
export class PaperTradingModule {}
