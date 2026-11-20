import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { randomBytes, randomUUID } from "node:crypto";
import { DataSource, In, LessThan, MoreThan, type EntityManager } from "typeorm";
import {
  Order,
  OrderItem,
  Product,
  Profile,
  Review,
  DownloadEvent,
  DisputeReport,
} from "../database/entities.js";
import { effectivePrice } from "../catalog/pricing.js";
import type {
  LibraryItemDto,
  OrderHistoryDto,
  OrderReceiptDto,
} from "./orders.dto.js";
import { iso, mediaUrl } from "../catalog/catalog.mapper.js";

export interface Fulfillment {
  provider: string;
  reference: string;
  last4?: string | null;
}

@Injectable()
export class OrdersRepository {
  constructor(private readonly source: DataSource) {}

  private async owned(
    manager: EntityManager,
    user: string,
    ids: string[],
  ): Promise<string[]> {
    const items = await manager.getRepository(OrderItem).find({
      where: { product_id: In(ids), order: { buyer_id: user, status: "paid" } },
    });
    return [...new Set(items.map((item) => item.product_id))];
  }

  async create(
    user: string,
    productIds: string[],
    freeOnly = false,
  ): Promise<Order> {
    return this.source.transaction(async (manager) => {
      await manager.getRepository(Profile).findOneOrFail({
        where: { id: user },
        lock: { mode: "pessimistic_write" },
      });
      const ids = [...new Set(productIds)].sort();
      const products = await manager
        .getRepository(Product)
        .findBy({ id: In(ids) });
      if (
        products.length !== ids.length ||
        products.some((product) => product.status !== "published")
      )
        throw new ConflictException(
          "Some items are no longer available. Refresh your cart.",
        );
      if (products.some((product) => product.seller_id === user))
        throw new BadRequestException("You can't buy your own product.");
      const owned = await this.owned(manager, user, ids);
      if (owned.length)
        throw new ConflictException({
          message:
            "You already own some of these items - they are in your library.",
          ownedIds: owned,
        });
      const lines = products.map((product) => ({
        ...product,
        ...effectivePrice(product),
      }));
      const subtotal = lines.reduce((sum, line) => sum + line.listCents, 0);
      const total = lines.reduce((sum, line) => sum + line.finalCents, 0);
      if (freeOnly && total !== 0)
        throw new BadRequestException("This product is not free.");
      const orders = manager.getRepository(Order);
      const pending = await orders.find({
        where: {
          buyer_id: user,
          status: In(["pending_buyer", "pending_seller"] as any),
          created_at: MoreThan(new Date(Date.now() - 30 * 60 * 1000)),
          total_cents: total,
          subtotal_cents: subtotal,
        },
        order: { created_at: "DESC" },
      });
      for (const order of pending) {
        const items = await manager
          .getRepository(OrderItem)
          .findBy({ order_id: order.id });
        const pendingIds = items.map((item) => item.product_id).sort();
        if (
          pendingIds.length === ids.length &&
          pendingIds.every((id, index) => id === ids[index])
        )
          return order;
      }
      const id = randomUUID();
      await orders.insert({
        id,
        receipt_number: `FCT-${new Date().getFullYear()}-${randomBytes(8).toString("hex").toUpperCase()}`,
        buyer_id: user,
        status: total ? ("pending_buyer" as any) : "paid",
        subtotal_cents: subtotal,
        discount_cents: subtotal - total,
        total_cents: total,
        payment_provider: total ? "whatsapp" : "free",
      });
      await manager.getRepository(OrderItem).insert(
        lines.map((line) => ({
          id: randomUUID(),
          order_id: id,
          product_id: line.id,
          seller_id: line.seller_id,
          title: line.title,
          unit_price_cents: line.finalCents,
          list_price_cents: line.listCents,
        })),
      );
      if (total === 0)
        await this.markPaidIn(manager, id, {
          provider: "free",
          reference: `free_${id}`,
        });
      return orders.findOneByOrFail({ id });
    });
  }

  own(id: string, user: string) {
    return this.source.getRepository(Order).findOneBy({ id, buyer_id: user });
  }
  byId(id: string) {
    return this.source.getRepository(Order).findOneBy({ id });
  }
  items(id: string) {
    return this.source
      .getRepository(OrderItem)
      .find({ where: { order_id: id }, order: { title: "ASC" } });
  }

  async setBuyerConfirmed(id: string, proofKey: string) {
    await this.source.getRepository(Order).update(
      { id, status: "pending_buyer" as any },
      {
        status: "pending_seller" as any,
        payment_proof_key: proofKey,
        buyer_confirmed_at: new Date(),
      },
    );
  }

  async setSellerConfirmed(orderId: string, sellerId: string): Promise<boolean> {
    return this.source.transaction(async (manager) => {
      const item = await manager.getRepository(OrderItem).findOne({
        where: { order_id: orderId, seller_id: sellerId },
      });
      if (!item) return false;
      const order = await manager
        .getRepository(Order)
        .findOneBy({ id: orderId, status: "pending_seller" as any });
      if (!order) return false;
      await this.markPaidIn(manager, orderId, {
        provider: "whatsapp",
        reference: `wa_${orderId}`,
      });
      await manager
        .getRepository(Order)
        .update({ id: orderId }, { seller_confirmed_at: new Date() });
      return true;
    });
  }

  async expireStuckOrders(): Promise<number> {
    return this.source.transaction(async (manager) => {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const stuck = await manager.getRepository(Order).find({
        where: {
          status: "pending_seller" as any,
          buyer_confirmed_at: LessThan(cutoff),
        },
      });
      let count = 0;
      for (const order of stuck) {
        await manager
          .getRepository(Order)
          .update({ id: order.id }, { status: "failed" as any });
        const orderItems = await manager
          .getRepository(OrderItem)
          .findBy({ order_id: order.id });
        const sellerIds = [...new Set(orderItems.map((i) => i.seller_id))];
        for (const sId of sellerIds) {
          await manager.getRepository(DisputeReport).insert({
            order_id: order.id,
            type: "seller_timeout",
            reported_user_id: sId,
            reason: `Seller did not confirm payment within 24 hours for order ${order.receipt_number}`,
          });
        }
        count++;
      }
      return count;
    });
  }

  async pendingConfirmation(sellerId: string) {
    const items = await this.source.getRepository(OrderItem).find({
      where: { seller_id: sellerId, order: { status: "pending_seller" as any } },
      relations: { order: { buyer: true } },
      order: { order: { buyer_confirmed_at: "ASC" } },
    });
    return items.map((item) => ({
      orderId: item.order_id,
      receiptNumber: item.order.receipt_number,
      title: item.title,
      priceCents: item.unit_price_cents,
      buyerName: item.order.buyer.name,
      buyerEmail: item.order.buyer.email,
      buyerConfirmedAt: item.order.buyer_confirmed_at?.toISOString() ?? null,
      paymentProofKey: item.order.payment_proof_key,
    }));
  }

  private async markPaidIn(
    manager: EntityManager,
    id: string,
    details: Fulfillment,
  ): Promise<boolean> {
    const result = await manager.getRepository(Order).update(
      { id, status: In(["pending_buyer", "pending_seller", "pending", "failed"] as any) },
      {
        status: "paid",
        paid_at: new Date(),
        payment_provider: details.provider,
        payment_ref: details.reference,
        payment_last4: details.last4 ?? null,
      },
    );
    if (result.affected !== 1) return false;
    const items = await manager
      .getRepository(OrderItem)
      .findBy({ order_id: id });
    const ids = [...new Set(items.map((item) => item.product_id))];
    if (ids.length)
      await manager
        .getRepository(Product)
        .increment({ id: In(ids) }, "sales_count", 1);
    return true;
  }

  markPaid(id: string, details: Fulfillment): Promise<boolean> {
    return this.source.transaction((manager) =>
      this.markPaidIn(manager, id, details),
    );
  }

  async history(user: string): Promise<OrderHistoryDto[]> {
    const orders = await this.source.getRepository(Order).find({
      where: { buyer_id: user, status: "paid" },
      order: { created_at: "DESC" },
    });
    if (!orders.length) return [];
    const items = await this.source.getRepository(OrderItem).find({
      where: { order_id: In(orders.map((order) => order.id)) },
      order: { title: "ASC" },
    });
    return orders
      .filter((order) => items.some((item) => item.order_id === order.id))
      .map((order) => ({
        id: order.id,
        receiptNumber: order.receipt_number,
        status: order.status,
        totalCents: order.total_cents,
        createdAt: iso(order.created_at),
        paidAt: order.paid_at ? iso(order.paid_at) : null,
        items: items
          .filter((item) => item.order_id === order.id)
          .map((item) => ({
            productId: item.product_id,
            title: item.title,
            priceCents: item.unit_price_cents,
          })),
      }));
  }

  async receipt(id: string, user: string): Promise<OrderReceiptDto> {
    const order = await this.source
      .getRepository(Order)
      .findOne({ where: { id, buyer_id: user }, relations: { buyer: true } });
    if (!order) throw new NotFoundException("Receipt not found.");
    const items = await this.source.getRepository(OrderItem).find({
      where: { order_id: id },
      relations: { product: { category: true }, seller: true },
      order: { title: "ASC" },
    });
    return {
      id: order.id,
      receiptNumber: order.receipt_number,
      status: order.status,
      subtotalCents: order.subtotal_cents,
      discountCents: order.discount_cents,
      totalCents: order.total_cents,
      paymentProvider: order.payment_provider,
      paymentRef: order.payment_ref,
      last4: order.payment_last4,
      createdAt: iso(order.created_at),
      paidAt: order.paid_at ? iso(order.paid_at) : null,
      buyer: { name: order.buyer.name, email: order.buyer.email },
      items: items.map((item) => ({
        productId: item.product_id,
        title: item.title,
        slug: item.product.slug,
        seller: item.seller.store_name ?? item.seller.name ?? "Member",
        priceCents: item.unit_price_cents,
        listPriceCents: item.list_price_cents,
        thumbnailUrl: mediaUrl(item.product.thumbnail_key),
        category: item.product.category
          ? {
              slug: item.product.category.slug,
              name: item.product.category.name,
            }
          : null,
      })),
    };
  }

  async library(user: string): Promise<LibraryItemDto[]> {
    const items = await this.source.getRepository(OrderItem).find({
      where: { order: { buyer_id: user, status: "paid" } },
      relations: { order: true, product: { category: true, seller: true } },
    });
    items.sort(
      (a, b) =>
        (b.order.paid_at?.getTime() ?? 0) - (a.order.paid_at?.getTime() ?? 0),
    );
    const seen = new Set<string>();
    const latest = items.filter((item) => {
      if (seen.has(item.product_id)) return false;
      seen.add(item.product_id);
      return true;
    });
    const reviews = latest.length
      ? await this.source.getRepository(Review).findBy({
          user_id: user,
          product_id: In(latest.map((item) => item.product_id)),
        })
      : [];
    const reviewed = new Set(reviews.map((review) => review.product_id));
    return latest.map(({ product, order }) => ({
      id: product.id,
      slug: product.slug,
      title: product.title,
      tagline: product.tagline,
      thumbnailUrl: mediaUrl(product.thumbnail_key),
      category: product.category
        ? { slug: product.category.slug, name: product.category.name }
        : null,
      seller: product.seller.store_name ?? product.seller.name ?? "Member",
      file: product.file_name
        ? { name: product.file_name, size: Number(product.file_size) }
        : null,
      version: product.version,
      updatedAt: iso(product.updated_at),
      purchasedAt: iso(order.paid_at!),
      orderId: order.id,
      receiptNumber: order.receipt_number,
      reviewed: reviewed.has(product.id),
    }));
  }

  async download(id: string, user: string) {
    const product = await this.source.getRepository(Product).findOneBy({ id });
    if (!product) return undefined;
    const owned = await this.source.getRepository(OrderItem).exists({
      where: { product_id: id, order: { buyer_id: user, status: "paid" } },
    });
    return { ...product, owned };
  }

  async recordDownload(id: string, user: string) {
    await this.source
      .getRepository(DownloadEvent)
      .insert({ user_id: user, product_id: id });
  }
}
