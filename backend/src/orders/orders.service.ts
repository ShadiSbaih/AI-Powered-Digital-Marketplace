import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OrdersRepository } from './orders.repository.js';
import { PaymentsService } from '../payments/payments.service.js';
import { StorageService } from '../storage/storage.service.js';
import type { AuthUser } from '../common/auth-user.js';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly repository: OrdersRepository,
    private readonly payments: PaymentsService,
    private readonly storage: StorageService,
  ) {}

  configuration() {
    return this.payments.configuration();
  }

  async checkout(user: string, ids: string[]) {
    const order = await this.repository.create(user, ids);
    return {
      orderId: order.id,
      totalCents: order.total_cents,
      subtotalCents: order.subtotal_cents,
      discountCents: order.discount_cents,
      status: order.status as string,
    };
  }

  private async own(id: string, user: string) {
    const order = await this.repository.own(id, user);
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  /** Step 1: Get WhatsApp link for the buyer */
  async whatsappLink(id: string, user: string) {
    const order = await this.own(id, user);
    if (order.status === 'paid') return { status: 'paid' as const, orderId: id };
    if (order.total_cents === 0) {
      await this.repository.markPaid(id, { provider: 'free', reference: `free_${id}` });
      return { status: 'paid' as const, orderId: id };
    }
    const url = this.payments.generateWhatsAppLink(order.receipt_number, order.total_cents);
    return { whatsappUrl: url };
  }

  /** Step 2: Buyer uploads proof and confirms payment */
  async submitProof(id: string, user: string, proofKey: string) {
    const order = await this.own(id, user);
    if (order.status !== 'pending_buyer')
      throw new BadRequestException('Order is not waiting for your payment proof.');
    await this.repository.setBuyerConfirmed(id, proofKey);
    return { ok: true };
  }

  /** Step 3: Seller confirms they received payment */
  async sellerConfirm(orderId: string, sellerId: string) {
    const result = await this.repository.setSellerConfirmed(orderId, sellerId);
    if (!result) throw new NotFoundException('Order not found or not awaiting your confirmation.');
    return { ok: true };
  }

  /** Cron: auto-fail orders pending_seller for more than 24h */
  @Cron(CronExpression.EVERY_HOUR)
  async checkExpiredOrders() {
    try {
      const count = await this.repository.expireStuckOrders();
      if (count > 0) this.logger.log(`Auto-failed ${count} expired pending_seller orders`);
    } catch (err) {
      this.logger.error('checkExpiredOrders failed', err);
    }
  }

  async claim(user: string, id: string) {
    try {
      const order = await this.repository.create(user, [id], true);
      return { status: 'paid' as const, orderId: order.id };
    } catch (error) {
      if (error instanceof ConflictException) {
        const detail = error.getResponse();
        if (typeof detail === 'object' && 'ownedIds' in detail)
          return { status: 'owned' as const };
      }
      throw error;
    }
  }

  history(user: string) {
    return this.repository.history(user);
  }

  receipt(id: string, user: string) {
    return this.repository.receipt(id, user);
  }

  library(user: string) {
    return this.repository.library(user);
  }

  async download(id: string, user: string) {
    const product = await this.repository.download(id, user);
    if (!product) throw new NotFoundException('Product not found.');
    if (!product.owned && product.seller_id !== user)
      throw new ForbiddenException('Buy this product to download it.');
    if (!product.file_key)
      throw new NotFoundException("The seller hasn't uploaded a file for this product yet.");
    const url = await this.storage.signedDownloadUrl(product.file_key, product.file_name ?? 'download', 300);
    await this.repository.recordDownload(id, user);
    return { url };
  }

  /** Seller: get orders pending their confirmation */
  pendingConfirmation(sellerId: string) {
    return this.repository.pendingConfirmation(sellerId);
  }
}
