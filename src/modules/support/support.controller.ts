import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SupportService } from './support.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { CreateTicketDto, ContactFormDto } from './dto';

@ApiTags('Support')
@Controller('support')
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  // Public endpoints
  @Public()
  @Post('contact')
  @ApiOperation({ summary: 'Submit contact form' })
  @ApiResponse({ status: 201, description: 'Contact form submitted successfully' })
  async submitContactForm(@Body() dto: ContactFormDto) {
    return this.supportService.submitContactForm(dto);
  }

  // Authenticated endpoints
  @UseGuards(JwtAuthGuard)
  @Post('tickets')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a support ticket' })
  @ApiResponse({ status: 201, description: 'Ticket created successfully' })
  async createTicket(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateTicketDto,
  ) {
    return this.supportService.createTicket(user.userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('tickets')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user support tickets' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  async getTickets(
    @CurrentUser() user: CurrentUserData,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
  ) {
    return this.supportService.getTickets(user.userId, { page, limit, status });
  }

  @UseGuards(JwtAuthGuard)
  @Get('tickets/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get ticket by ID' })
  async getTicketById(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.supportService.getTicketById(user.userId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('tickets/number/:ticketNumber')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get ticket by ticket number' })
  async getTicketByNumber(
    @CurrentUser() user: CurrentUserData,
    @Param('ticketNumber') ticketNumber: string,
  ) {
    return this.supportService.getTicketByNumber(user.userId, ticketNumber);
  }

  @UseGuards(JwtAuthGuard)
  @Put('tickets/:id/close')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Close a ticket' })
  async closeTicket(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.supportService.closeTicket(user.userId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Put('tickets/:id/reopen')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reopen a closed ticket' })
  async reopenTicket(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.supportService.reopenTicket(user.userId, id);
  }

  // Admin endpoints (would need admin guard in production)
  @UseGuards(JwtAuthGuard)
  @Get('admin/tickets')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all tickets (admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'priority', required: false, type: String })
  async getAllTickets(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
    @Query('priority') priority?: string,
  ) {
    return this.supportService.getAllTickets({ page, limit, status, priority });
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/tickets/stats')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get ticket statistics (admin)' })
  async getTicketStats() {
    return this.supportService.getTicketStats();
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/tickets/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update ticket status (admin)' })
  async updateTicketStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body('status') status: string,
    @Body('adminResponse') adminResponse?: string,
  ) {
    return this.supportService.updateTicketStatus(id, status, adminResponse);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/contact-submissions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get contact form submissions (admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getContactSubmissions(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.supportService.getContactSubmissions({ page, limit });
  }
}
