import { Injectable } from "@nestjs/common";
import { DataSource, type EntityManager } from "typeorm";
import { Product, Category, OrderItem, Review } from "../database/entities.js";
import { iso, productRow, type ProductRow } from "../catalog/catalog.mapper.js";
import type { SellerStatsDto, SellerOrderDto } from "./seller.dto.js";
import type { ReviewDto } from "../common/response.dto.js";

@Injectable()
export class SellerRepository {
  constructor(private readonly source: DataSource) {}

  async list(
    sellerId: string,
  ): Promise<(ProductRow & { revenue_cents: number })[]> {
    const [products, revenue] = await Promise.all([
      this.source.getRepository(Product).find({
        where: { seller_id: sellerId },
        relations: { seller: true, category: true },
        order: { updated_at: "DESC" },
      }),
      this.source.query(
        `SELECT oi.product_id, SUM(oi.unit_price_cents)::int AS revenue_cents
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE oi.seller_id = $1 AND o.status = 'paid'
         GROUP BY oi.product_id`,
        [sellerId],
      ) as Promise<{ product_id: string; revenue_cents: number }[]>,
    ]);
    const byProduct = new Map(
      revenue.map((row) => [row.product_id, row.revenue_cents]),
    );
    return products.map((product) => ({
      ...productRow(product),
      revenue_cents: byProduct.get(product.id) ?? 0,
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
    const items = await this.source.getRepository(OrderItem).find({
      where: { seller_id: sellerId, order: { status: "paid" } },
      relations: { order: { buyer: true }, product: true },
      order: { order: { paid_at: "DESC" }, id: "ASC" },
      take: limit,
    });
    return items.map((item) => ({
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
    const [[totals], series, top, [catalog]] = await Promise.all([
      this.source.query(
        `SELECT COALESCE(SUM(oi.unit_price_cents), 0)::int AS revenue_cents,
           COUNT(*)::int AS sales,
           COUNT(DISTINCT o.buyer_id)::int AS customers,
           COALESCE(SUM(oi.unit_price_cents) FILTER (WHERE o.paid_at >= now() - make_interval(days => $2::int)), 0)::int AS period_revenue_cents,
           COUNT(*) FILTER (WHERE o.paid_at >= now() - make_interval(days => $2::int))::int AS period_sales,
           COALESCE(SUM(oi.unit_price_cents) FILTER (WHERE o.paid_at >= now() - make_interval(days => $2::int * 2)
                                                   AND o.paid_at < now() - make_interval(days => $2::int)), 0)::int AS previous_period_revenue_cents
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE oi.seller_id = $1 AND o.status = 'paid'`,
        [sellerId, days],
      ),
      this.source.query(
        `WITH today AS (SELECT (now() AT TIME ZONE 'UTC')::date AS day),
         sold AS (
           SELECT (o.paid_at AT TIME ZONE 'UTC')::date AS day, oi.unit_price_cents
           FROM order_items oi JOIN orders o ON o.id = oi.order_id, today
           WHERE oi.seller_id = $1 AND o.status = 'paid' AND (o.paid_at AT TIME ZONE 'UTC')::date >= today.day - ($2::int - 1)
         )
         SELECT to_char(d, 'YYYY-MM-DD') AS day,
           COALESCE(SUM(sold.unit_price_cents), 0)::int AS revenue_cents,
           COUNT(sold.day)::int AS sales
         FROM today, generate_series(today.day - ($2::int - 1), today.day, interval '1 day') d
         LEFT JOIN sold ON sold.day = d::date
         GROUP BY d ORDER BY d`,
        [sellerId, days],
      ),
      this.source.query(
        `SELECT p.id, p.slug, p.title, p.view_count, p.rating_avg, p.rating_count,
           COUNT(oi.id) FILTER (WHERE o.status = 'paid')::int AS sales,
           COALESCE(SUM(oi.unit_price_cents) FILTER (WHERE o.status = 'paid'), 0)::int AS revenue_cents
         FROM products p
         LEFT JOIN order_items oi ON oi.product_id = p.id
         LEFT JOIN orders o ON o.id = oi.order_id
         WHERE p.seller_id = $1
         GROUP BY p.id ORDER BY revenue_cents DESC, sales DESC, p.id LIMIT 6`,
        [sellerId],
      ),
      this.source.query(
        `SELECT COUNT(*) FILTER (WHERE status = 'published')::int AS published,
           COUNT(*) FILTER (WHERE status = 'draft')::int AS drafts,
           COALESCE(SUM(view_count), 0)::int AS views,
           COALESCE(AVG(NULLIF(rating_avg, 0)), 0)::numeric(3,2) AS avg_rating
         FROM products WHERE seller_id = $1`,
        [sellerId],
      ),
    ]);
    return {
      days,
      revenueCents: totals.revenue_cents,
      sales: totals.sales,
      customers: totals.customers,
      periodRevenueCents: totals.period_revenue_cents,
      periodSales: totals.period_sales,
      previousPeriodRevenueCents: totals.previous_period_revenue_cents,
      published: catalog.published,
      drafts: catalog.drafts,
      views: catalog.views,
      avgRating: Number(catalog.avg_rating),
      conversionRate: catalog.views ? totals.sales / catalog.views : 0,
      series: series.map(
        (row: { day: string; revenue_cents: number; sales: number }) => ({
          day: row.day,
          revenueCents: row.revenue_cents,
          sales: row.sales,
        }),
      ),
      topProducts: top.map(
        (row: {
          id: string;
          slug: string;
          title: string;
          view_count: number;
          rating_avg: string;
          rating_count: number;
          sales: number;
          revenue_cents: number;
        }) => ({
          id: row.id,
          slug: row.slug,
          title: row.title,
          views: row.view_count,
          rating: Number(row.rating_avg),
          ratingCount: row.rating_count,
          sales: row.sales,
          revenueCents: row.revenue_cents,
        }),
      ),
    };
  }
}
