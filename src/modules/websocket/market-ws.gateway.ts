import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, WebSocket } from 'ws';

@WebSocketGateway({
  path: '/api/v1/ws/market-overview',
  cors: { origin: '*' },
})
export class MarketWsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(MarketWsGateway.name);
  private clients: Set<WebSocket> = new Set();
  private marketDataInterval: NodeJS.Timeout | null = null;

  afterInit() {
    this.logger.log('Market WebSocket Gateway initialized');
    this.startMarketDataBroadcast();
  }

  handleConnection(client: WebSocket) {
    this.clients.add(client);
    this.logger.log(`Market WS client connected. Total: ${this.clients.size}`);
    
    // Send initial market data
    this.sendMarketData(client);
  }

  handleDisconnect(client: WebSocket) {
    this.clients.delete(client);
    this.logger.log(`Market WS client disconnected. Total: ${this.clients.size}`);
  }

  @SubscribeMessage('subscribe')
  handleSubscribe() {
    return { event: 'subscribed', data: { channel: 'market_overview' } };
  }

  private startMarketDataBroadcast() {
    // Broadcast market data every 5 seconds
    this.marketDataInterval = setInterval(() => {
      this.broadcastMarketData();
    }, 5000);
  }

  private sendMarketData(client: WebSocket) {
    const data = this.generateMarketData();
    try {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(data));
      }
    } catch (error) {
      this.logger.error(`Error sending market data: ${error.message}`);
    }
  }

  private broadcastMarketData() {
    const data = this.generateMarketData();
    const message = JSON.stringify(data);
    
    this.clients.forEach((client) => {
      try {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      } catch (error) {
        this.logger.error(`Error broadcasting: ${error.message}`);
      }
    });
  }

  private generateMarketData() {
    // Generate mock market data
    const baseNifty = 22500;
    const baseBankNifty = 47000;
    const niftyChange = (Math.random() - 0.5) * 100;
    const bankNiftyChange = (Math.random() - 0.5) * 200;

    return {
      type: 'market_overview',
      timestamp: new Date().toISOString(),
      data: {
        indices: [
          {
            symbol: 'NIFTY 50',
            name: 'NIFTY 50',
            ltp: baseNifty + niftyChange,
            change: niftyChange,
            changePercent: ((niftyChange / baseNifty) * 100).toFixed(2),
            open: baseNifty - 20,
            high: baseNifty + 50,
            low: baseNifty - 80,
            prevClose: baseNifty,
          },
          {
            symbol: 'NIFTY BANK',
            name: 'BANK NIFTY',
            ltp: baseBankNifty + bankNiftyChange,
            change: bankNiftyChange,
            changePercent: ((bankNiftyChange / baseBankNifty) * 100).toFixed(2),
            open: baseBankNifty - 50,
            high: baseBankNifty + 100,
            low: baseBankNifty - 150,
            prevClose: baseBankNifty,
          },
          {
            symbol: 'SENSEX',
            name: 'SENSEX',
            ltp: 74200 + (Math.random() - 0.5) * 200,
            change: (Math.random() - 0.5) * 200,
            changePercent: ((Math.random() - 0.5) * 0.5).toFixed(2),
            open: 74100,
            high: 74400,
            low: 73900,
            prevClose: 74200,
          },
        ],
        marketStatus: this.getMarketStatus(),
        topGainers: this.getTopGainers(),
        topLosers: this.getTopLosers(),
      },
    };
  }

  private getMarketStatus(): string {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const day = now.getDay();

    // Weekend
    if (day === 0 || day === 6) return 'CLOSED';

    // Pre-market: 9:00 - 9:15
    if (hours === 9 && minutes < 15) return 'PRE_OPEN';

    // Market hours: 9:15 - 15:30
    if ((hours === 9 && minutes >= 15) || (hours > 9 && hours < 15) || (hours === 15 && minutes <= 30)) {
      return 'OPEN';
    }

    // Post-market: 15:30 - 16:00
    if (hours === 15 && minutes > 30) return 'POST_CLOSE';

    return 'CLOSED';
  }

  private getTopGainers() {
    return [
      { symbol: 'RELIANCE', change: 2.5, ltp: 2450 },
      { symbol: 'TCS', change: 1.8, ltp: 3850 },
      { symbol: 'INFY', change: 1.5, ltp: 1520 },
    ];
  }

  private getTopLosers() {
    return [
      { symbol: 'HDFC', change: -1.2, ltp: 1680 },
      { symbol: 'ICICI', change: -0.9, ltp: 1050 },
      { symbol: 'SBIN', change: -0.7, ltp: 620 },
    ];
  }

  onModuleDestroy() {
    if (this.marketDataInterval) {
      clearInterval(this.marketDataInterval);
    }
  }
}
