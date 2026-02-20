import { IsString, IsOptional, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChatMessageDto {
  @ApiProperty({ example: 'How do I create a RSI strategy?' })
  @IsString()
  message: string;

  @ApiPropertyOptional({ description: 'Conversation ID for continuing a conversation' })
  @IsOptional()
  @IsNumber()
  conversationId?: number;

  @ApiPropertyOptional({ description: 'Conversation ID (snake_case alias)' })
  @IsOptional()
  @IsNumber()
  conversation_id?: number;
}

export class ChatResponseDto {
  @ApiProperty()
  conversationId: number;

  @ApiProperty()
  message: string;

  @ApiProperty()
  tokensUsed: number;
}

export class CreateConversationDto {
  @ApiPropertyOptional({ example: 'RSI Strategy Discussion' })
  @IsOptional()
  @IsString()
  title?: string;
}

export class UpdateConversationDto {
  @ApiProperty({ example: 'Updated Title' })
  @IsString()
  title: string;
}
