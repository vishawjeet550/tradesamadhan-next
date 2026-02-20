import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { BrokerService } from './broker.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { BrokerCallbackDto } from './dto';
import { ConfigService } from '@nestjs/config';

@ApiTags('Brokers')
@Controller('brokers')
export class BrokerController {
  constructor(
    private readonly brokerService: BrokerService,
    private readonly configService: ConfigService,
  ) {}

  @Get('supported')
  @ApiOperation({ summary: 'Get list of supported brokers' })
  getSupportedBrokers() {
    return this.brokerService.getSupportedBrokers();
  }

  @UseGuards(JwtAuthGuard)
  @Get('connected')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user connected brokers' })
  async getConnectedBrokers(@CurrentUser() user: CurrentUserData) {
    const brokers = await this.brokerService.getConnectedBrokers(user.userId);
    return { success: true, data: brokers };
  }

  // POST endpoint for connect (frontend uses POST)
  @UseGuards(JwtAuthGuard)
  @Post('connect/:broker')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get broker login URL' })
  async connectBrokerPost(
    @CurrentUser() user: CurrentUserData,
    @Param('broker') broker: string,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    const loginUrl = this.brokerService.getLoginUrl(normalizedBroker, user.userId);
    return { success: true, login_url: loginUrl, loginUrl };
  }

  // GET endpoint for connect (fallback)
  @UseGuards(JwtAuthGuard)
  @Get('connect/:broker')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get broker login URL' })
  async getLoginUrl(
    @CurrentUser() user: CurrentUserData,
    @Param('broker') broker: string,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    const loginUrl = this.brokerService.getLoginUrl(normalizedBroker, user.userId);
    return { success: true, login_url: loginUrl, loginUrl };
  }

  // POST endpoint for callback (frontend uses POST)
  @UseGuards(JwtAuthGuard)
  @Post('callback/:broker')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle broker OAuth callback via POST' })
  async handleCallbackPost(
    @CurrentUser() user: CurrentUserData,
    @Param('broker') broker: string,
    @Body() body: BrokerCallbackDto,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    
    try {
      const result = await this.brokerService.handleCallback(normalizedBroker, user.userId, body as any);
      return { success: true, data: result, message: `${broker} connected successfully` };
    } catch (error) {
      throw error;
    }
  }

  // GET endpoint for callback (OAuth redirect)
  @Public()
  @Get('callback/:broker')
  @ApiOperation({ summary: 'Handle broker OAuth callback via redirect' })
  async handleCallback(
    @Param('broker') broker: string,
    @Query() query: BrokerCallbackDto,
    @Res() res: Response,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    let userId: number | null = null;

    if (query.state) {
      try {
        const stateData = JSON.parse(Buffer.from(query.state, 'base64').toString());
        userId = stateData.userId;
      } catch (e) {
        // State parsing failed
      }
    }

    if (!userId) {
      const frontendUrl = this.configService.get<string>('ALLOWED_ORIGINS')?.split(',')[0] || 'http://localhost:3000';
      return res.redirect(`${frontendUrl}/broker/callback/${normalizedBroker}?error=invalid_state`);
    }

    try {
      await this.brokerService.handleCallback(normalizedBroker, userId, query as any);
      
      const frontendUrl = this.configService.get<string>('ALLOWED_ORIGINS')?.split(',')[0] || 'http://localhost:3000';
      return res.redirect(`${frontendUrl}/broker/callback/${normalizedBroker}?success=true`);
    } catch (error) {
      const frontendUrl = this.configService.get<string>('ALLOWED_ORIGINS')?.split(',')[0] || 'http://localhost:3000';
      return res.redirect(`${frontendUrl}/broker/callback/${normalizedBroker}?error=${encodeURIComponent(error.message)}`);
    }
  }

  // Account details endpoint
  @UseGuards(JwtAuthGuard)
  @Get('account/:broker')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get broker account details' })
  async getAccountDetails(
    @CurrentUser() user: CurrentUserData,
    @Param('broker') broker: string,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    
    try {
      const account = await this.brokerService.getAccountDetails(user.userId, normalizedBroker);
      return { success: true, data: account };
    } catch (error) {
      return {
        success: false,
        error: true,
        tokenExpired: error.message?.includes('token') || error.message?.includes('expired'),
        message: error.message,
        data: null,
      };
    }
  }

  // Refresh broker token
  @UseGuards(JwtAuthGuard)
  @Post('refresh/:broker')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Refresh broker token' })
  async refreshBrokerToken(
    @CurrentUser() user: CurrentUserData,
    @Param('broker') broker: string,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    
    try {
      const result = await this.brokerService.refreshToken(user.userId, normalizedBroker);
      return { success: true, data: result, message: 'Token refreshed successfully' };
    } catch (error) {
      throw error;
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete('disconnect/:broker')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disconnect from a broker' })
  async disconnectBroker(
    @CurrentUser() user: CurrentUserData,
    @Param('broker') broker: string,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    const result = await this.brokerService.disconnectBroker(user.userId, normalizedBroker);
    return { success: true, data: result, message: result.message };
  }

  @UseGuards(JwtAuthGuard)
  @Get(':broker/positions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get positions from broker' })
  async getPositions(
    @CurrentUser() user: CurrentUserData,
    @Param('broker') broker: string,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    const positions = await this.brokerService.getPositions(user.userId, normalizedBroker);
    return { success: true, data: positions };
  }

  @UseGuards(JwtAuthGuard)
  @Get(':broker/orders')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get orders from broker' })
  async getOrders(
    @CurrentUser() user: CurrentUserData,
    @Param('broker') broker: string,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    const orders = await this.brokerService.getOrders(user.userId, normalizedBroker);
    return { success: true, data: orders };
  }

  @UseGuards(JwtAuthGuard)
  @Post(':broker/orders')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Place order with broker' })
  async placeOrder(
    @CurrentUser() user: CurrentUserData,
    @Param('broker') broker: string,
    @Body() order: any,
  ) {
    const normalizedBroker = broker.toUpperCase() === 'KITE' ? 'kite' : broker.toLowerCase();
    const result = await this.brokerService.placeOrder(user.userId, normalizedBroker, order);
    return { success: true, data: result };
  }
}
