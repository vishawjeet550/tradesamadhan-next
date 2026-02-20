import {
  Controller,
  Get,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { EventsService } from './events.service';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Public()
  @Get('published')
  @ApiOperation({ summary: 'Get published trading events' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'include_past', required: false, type: Boolean })
  async getPublishedEvents(
    @Query('limit') limit?: number,
    @Query('include_past') includePast?: string,
  ) {
    const events = await this.eventsService.getPublishedEvents(
      limit || 10,
      includePast === 'true',
    );
    return { success: true, data: events };
  }
}
