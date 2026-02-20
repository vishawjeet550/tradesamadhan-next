import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { BrokerProvider, BrokerCredentials } from './broker-provider.interface';

@Injectable()
export class KiteProvider implements BrokerProvider {
  private readonly logger = new Logger(KiteProvider.name);
  readonly brokerType = 'KITE';
  
  private apiKey: string;
  private apiSecret: string;
  private redirectUrl: string;

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.get<string>('kite.apiKey') || '';
    this.apiSecret = this.configService.get<string>('kite.apiSecret') || '';
    this.redirectUrl = this.configService.get<string>('kite.redirectUrl') || '';
  }

  getLoginUrl(state?: string): string {
    const params = new URLSearchParams({
      v: '3',
      api_key: this.apiKey,
    });

    if (state) {
      params.append('state', state);
    }

    return `https://kite.zerodha.com/connect/login?${params.toString()}`;
  }

  async handleCallback(params: Record<string, string>): Promise<BrokerCredentials> {
    const requestToken = params.request_token;

    if (!requestToken) {
      throw new Error('Request token not found in callback');
    }

    const checksum = crypto
      .createHash('sha256')
      .update(this.apiKey + requestToken + this.apiSecret)
      .digest('hex');

    const response = await fetch('https://api.kite.trade/session/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Kite-Version': '3',
      },
      body: new URLSearchParams({
        api_key: this.apiKey,
        request_token: requestToken,
        checksum,
      }).toString(),
    });

    if (!response.ok) {
      const error = await response.text();
      this.logger.error(`Kite token exchange failed: ${error}`);
      throw new Error('Failed to exchange token with Kite');
    }

    const data = await response.json();

    return {
      accessToken: data.data.access_token,
      publicToken: data.data.public_token,
      apiKey: this.apiKey,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    };
  }

  async getProfile(credentials: BrokerCredentials): Promise<any> {
    const response = await fetch('https://api.kite.trade/user/profile', {
      headers: {
        'Authorization': `token ${credentials.apiKey}:${credentials.accessToken}`,
        'X-Kite-Version': '3',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch profile from Kite');
    }

    const data = await response.json();
    return data.data;
  }

  async getPositions(credentials: BrokerCredentials): Promise<any[]> {
    const response = await fetch('https://api.kite.trade/portfolio/positions', {
      headers: {
        'Authorization': `token ${credentials.apiKey}:${credentials.accessToken}`,
        'X-Kite-Version': '3',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch positions from Kite');
    }

    const data = await response.json();
    return data.data?.net || [];
  }

  async getOrders(credentials: BrokerCredentials): Promise<any[]> {
    const response = await fetch('https://api.kite.trade/orders', {
      headers: {
        'Authorization': `token ${credentials.apiKey}:${credentials.accessToken}`,
        'X-Kite-Version': '3',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch orders from Kite');
    }

    const data = await response.json();
    return data.data || [];
  }

  async placeOrder(credentials: BrokerCredentials, order: any): Promise<any> {
    const response = await fetch('https://api.kite.trade/orders/regular', {
      method: 'POST',
      headers: {
        'Authorization': `token ${credentials.apiKey}:${credentials.accessToken}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Kite-Version': '3',
      },
      body: new URLSearchParams({
        tradingsymbol: order.symbol,
        exchange: order.exchange || 'NSE',
        transaction_type: order.side?.toUpperCase() || 'BUY',
        order_type: order.orderType?.toUpperCase() || 'MARKET',
        quantity: order.quantity.toString(),
        product: order.product || 'CNC',
        validity: order.validity || 'DAY',
        ...(order.price && { price: order.price.toString() }),
        ...(order.triggerPrice && { trigger_price: order.triggerPrice.toString() }),
      }).toString(),
    });

    if (!response.ok) {
      const error = await response.text();
      this.logger.error(`Kite order placement failed: ${error}`);
      throw new Error('Failed to place order with Kite');
    }

    const data = await response.json();
    return data.data;
  }
}
