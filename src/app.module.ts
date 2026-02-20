import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { StrategyModule } from './modules/strategy/strategy.module';
import { BacktestModule } from './modules/backtest/backtest.module';
import { SubscriptionModule } from './modules/subscription/subscription.module';
import { BrokerModule } from './modules/broker/broker.module';
import { AlgoxModule } from './modules/algox/algox.module';
import { NotificationModule } from './modules/notification/notification.module';
import { SupportModule } from './modules/support/support.module';
import { MarketDataModule } from './modules/market-data/market-data.module';
import { PaperTradingModule } from './modules/paper-trading/paper-trading.module';
import { AdminModule } from './modules/admin/admin.module';
import { EventsModule } from './modules/events/events.module';
import { WsModule } from './modules/websocket/ws.module';
import configuration from './config/configuration';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env', '.env.local'],
    }),
    PrismaModule,
    AuthModule,
    StrategyModule,
    BacktestModule,
    SubscriptionModule,
    BrokerModule,
    AlgoxModule,
    NotificationModule,
    SupportModule,
    MarketDataModule,
    PaperTradingModule,
    AdminModule,
    EventsModule,
    WsModule,
  ],
})
export class AppModule {}
