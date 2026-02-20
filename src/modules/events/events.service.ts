import { Injectable, Logger } from '@nestjs/common';

export interface TradingEvent {
  id: number;
  title: string;
  description: string;
  eventDate: Date;
  eventType: string;
  symbol?: string;
  impact?: string;
  isPublished: boolean;
  createdAt: Date;
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  async getPublishedEvents(limit: number = 10, includePast: boolean = false): Promise<TradingEvent[]> {
    const now = new Date();
    
    const events: TradingEvent[] = [
      {
        id: 1,
        title: 'RBI Monetary Policy',
        description: 'Reserve Bank of India monetary policy announcement',
        eventDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        eventType: 'economic',
        impact: 'high',
        isPublished: true,
        createdAt: new Date(),
      },
      {
        id: 2,
        title: 'Nifty 50 Expiry',
        description: 'Monthly expiry for Nifty 50 options',
        eventDate: this.getNextThursday(),
        eventType: 'expiry',
        symbol: 'NIFTY',
        impact: 'high',
        isPublished: true,
        createdAt: new Date(),
      },
      {
        id: 3,
        title: 'Bank Nifty Weekly Expiry',
        description: 'Weekly expiry for Bank Nifty options',
        eventDate: this.getNextWednesday(),
        eventType: 'expiry',
        symbol: 'BANKNIFTY',
        impact: 'medium',
        isPublished: true,
        createdAt: new Date(),
      },
      {
        id: 4,
        title: 'US Fed Interest Rate Decision',
        description: 'Federal Reserve interest rate announcement',
        eventDate: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000),
        eventType: 'economic',
        impact: 'high',
        isPublished: true,
        createdAt: new Date(),
      },
      {
        id: 5,
        title: 'India GDP Data',
        description: 'Quarterly GDP growth data release',
        eventDate: new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000),
        eventType: 'economic',
        impact: 'medium',
        isPublished: true,
        createdAt: new Date(),
      },
    ];

    let filteredEvents = events.filter((e) => e.isPublished);

    if (!includePast) {
      filteredEvents = filteredEvents.filter((e) => e.eventDate >= now);
    }

    filteredEvents.sort((a, b) => a.eventDate.getTime() - b.eventDate.getTime());

    return filteredEvents.slice(0, limit);
  }

  private getNextThursday(): Date {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysUntilThursday = (4 - dayOfWeek + 7) % 7 || 7;
    const nextThursday = new Date(now);
    nextThursday.setDate(now.getDate() + daysUntilThursday);
    nextThursday.setHours(15, 30, 0, 0);
    return nextThursday;
  }

  private getNextWednesday(): Date {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysUntilWednesday = (3 - dayOfWeek + 7) % 7 || 7;
    const nextWednesday = new Date(now);
    nextWednesday.setDate(now.getDate() + daysUntilWednesday);
    nextWednesday.setHours(15, 30, 0, 0);
    return nextWednesday;
  }
}
