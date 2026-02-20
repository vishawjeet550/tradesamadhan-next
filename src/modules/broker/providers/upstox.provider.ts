import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BrokerProvider, BrokerCredentials } from './broker-provider.interface';

@Injectable()
export class UpstoxProvider implements BrokerProvider {
  private readonly logger = new Logger(UpstoxProvider.name);
  readonly brokerType = 'UPSTOX';
  
  private apiKey: string;
  private apiSecret: string;
  private redirectUrl: string;

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.get<string>('upstox.apiKey') || '';
    this.apiSecret = this.configService.get<string>('upstox.apiSecret') || '';
    this.redirectUrl = this.configService.get<string>('upstox.redirectUrl') || '';
  }

  getLoginUrl(state?: string): string {
    const params = new URLSearchParams({
      client_id: this.apiKey,
      redirect_uri: this.redirectUrl,
      response_type: 'code',
    });

    if (state) {
      params.append('state', state);
    }

    return `https://api.upstox.com/v2/login/authorization/dialog?${params.toString()}`;
  }

  async handleCallback(params: Record<string, string>): Promise<BrokerCredentials> {
    const code = params.code;

    if (!code) {
      throw new Error('Authorization code not found in callback');
    }

    const response = await fetch('https://api.upstox.com/v2/login/authorization/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
      },
      body: new URLSearchParams({
        code,
        client_id: this.apiKey,
        client_secret: this.apiSecret,
        redirect_uri: this.redirectUrl,
        grant_type: 'authorization_code',
      }).toString(),
    });

    if (!response.ok) {
      const error = await response.text();
      this.logger.error(`Upstox token exchange failed: ${error}`);
      throw new Error('Failed to exchange token with Upstox');
    }

    const data = await response.json();

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      apiKey: this.apiKey,
      expiresAt: new Date(Date.now() + (data.expires_in || 86400) * 1000),
    };
  }

  async getProfile(credentials: BrokerCredentials): Promise<any> {
    const response = await fetch('https://api.upstox.com/v2/user/profile', {
      headers: {
        'Authorization': `Bearer ${credentials.accessToken}`,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch profile from Upstox');
    }

    const data = await response.json();
    return data.data;
  }

  async getPositions(credentials: BrokerCredentials): Promise<any[]> {
    const response = await fetch('https://api.upstox.com/v2/portfolio/short-term-positions', {
      headers: {
        'Authorization': `Bearer ${credentials.accessToken}`,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch positions from Upstox');
    }

    const data = await response.json();
    return data.data || [];
  }

  async getOrders(credentials: BrokerCredentials): Promise<any[]> {
    const response = await fetch('https://api.upstox.com/v2/order/retrieve-all', {
      headers: {
        'Authorization': `Bearer ${credentials.accessToken}`,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch orders from Upstox');
    }

    const data = await response.json();
    return data.data || [];
  }

  async placeOrder(credentials: BrokerCredentials, order: any): Promise<any> {
    const response = await fetch('https://api.upstox.com/v2/order/place', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${credentials.accessToken}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        quantity: order.quantity,
        product: order.product || 'D',
        validity: order.validity || 'DAY',
        price: order.price || 0,
        tag: order.tag || 'tradesamadhan',
        instrument_token: order.instrumentToken,
        order_type: order.orderType?.toUpperCase() || 'MARKET',
        transaction_type: order.side?.toUpperCase() || 'BUY',
        disclosed_quantity: 0,
        trigger_price: order.triggerPrice || 0,
        is_amo: false,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      this.logger.error(`Upstox order placement failed: ${error}`);
      throw new Error('Failed to place order with Upstox');
    }

    return await response.json();
  }
}
