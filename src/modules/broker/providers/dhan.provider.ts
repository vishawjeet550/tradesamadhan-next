import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BrokerProvider, BrokerCredentials } from './broker-provider.interface';

@Injectable()
export class DhanProvider implements BrokerProvider {
  private readonly logger = new Logger(DhanProvider.name);
  readonly brokerType = 'DHAN';
  
  private clientId: string;
  private apiKey: string;
  private apiSecret: string;
  private redirectUrl: string;

  constructor(private configService: ConfigService) {
    this.clientId = this.configService.get<string>('dhan.clientId') || '';
    this.apiKey = this.configService.get<string>('dhan.apiKey') || '';
    this.apiSecret = this.configService.get<string>('dhan.apiSecret') || '';
    this.redirectUrl = this.configService.get<string>('dhan.redirectUrl') || '';
  }

  getLoginUrl(state?: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUrl,
      response_type: 'code',
    });

    if (state) {
      params.append('state', state);
    }

    return `https://login.dhan.co/authorize?${params.toString()}`;
  }

  async handleCallback(params: Record<string, string>): Promise<BrokerCredentials> {
    const code = params.code;

    if (!code) {
      throw new Error('Authorization code not found in callback');
    }

    const response = await fetch('https://api.dhan.co/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.apiSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUrl,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      this.logger.error(`Dhan token exchange failed: ${error}`);
      throw new Error('Failed to exchange token with Dhan');
    }

    const data = await response.json();

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      apiKey: this.apiKey,
      expiresAt: new Date(Date.now() + (data.expires_in || 86400) * 1000),
    };
  }

  async refreshToken(credentials: BrokerCredentials): Promise<BrokerCredentials> {
    const response = await fetch('https://api.dhan.co/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.apiSecret,
        grant_type: 'refresh_token',
        refresh_token: credentials.refreshToken,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to refresh Dhan token');
    }

    const data = await response.json();

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || credentials.refreshToken,
      apiKey: this.apiKey,
      expiresAt: new Date(Date.now() + (data.expires_in || 86400) * 1000),
    };
  }

  async getPositions(credentials: BrokerCredentials): Promise<any[]> {
    const response = await fetch('https://api.dhan.co/positions', {
      headers: {
        'access-token': credentials.accessToken || '',
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch positions from Dhan');
    }

    const data = await response.json();
    return data.data || [];
  }

  async getOrders(credentials: BrokerCredentials): Promise<any[]> {
    const response = await fetch('https://api.dhan.co/orders', {
      headers: {
        'access-token': credentials.accessToken || '',
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch orders from Dhan');
    }

    const data = await response.json();
    return data.data || [];
  }

  async placeOrder(credentials: BrokerCredentials, order: any): Promise<any> {
    const response = await fetch('https://api.dhan.co/orders', {
      method: 'POST',
      headers: {
        'access-token': credentials.accessToken || '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        dhanClientId: this.clientId,
        transactionType: order.side?.toUpperCase() || 'BUY',
        exchangeSegment: order.exchange || 'NSE_EQ',
        productType: order.product || 'CNC',
        orderType: order.orderType?.toUpperCase() || 'MARKET',
        validity: order.validity || 'DAY',
        tradingSymbol: order.symbol,
        quantity: order.quantity,
        price: order.price || 0,
        triggerPrice: order.triggerPrice || 0,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      this.logger.error(`Dhan order placement failed: ${error}`);
      throw new Error('Failed to place order with Dhan');
    }

    return await response.json();
  }
}
