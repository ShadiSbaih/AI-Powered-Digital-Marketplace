import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { AdminGuard } from './admin.guard.js';
import { AdminService } from './admin.service.js';
import { BanUserDto, ResolveReportDto } from './admin.dto.js';

@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly service: AdminService) {}

  @Get('reports')
  reports() {
    return this.service.reports();
  }

  @Get('banned')
  banned() {
    return this.service.bannedUsers();
  }

  @Get('orders')
  orders() {
    return this.service.orders();
  }

  @Post('ban')
  @HttpCode(200)
  ban(@Body() dto: BanUserDto) {
    return this.service.ban(dto);
  }

  @Post('reports/resolve')
  @HttpCode(200)
  resolveReport(@Body() dto: ResolveReportDto) {
    return this.service.resolveReport(dto);
  }
}
