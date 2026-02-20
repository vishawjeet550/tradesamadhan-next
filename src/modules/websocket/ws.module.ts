import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MarketWsGateway } from './market-ws.gateway';
import { NotificationWsGateway } from './notification-ws.gateway';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secret'),
        signOptions: { expiresIn: '24h' },
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [MarketWsGateway, NotificationWsGateway],
  exports: [MarketWsGateway, NotificationWsGateway],
})
export class WsModule {}
