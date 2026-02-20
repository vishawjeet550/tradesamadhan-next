import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AlgoxService } from './algox.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ChatMessageDto, CreateConversationDto, UpdateConversationDto } from './dto';

@ApiTags('AlgoX AI')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('algox')
export class AlgoxController {
  constructor(private readonly algoxService: AlgoxService) {}

  @Get('suggestions')
  @ApiOperation({ summary: 'Get suggested questions' })
  async getSuggestions() {
    return {
      questions: [
        'What is a good intraday strategy for Nifty?',
        'How do I set up a moving average crossover strategy?',
        'Explain RSI and how to use it for trading',
        'What are the best indicators for swing trading?',
        'How can I backtest my strategy?',
        'What is the difference between SL and SL-M orders?',
        'How do options Greeks affect option pricing?',
        'Explain the concept of implied volatility',
      ],
    };
  }

  @Post('chat')
  @ApiOperation({ summary: 'Send a chat message to AlgoX' })
  @ApiResponse({ status: 201, description: 'Chat response received' })
  async chat(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: ChatMessageDto,
  ) {
    const result = await this.algoxService.chat(user.userId, dto);
    return { success: true, ...result };
  }

  @Get('conversations')
  @ApiOperation({ summary: 'Get all conversations' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getConversations(
    @CurrentUser() user: CurrentUserData,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const result = await this.algoxService.getConversations(user.userId, { page, limit });
    return { conversations: result.data || result, ...result };
  }

  @Post('conversations')
  @ApiOperation({ summary: 'Create a new conversation' })
  async createConversation(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateConversationDto,
  ) {
    return this.algoxService.createConversation(user.userId, dto);
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Get conversation by ID' })
  async getConversationById(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.algoxService.getConversationById(user.userId, id);
  }

  @Put('conversations/:id')
  @ApiOperation({ summary: 'Update conversation title' })
  async updateConversation(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConversationDto,
  ) {
    return this.algoxService.updateConversation(user.userId, id, dto);
  }

  @Delete('conversations/:id')
  @ApiOperation({ summary: 'Delete conversation' })
  async deleteConversation(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.algoxService.deleteConversation(user.userId, id);
  }

  @Post('strategy-idea')
  @ApiOperation({ summary: 'Generate strategy idea from description' })
  async generateStrategyIdea(
    @CurrentUser() user: CurrentUserData,
    @Body('description') description: string,
  ) {
    return this.algoxService.generateStrategyIdea(user.userId, description);
  }

  @Post('analyze-strategy/:strategyId')
  @ApiOperation({ summary: 'Analyze an existing strategy' })
  async analyzeStrategy(
    @CurrentUser() user: CurrentUserData,
    @Param('strategyId', ParseIntPipe) strategyId: number,
  ) {
    return this.algoxService.analyzeStrategy(user.userId, strategyId);
  }
}
