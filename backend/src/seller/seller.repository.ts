import { Injectable } from "@nestjs/common";
import { DataSource, type EntityManager } from "typeorm";
import { Product, Category, OrderItem, Review } from "../database/entities.js";
import { iso, productRow, type ProductRow } from "../catalog/catalog.mapper.js";
import type { SellerStatsDto, SellerOrderDto } from "./seller.dto.js";
import type { ReviewDto } from "../common/response.dto.js";

@Injectable()
export class SellerRepository {
  constructor(private readonly source: DataSource) {}

  private paidItems(sellerId: string) {
    return this.source.getRepository(OrderItem).find({
      where: { seller_id: sellerId, order: { status: "paid" } },
      relations: { order: { buyer: true }, product: true },
    });
  }

  async list(
    sellerId: string,
  ): Promise<(ProductRow & { revenue_cents: number })[]> {
    const [products, items] = await Promise.all([
      this.source.getRepository(Product).find({
        where: { seller_id: sellerId },
        relations: { seller: true, category: true },
        order: { updated_at: "DESC" },
      }),
      this.paidItems(sellerId),
    ]);
    return products.map((product) => ({
      ...productRow(product),
      revenue_cents: items
        .filter((item) => item.product_id === product.id)
        .reduce((sum, item) => sum + item.unit_price_cents, 0),
    }));
  }

  async own(
    id: string,
    sellerId: string,
    manager: EntityManager = this.source.manager,
  ): Promise<ProductRow | undefined> {
    const product = await manager.getRepository(Product).findOne({
      where: { id, seller_id: sellerId },
      relations: { seller: true, category: true },
    });
    return product ? productRow(product) : undefined;
  }

  async category(slug?: string): Promise<number | null> {
    if (!slug) return null;
    return (
      (await this.source.getRepository(Category).findOneBy({ slug }))?.id ??
      null
    );
  }
  slugExists(slug: string) {
    return this.source.getRepository(Product).existsBy({ slug });
  }
  async insert(value: Partial<Product>): Promise<void> {
    await this.source.getRepository(Product).insert(value);
  }
  async update(id: string, value: Partial<Product>): Promise<void> {
    await this.source
      .getRepository(Product)
      .update({ id }, { ...value, updated_at: new Date() });
  }
  async remove(id: string): Promise<void> {
    await this.source.getRepository(Product).delete({ id });
  }
  hasOrders(id: string): Promise<boolean> {
    return this.source.getRepository(OrderItem).existsBy({ product_id: id });
  }

  async orders(sellerId: string, limit: number): Promise<SellerOrderDto[]> {
    const items = await this.paidItems(sellerId);
    return items
      .sort(
        (a, b) =>
          (b.order.paid_at?.getTime() ?? 0) - (a.order.paid_at?.getTime() ?? 0),
      )
      .slice(0, limit)
      .map((item) => ({
        id: item.id,
        title: item.title,
        slug: item.product.slug,
        priceCents: item.unit_price_cents,
        listPriceCents: item.list_price_cents,
        receiptNumber: item.order.receipt_number,
        paidAt: iso(item.order.paid_at!),
        buyer: {
          name: item.order.buyer.name,
          email: item.order.buyer.email,
          avatarUrl: item.order.buyer.avatar_url,
        },
      }));
  }

  async reviews(sellerId: string): Promise<ReviewDto[]> {
    const rows = await this.source.getRepository(Review).find({
      where: { product: { seller_id: sellerId } },
      relations: { product: true, user: true },
      order: { created_at: "DESC" },
      take: 30,
    });
    return rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      title: row.title,
      body: row.body,
      createdAt: iso(row.created_at),
      author: row.user.name,
      avatarUrl: row.user.avatar_url,
      product: { title: row.product.title, slug: row.product.slug },
    }));
  }

  async stats(days: number, sellerId: string): Promise<SellerStatsDto> {
    const [items, products] = await Promise.all([
      this.paidItems(sellerId),
      this.source.getRepository(Product).findBy({ seller_id: sellerId }),
    ]);
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const current = items.filter(
      (item) =>
        item.order.paid_at &&
        item.order.paid_at.getTime() >= now - days * dayMs,
    );
    const previous = items.filter(
      (item) =>
        item.order.paid_at &&
        item.order.paid_at.getTime() >= now - 2 * days * dayMs &&
        item.order.paid_at.getTime() < now - days * dayMs,
    );
    const revenue = (rows: OrderItem[]) =>
      rows.reduce((sum, item) => sum + item.unit_price_cents, 0);
    const views = products.reduce(
      (sum, product) => sum + product.view_count,
      0,
    );
    const rated = products.filter((product) => Number(product.rating_avg) > 0);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const series = Array.from({ length: days }, (_, offset) => {
      const day = new Date(today.getTime() - (days - 1 - offset) * dayMs)
        .toISOString()
        .slice(0, 10);
      const sold = items.filter(
        (item) => item.order.paid_at?.toISOString().slice(0, 10) === day,
      );
      return { day, revenueCents: revenue(sold), sales: sold.length };
    });
    const topProducts = products
      .map((product) => {
        const sold = items.filter((item) => item.product_id === product.id);
        return {
          id: product.id,
          slug: product.slug,
          title: product.title,
          views: product.view_count,
          rating: Number(product.rating_avg),
          ratingCount: product.rating_count,
          sales: sold.length,
          revenueCents: revenue(sold),
        };
      })
      .sort((a, b) => b.revenueCents - a.revenueCents || b.sales - a.sales)
      .slice(0, 6);
    return {
      days,
      revenueCents: revenue(items),
      sales: items.length,
      customers: new Set(items.map((item) => item.order.buyer_id)).size,
      periodRevenueCents: revenue(current),
      periodSales: current.length,
      previousPeriodRevenueCents: revenue(previous),
      published: products.filter((product) => product.status === "published")
        .length,
      drafts: products.filter((product) => product.status === "draft").length,
      views,
      avgRating: rated.length
        ? Number(
            (
              rated.reduce(
                (sum, product) => sum + Number(product.rating_avg),
                0,
              ) / rated.length
            ).toFixed(2),
          )
        : 0,
      conversionRate: views ? items.length / views : 0,
      series,
      topProducts,
    };
  }
}
