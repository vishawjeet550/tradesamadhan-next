import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface PaperTradingSession {
  id: string;
  strategyId: number;
  userId: number;
  status: 'running' | 'stopped' | 'paused';
  startedAt: Date;
  stoppedAt?: Date;
  pnl: number;
  trades: number;
}

@Injectable()
export class PaperTradingService {
  private readonly logger = new Logger(PaperTradingService.name);
  private sessions: Map<string, PaperTradingSession> = new Map();

  constructor(private prisma: PrismaService) {}

  async getSessions(userId: number) {
    const userSessions: PaperTradingSession[] = [];
    
    this.sessions.forEach((session) => {
      if (session.userId === userId) {
        userSessions.push(session);
      }
    });

    return userSessions;
  }

  async startSession(userId: number, strategyId: number) {
    const strategy = await this.prisma.strategy.findFirst({
      where: { id: strategyId, userId },
    });

    if (!strategy) {
      throw new NotFoundException('Strategy not found');
    }

    const existingSession = Array.from(this.sessions.values()).find(
      (s) => s.strategyId === strategyId && s.userId === userId && s.status === 'running',
    );

    if (existingSession) {
      throw new BadRequestException('Paper trading session already running for this strategy');
    }

    const sessionId = `pt_${userId}_${strategyId}_${Date.now()}`;
    const session: PaperTradingSession = {
      id: sessionId,
      strategyId,
      userId,
      status: 'running',
      startedAt: new Date(),
      pnl: 0,
      trades: 0,
    };

    this.sessions.set(sessionId, session);

    this.logger.log(`Started paper trading session ${sessionId} for strategy ${strategyId}`);

    return {
      sessionId,
      strategyId,
      status: 'running',
      message: 'Paper trading session started',
    };
  }

  async stopSession(userId: number, strategyId: number) {
    const session = Array.from(this.sessions.values()).find(
      (s) => s.strategyId === strategyId && s.userId === userId && s.status === 'running',
    );

    if (!session) {
      throw new NotFoundException('No running session found for this strategy');
    }

    session.status = 'stopped';
    session.stoppedAt = new Date();

    this.logger.log(`Stopped paper trading session ${session.id}`);

    return {
      sessionId: session.id,
      strategyId,
      status: 'stopped',
      pnl: session.pnl,
      trades: session.trades,
      message: 'Paper trading session stopped',
    };
  }

  async getSessionById(userId: number, sessionId: string) {
    const session = this.sessions.get(sessionId);

    if (!session || session.userId !== userId) {
      throw new NotFoundException('Session not found');
    }

    return session;
  }

  async getSessionTrades(userId: number, sessionId: string) {
    const session = this.sessions.get(sessionId);

    if (!session || session.userId !== userId) {
      throw new NotFoundException('Session not found');
    }

    return [];
  }
}
