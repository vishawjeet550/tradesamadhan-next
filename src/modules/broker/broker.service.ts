import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { KiteProvider } from './providers/kite.provider';
import { DhanProvider } from './providers/dhan.provider';
import { UpstoxProvider } from './providers/upstox.provider';
import { BrokerProvider, BrokerCredentials } from './providers/broker-provider.interface';
import { BrokerType } from './dto';

@Injectable()
export class BrokerService {
  private readonly logger = new Logger(BrokerService.name);
  private providers: Map<string, BrokerProvider>;

  constructor(
    private prisma: PrismaService,
    private kiteProvider: KiteProvider,
    private dhanProvider: DhanProvider,
    private upstoxProvider: UpstoxProvider,
  ) {
    this.providers = new Map<string, BrokerProvider>();
    this.providers.set('KITE', this.kiteProvider);
    this.providers.set('ZERODHA', this.kiteProvider);
    this.providers.set('DHAN', this.dhanProvider);
    this.providers.set('UPSTOX', this.upstoxProvider);
  }

  private getProvider(broker: string): BrokerProvider {
    const provider = this.providers.get(broker.toUpperCase());
    if (!provider) {
      throw new BadRequestException(`Broker ${broker} is not supported`);
    }
    return provider;
  }

  getLoginUrl(broker: string, userId: number): string {
    const provider = this.getProvider(broker);
    const state = Buffer.from(JSON.stringify({ userId, broker })).toString('base64');
    return provider.getLoginUrl(state);
  }

  async handleCallback(broker: string, userId: number, params: Record<string, string>) {
    const provider = this.getProvider(broker);
    
    try {
      const credentials = await provider.handleCallback(params);

      const existingConnection = await this.prisma.brokerConnection.findFirst({
        where: { userId, broker: broker.toUpperCase() as any },
      });

      if (existingConnection) {
        await this.prisma.brokerConnection.update({
          where: { id: existingConnection.id },
          data: {
            status: 'CONNECTED',
            accessToken: credentials.accessToken,
            refreshToken: credentials.refreshToken,
            publicToken: credentials.publicToken,
            apiKey: credentials.apiKey,
            expiresAt: credentials.expiresAt,
            connectedAt: new Date(),
            disconnectedAt: null,
          },
        });
      } else {
        await this.prisma.brokerConnection.create({
          data: {
            userId,
            broker: broker.toUpperCase() as any,
            status: 'CONNECTED',
            accessToken: credentials.accessToken,
            refreshToken: credentials.refreshToken,
            publicToken: credentials.publicToken,
            apiKey: credentials.apiKey,
            expiresAt: credentials.expiresAt,
            connectedAt: new Date(),
          },
        });
      }

      this.logger.log(`Broker ${broker} connected for user ${userId}`);

      return {
        success: true,
        broker,
        status: 'CONNECTED',
        message: `Successfully connected to ${broker}`,
      };
    } catch (error) {
      this.logger.error(`Failed to connect ${broker} for user ${userId}: ${error.message}`);
      
      await this.prisma.brokerConnection.upsert({
        where: {
          userId_broker: { userId, broker: broker.toUpperCase() as any },
        },
        create: {
          userId,
          broker: broker.toUpperCase() as any,
          status: 'FAILED',
        },
        update: {
          status: 'FAILED',
        },
      });

      throw new BadRequestException(`Failed to connect to ${broker}: ${error.message}`);
    }
  }

  async getConnectedBrokers(userId: number) {
    const connections = await this.prisma.brokerConnection.findMany({
      where: { userId },
      select: {
        id: true,
        broker: true,
        status: true,
        connectedAt: true,
        expiresAt: true,
      },
    });

    return connections.map((conn) => ({
      ...conn,
      isExpired: conn.expiresAt ? new Date() > conn.expiresAt : false,
    }));
  }

  async disconnectBroker(userId: number, broker: string) {
    const connection = await this.prisma.brokerConnection.findFirst({
      where: { userId, broker: broker.toUpperCase() as any },
    });

    if (!connection) {
      throw new NotFoundException('Broker connection not found');
    }

    await this.prisma.brokerConnection.update({
      where: { id: connection.id },
      data: {
        status: 'DISCONNECTED',
        accessToken: null,
        refreshToken: null,
        publicToken: null,
        disconnectedAt: new Date(),
      },
    });

    return {
      success: true,
      message: `Disconnected from ${broker}`,
    };
  }

  async getBrokerCredentials(userId: number, broker: string): Promise<BrokerCredentials> {
    const connection = await this.prisma.brokerConnection.findFirst({
      where: { userId, broker: broker.toUpperCase() as any, status: 'CONNECTED' },
    });

    if (!connection) {
      throw new NotFoundException('No active connection found for this broker');
    }

    if (connection.expiresAt && new Date() > connection.expiresAt) {
      throw new BadRequestException('Broker session has expired. Please reconnect.');
    }

    return {
      accessToken: connection.accessToken || undefined,
      refreshToken: connection.refreshToken || undefined,
      publicToken: connection.publicToken || undefined,
      apiKey: connection.apiKey || undefined,
      expiresAt: connection.expiresAt || undefined,
    };
  }

  async getPositions(userId: number, broker: string) {
    const provider = this.getProvider(broker);
    const credentials = await this.getBrokerCredentials(userId, broker);

    if (!provider.getPositions) {
      throw new BadRequestException('Get positions not supported for this broker');
    }

    return provider.getPositions(credentials);
  }

  async getOrders(userId: number, broker: string) {
    const provider = this.getProvider(broker);
    const credentials = await this.getBrokerCredentials(userId, broker);

    if (!provider.getOrders) {
      throw new BadRequestException('Get orders not supported for this broker');
    }

    return provider.getOrders(credentials);
  }

  async placeOrder(userId: number, broker: string, order: any) {
    const provider = this.getProvider(broker);
    const credentials = await this.getBrokerCredentials(userId, broker);

    if (!provider.placeOrder) {
      throw new BadRequestException('Place order not supported for this broker');
    }

    return provider.placeOrder(credentials, order);
  }

  async getAccountDetails(userId: number, broker: string) {
    const connection = await this.prisma.brokerConnection.findFirst({
      where: { userId, broker: broker.toUpperCase() as any, status: 'CONNECTED' },
    });

    if (!connection) {
      throw new NotFoundException('No active connection found for this broker');
    }

    if (connection.expiresAt && new Date() > connection.expiresAt) {
      throw new BadRequestException('Broker token has expired. Please reconnect.');
    }

    const provider = this.getProvider(broker);
    const credentials = await this.getBrokerCredentials(userId, broker);

    if (provider.getProfile) {
      try {
        return await provider.getProfile(credentials);
      } catch (error) {
        throw new BadRequestException(`Failed to fetch account details: ${error.message}`);
      }
    }

    return {
      broker: connection.broker,
      status: connection.status,
      connectedAt: connection.connectedAt,
      expiresAt: connection.expiresAt,
    };
  }

  async refreshToken(userId: number, broker: string) {
    const connection = await this.prisma.brokerConnection.findFirst({
      where: { userId, broker: broker.toUpperCase() as any },
    });

    if (!connection) {
      throw new NotFoundException('No broker connection found');
    }

    const provider = this.getProvider(broker);
    
    if (!provider.refreshToken) {
      throw new BadRequestException('Token refresh not supported for this broker');
    }

    const credentials = {
      accessToken: connection.accessToken || undefined,
      refreshToken: connection.refreshToken || undefined,
      apiKey: connection.apiKey || undefined,
    };

    try {
      const newCredentials = await provider.refreshToken(credentials);

      await this.prisma.brokerConnection.update({
        where: { id: connection.id },
        data: {
          accessToken: newCredentials.accessToken,
          refreshToken: newCredentials.refreshToken,
          expiresAt: newCredentials.expiresAt,
          status: 'CONNECTED',
        },
      });

      return {
        success: true,
        message: 'Token refreshed successfully',
      };
    } catch (error) {
      throw new BadRequestException(`Failed to refresh token: ${error.message}`);
    }
  }

  getSupportedBrokers() {
    return [
      { id: 'KITE', name: 'Kite (Zerodha)', status: 'active' },
      { id: 'DHAN', name: 'Dhan', status: 'active' },
      { id: 'UPSTOX', name: 'Upstox', status: 'active' },
      { id: 'ANGEL_ONE', name: 'Angel One', status: 'coming_soon' },
      { id: 'FYERS', name: 'Fyers', status: 'coming_soon' },
      { id: 'ALICE_BLUE', name: 'Alice Blue', status: 'coming_soon' },
    ];
  }
}
