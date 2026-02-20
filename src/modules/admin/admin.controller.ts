import {
  Controller,
  Get,
  Delete,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  @ApiOperation({ summary: 'Get all users' })
  async getUsers(
    @CurrentUser() user: CurrentUserData,
    @Query('skip') skip?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
  ) {
    await this.adminService.checkAdminAccess(user.userId);
    const result = await this.adminService.getUsers(
      skip ? parseInt(String(skip)) : 0,
      limit ? parseInt(String(limit)) : 50,
      search,
    );
    return { success: true, ...result };
  }

  @Delete('users/:id')
  @ApiOperation({ summary: 'Delete a user' })
  async deleteUser(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseIntPipe) userId: number,
  ) {
    await this.adminService.checkAdminAccess(user.userId);
    const result = await this.adminService.deleteUser(userId);
    return { success: true, message: result.message };
  }

  @Get('subscriptions/stats')
  @ApiOperation({ summary: 'Get subscription statistics' })
  async getSubscriptionStats(@CurrentUser() user: CurrentUserData) {
    await this.adminService.checkAdminAccess(user.userId);
    const stats = await this.adminService.getSubscriptionStats();
    return { success: true, data: stats };
  }

  @Get('subscriptions/list')
  @ApiOperation({ summary: 'Get all subscriptions' })
  async getSubscriptionsList(
    @CurrentUser() user: CurrentUserData,
    @Query('skip') skip?: number,
    @Query('limit') limit?: number,
  ) {
    await this.adminService.checkAdminAccess(user.userId);
    const result = await this.adminService.getSubscriptionsList(
      skip ? parseInt(String(skip)) : 0,
      limit ? parseInt(String(limit)) : 50,
    );
    return { success: true, ...result };
  }

  @Get('health')
  @ApiOperation({ summary: 'Get system health' })
  async getSystemHealth(@CurrentUser() user: CurrentUserData) {
    await this.adminService.checkAdminAccess(user.userId);
    const health = await this.adminService.getSystemHealth();
    return { success: true, ...health };
  }
}
