import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GeminiService, ChatMessage } from './gemini.service';
import { ChatMessageDto, CreateConversationDto, UpdateConversationDto } from './dto';
import { paginate, PaginationParams } from '../../common/interfaces/pagination.interface';

@Injectable()
export class AlgoxService {
  private readonly logger = new Logger(AlgoxService.name);

  constructor(
    private prisma: PrismaService,
    private geminiService: GeminiService,
  ) {}

  async chat(userId: number, dto: ChatMessageDto) {
    let conversationId = dto.conversationId || dto.conversation_id;
    let history: ChatMessage[] = [];

    if (conversationId) {
      const conversation = await this.prisma.algoxConversation.findFirst({
        where: { id: conversationId, userId, isDeleted: false },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            take: 20,
          },
        },
      });

      if (!conversation) {
        throw new NotFoundException('Conversation not found');
      }

      history = conversation.messages.map((msg) => ({
        role: msg.role as 'user' | 'model',
        content: msg.content,
      }));
    } else {
      const conversation = await this.prisma.algoxConversation.create({
        data: {
          userId,
          title: dto.message.slice(0, 50) + (dto.message.length > 50 ? '...' : ''),
        },
      });
      conversationId = conversation.id;
    }

    // Create user message and get it back
    const userMessage = await this.prisma.algoxMessage.create({
      data: {
        conversationId: conversationId!,
        role: 'user',
        content: dto.message,
      },
    });

    const { response, tokensUsed } = await this.geminiService.chat(dto.message, history);

    // Create AI response message and get it back
    const aiMessage = await this.prisma.algoxMessage.create({
      data: {
        conversationId: conversationId!,
        role: 'model',
        content: response,
        tokensUsed,
        model: 'gemini-1.5-flash',
      },
    });

    // Return format expected by frontend
    return {
      conversation_id: conversationId,
      conversationId,
      message: {
        id: userMessage.id,
        role: userMessage.role,
        content: userMessage.content,
        created_at: userMessage.createdAt.toISOString(),
        createdAt: userMessage.createdAt.toISOString(),
      },
      response: {
        id: aiMessage.id,
        role: aiMessage.role,
        content: aiMessage.content,
        created_at: aiMessage.createdAt.toISOString(),
        createdAt: aiMessage.createdAt.toISOString(),
        tokensUsed: aiMessage.tokensUsed,
      },
      tokensUsed,
    };
  }

  async getConversations(userId: number, params: PaginationParams) {
    const page = params.page || 1;
    const limit = params.limit || 20;
    const skip = (page - 1) * limit;

    const [conversations, total] = await Promise.all([
      this.prisma.algoxConversation.findMany({
        where: { userId, isDeleted: false },
        skip: skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          _count: {
            select: { messages: true },
          },
        },
      }),
      this.prisma.algoxConversation.count({
        where: { userId, isDeleted: false },
      }),
    ]);

    return paginate(conversations, total, page, limit);
  }

  async getConversationById(userId: number, conversationId: number) {
    const conversation = await this.prisma.algoxConversation.findFirst({
      where: { id: conversationId, userId, isDeleted: false },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    // Transform messages to include snake_case created_at
    const messages = conversation.messages.map((msg) => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      created_at: msg.createdAt.toISOString(),
      createdAt: msg.createdAt.toISOString(),
      tokensUsed: msg.tokensUsed,
    }));

    return {
      id: conversation.id,
      title: conversation.title,
      messages,
      created_at: conversation.createdAt.toISOString(),
      createdAt: conversation.createdAt.toISOString(),
    };
  }

  async createConversation(userId: number, dto: CreateConversationDto) {
    const conversation = await this.prisma.algoxConversation.create({
      data: {
        userId,
        title: dto.title || 'New Conversation',
      },
    });

    return conversation;
  }

  async updateConversation(userId: number, conversationId: number, dto: UpdateConversationDto) {
    const existing = await this.prisma.algoxConversation.findFirst({
      where: { id: conversationId, userId, isDeleted: false },
    });

    if (!existing) {
      throw new NotFoundException('Conversation not found');
    }

    const conversation = await this.prisma.algoxConversation.update({
      where: { id: conversationId },
      data: { title: dto.title },
    });

    return conversation;
  }

  async deleteConversation(userId: number, conversationId: number) {
    const existing = await this.prisma.algoxConversation.findFirst({
      where: { id: conversationId, userId, isDeleted: false },
    });

    if (!existing) {
      throw new NotFoundException('Conversation not found');
    }

    await this.prisma.algoxConversation.update({
      where: { id: conversationId },
      data: { isDeleted: true },
    });

    return { success: true, message: 'Conversation deleted' };
  }

  async generateStrategyIdea(userId: number, description: string) {
    const response = await this.geminiService.generateStrategyIdea(description);
    return { strategy: response };
  }

  async analyzeStrategy(userId: number, strategyId: number) {
    const strategy = await this.prisma.strategy.findFirst({
      where: { id: strategyId, userId },
    });

    if (!strategy) {
      throw new NotFoundException('Strategy not found');
    }

    const response = await this.geminiService.analyzeStrategy(strategy.tradeConfig);
    return { analysis: response };
  }
}
