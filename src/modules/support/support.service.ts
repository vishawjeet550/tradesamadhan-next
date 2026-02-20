import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTicketDto, ContactFormDto, TicketPriority } from './dto';
import { paginate, PaginationParams } from '../../common/interfaces/pagination.interface';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class SupportService {
  private readonly logger = new Logger(SupportService.name);

  constructor(private prisma: PrismaService) {}

  private generateTicketNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = uuidv4().slice(0, 4).toUpperCase();
    return `TS-${timestamp}-${random}`;
  }

  async createTicket(userId: number, dto: CreateTicketDto) {
    const ticketNumber = this.generateTicketNumber();

    const ticket = await this.prisma.supportTicket.create({
      data: {
        userId,
        ticketNumber,
        subject: dto.subject,
        category: dto.category,
        message: dto.message,
        priority: (dto.priority || TicketPriority.MEDIUM) as any,
        status: 'OPEN',
      },
    });

    this.logger.log(`Created support ticket: ${ticketNumber}`);

    return ticket;
  }

  async getTickets(userId: number, params: PaginationParams & { status?: string }) {
    const { page = 1, limit = 10, status } = params;
    const skip = (page - 1) * limit;

    const where: any = { userId };
    if (status) {
      where.status = status;
    }

    const [tickets, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.supportTicket.count({ where }),
    ]);

    return paginate(tickets, total, page, limit);
  }

  async getTicketById(userId: number, ticketId: number) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, userId },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    return ticket;
  }

  async getTicketByNumber(userId: number, ticketNumber: string) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { ticketNumber, userId },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    return ticket;
  }

  async closeTicket(userId: number, ticketId: number) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, userId },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { status: 'CLOSED', resolvedAt: new Date() },
    });

    return updated;
  }

  async reopenTicket(userId: number, ticketId: number) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, userId },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { status: 'OPEN', resolvedAt: null },
    });

    return updated;
  }

  async submitContactForm(dto: ContactFormDto, userId?: number) {
    const submission = await this.prisma.contactSubmission.create({
      data: {
        userId,
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        subject: dto.subject,
        message: dto.message,
      },
    });

    this.logger.log(`Contact form submitted: ${dto.email} - ${dto.subject}`);

    return {
      success: true,
      message: 'Thank you for contacting us. We will get back to you soon.',
      submissionId: submission.id,
    };
  }

  async getContactSubmissions(params: PaginationParams) {
    const { page = 1, limit = 20 } = params;
    const skip = (page - 1) * limit;

    const [submissions, total] = await Promise.all([
      this.prisma.contactSubmission.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.contactSubmission.count(),
    ]);

    return paginate(submissions, total, page, limit);
  }

  // Admin methods
  async updateTicketStatus(ticketId: number, status: string, adminResponse?: string) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        status: status as any,
        ...(adminResponse && { adminResponse }),
        ...(status === 'RESOLVED' && { resolvedAt: new Date() }),
      },
    });

    return updated;
  }

  async getAllTickets(params: PaginationParams & { status?: string; priority?: string }) {
    const { page = 1, limit = 20, status, priority } = params;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;

    const [tickets, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { id: true, email: true, firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.supportTicket.count({ where }),
    ]);

    return paginate(tickets, total, page, limit);
  }

  async getTicketStats() {
    const [open, inProgress, resolved, closed] = await Promise.all([
      this.prisma.supportTicket.count({ where: { status: 'OPEN' } }),
      this.prisma.supportTicket.count({ where: { status: 'IN_PROGRESS' } }),
      this.prisma.supportTicket.count({ where: { status: 'RESOLVED' } }),
      this.prisma.supportTicket.count({ where: { status: 'CLOSED' } }),
    ]);

    return {
      open,
      inProgress,
      resolved,
      closed,
      total: open + inProgress + resolved + closed,
    };
  }
}
