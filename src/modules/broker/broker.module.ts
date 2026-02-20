import { Module } from '@nestjs/common';
import { BrokerController } from './broker.controller';
import { BrokerService } from './broker.service';
import { KiteProvider } from './providers/kite.provider';
import { DhanProvider } from './providers/dhan.provider';
import { UpstoxProvider } from './providers/upstox.provider';

@Module({
  controllers: [BrokerController],
  providers: [BrokerService, KiteProvider, DhanProvider, UpstoxProvider],
  exports: [BrokerService],
})
export class BrokerModule {}
