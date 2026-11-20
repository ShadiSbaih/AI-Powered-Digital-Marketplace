import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from '../auth/auth.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { OrdersRepository } from './orders.repository.js';
import { SellerGuard } from '../auth/seller.guard.js';

@Module({
  imports: [ScheduleModule.forRoot(), AuthModule, StorageModule, PaymentsModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrdersRepository, SellerGuard],
})
export class OrdersModule {}
