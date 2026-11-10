import { Injectable } from "@nestjs/common";
import { DataSource, In } from "typeorm";
import {
  OrderItem,
  Product,
  Profile,
  Review,
  WishlistItem,
} from "../database/entities.js";
import { searchVector } from "../database/search-support.js";
import { CatalogQueryDto, MarketplaceStatsDto } from "./catalog.dto.js";
import { iso, productRow, type ProductRow } from "./catalog.mapper.js";
import { ACTIVE_SALE_SQL, EFFECTIVE_PRICE_SQL } from "./pricing.js";
import type {
  CategoryDto,
  ReviewDto,
  SellerDto,
} from "../common/response.dto.js";

const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

@Injectable()
export class CatalogRepository {
  constructor(private readonly source: DataSource) {}

  /** Published products with the joins every product card needs. */
  private published() {
    return this.source
      .getRepository(Product)
      .createQueryBuilder("p")
      .innerJoinAndSelect("p.seller", "s")
      .leftJoinAndSelect("p.category", "c")
      .where("p.status = 'published'");
  }

  async categories(): Promise<CategoryDto[]> {
    const rows: {
      slug: string;
      name: string;
      description: string | null;
      product_count: number;
    }[] = await this.source.query(
      `SELECT c.slug, c.name, c.description,
         COUNT(p.id) FILTER (WHERE p.status = 'published')::int AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.sort_order, c.name`,
    );
    return rows.map((row) => ({
      slug: row.slug,
      name: row.name,
      description: row.description,
      productCount: row.product_count,
    }));
  }

  async stats(): Promise<MarketplaceStatsDto> {
    const [row]: {
      products: number;
      sellers: number;
      sales: number;
      avg_rating: string;
      free: number;
    }[] = await this.source.query(
      `SELECT COUNT(*)::int AS products,
         COUNT(DISTINCT seller_id)::int AS sellers,
         COALESCE(SUM(sales_count), 0)::int AS sales,
         COALESCE(AVG(NULLIF(rating_avg, 0)), 0)::numeric(3,2) AS avg_rating,
         COUNT(*) FILTER (WHERE price_cents = 0)::int AS free
       FROM products WHERE status = 'published'`,
    );
    return {
      products: row.products,
      sellers: row.sellers,
      sales: row.sales,
      avgRating: Number(row.avg_rating),
      free: row.free,
    };
  }

  async list(filters: CatalogQueryDto, userId?: string) {
    const query = this.published();
    const text = filters.q?.trim();
    if (text)
      query.andWhere(
        `(${searchVector("p")} @@ websearch_to_tsquery('english', :text) OR p.title ILIKE :like)`,
        { text, like: `%${escapeLike(text)}%` },
      );
    if (filters.category)
      query.andWhere("c.slug = :category", { category: filters.category });
    if (filters.tag)
      query.andWhere(":tag = ANY(p.tags)", { tag: filters.tag.toLowerCase() });
    if (filters.seller)
      query.andWhere("p.seller_id = :seller", { seller: filters.seller });
    if (filters.minPrice !== undefined)
      query.andWhere(`${EFFECTIVE_PRICE_SQL} >= :minPrice`, {
        minPrice: Math.round(filters.minPrice * 100),
      });
    if (filters.maxPrice !== undefined)
      query.andWhere(`${EFFECTIVE_PRICE_SQL} <= :maxPrice`, {
        maxPrice: Math.round(filters.maxPrice * 100),
      });
    if (filters.minRating !== undefined)
      query.andWhere("p.rating_avg >= :minRating", {
        minRating: filters.minRating,
      });
    if (filters.free) query.andWhere(`${EFFECTIVE_PRICE_SQL} = 0`);
    if (filters.onSale) query.andWhere(ACTIVE_SALE_SQL);

    const total = await query.getCount();

    switch (filters.sort) {
      case "relevance":
        if (text)
          query.orderBy(
            `ts_rank(${searchVector("p")}, websearch_to_tsquery('english', :text))`,
            "DESC",
          );
        else query.orderBy("p.sales_count", "DESC");
        query.addOrderBy("p.sales_count", "DESC");
        break;
      case "rating":
        query
          .orderBy("p.rating_avg", "DESC")
          .addOrderBy("p.rating_count", "DESC");
        break;
      case "newest":
        query.orderBy("p.created_at", "DESC");
        break;
      case "price_asc":
        query
          .orderBy(EFFECTIVE_PRICE_SQL, "ASC")
          .addOrderBy("p.sales_count", "DESC");
        break;
      case "price_desc":
        query
          .orderBy(EFFECTIVE_PRICE_SQL, "DESC")
          .addOrderBy("p.sales_count", "DESC");
        break;
      default:
        query
          .orderBy("p.sales_count", "DESC")
          .addOrderBy("p.rating_avg", "DESC");
    }
    const rows = (
      await query
        .addOrderBy("p.id", "ASC")
        .offset((filters.page - 1) * filters.limit)
        .limit(filters.limit)
        .getMany()
    ).map(productRow);

    const saved =
      userId && rows.length
        ? await this.source.getRepository(WishlistItem).findBy({
            user_id: userId,
            product_id: In(rows.map((row) => row.id)),
          })
        : [];
    return {
      rows,
      total,
      wishlisted: new Set(saved.map((item) => item.product_id)),
    };
  }

  async bySlug(slug: string): Promise<ProductRow | undefined> {
    const product = await this.source.getRepository(Product).findOne({
      where: { slug },
      relations: { seller: true, category: true },
    });
    return product ? productRow(product) : undefined;
  }

  async detailContext(row: ProductRow, userId?: string) {
    const [ratings, related, owned, wishlisted, reviewed] = await Promise.all([
      this.source.query(
        `SELECT rating, COUNT(*)::int AS count FROM reviews WHERE product_id = $1 GROUP BY rating`,
        [row.id],
      ) as Promise<{ rating: number; count: number }[]>,
      this.published()
        .andWhere("p.id <> :id", { id: row.id })
        .andWhere(
          "(p.category_id = CAST(:category AS integer) OR p.tags && CAST(:tags AS text[]))",
          { category: row.category_id, tags: row.tags },
        )
        .orderBy(
          `(CASE WHEN p.category_id = CAST(:category AS integer) THEN 1 ELSE 0 END) + cardinality(ARRAY(SELECT unnest(p.tags) INTERSECT SELECT unnest(CAST(:tags AS text[]))))`,
          "DESC",
        )
        .addOrderBy("p.sales_count", "DESC")
        .addOrderBy("p.id", "ASC")
        .limit(4)
        .getMany(),
      userId
        ? this.source.getRepository(OrderItem).exists({
            where: {
              product_id: row.id,
              order: { buyer_id: userId, status: "paid" },
            },
          })
        : false,
      userId
        ? this.source
            .getRepository(WishlistItem)
            .existsBy({ product_id: row.id, user_id: userId })
        : false,
      userId
        ? this.source
            .getRepository(Review)
            .existsBy({ product_id: row.id, user_id: userId })
        : false,
    ]);
    await this.source
      .getRepository(Product)
      .increment({ id: row.id }, "view_count", 1);
    return {
      ratings,
      related: related.map(productRow),
      viewer: { owned, wishlisted, reviewed },
    };
  }

  async reviews(id: string): Promise<ReviewDto[]> {
    const rows = await this.source.getRepository(Review).find({
      where: { product_id: id },
      relations: { user: true },
      order: { created_at: "DESC" },
      take: 50,
    });
    return rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      title: row.title,
      body: row.body,
      createdAt: iso(row.created_at),
      author: row.user.name,
      avatarUrl: row.user.avatar_url,
    }));
  }

  async seller(id: string): Promise<SellerDto | undefined> {
    const seller = await this.source
      .getRepository(Profile)
      .findOneBy({ id, is_seller: true });
    if (!seller) return undefined;
    const [totals]: { product_count: number; sales: number }[] =
      await this.source.query(
        `SELECT COUNT(*)::int AS product_count, COALESCE(SUM(sales_count), 0)::int AS sales
         FROM products WHERE seller_id = $1 AND status = 'published'`,
        [id],
      );
    return {
      id,
      name: seller.store_name ?? seller.name ?? "Member",
      bio: seller.bio,
      avatarUrl: seller.avatar_url,
      joinedAt: iso(seller.created_at),
      productCount: totals.product_count,
      sales: totals.sales,
    };
  }

  /** Candidate products for the shopping assistant: keyword matches first, best sellers as filler. */
  async candidates(words: string[]): Promise<ProductRow[]> {
    const terms = words
      .map((word) => word.replace(/[^a-z0-9]/g, ""))
      .filter(Boolean);
    const vector = searchVector("p");
    const matched = terms.length
      ? await this.published()
          .andWhere(
            `(${vector} @@ to_tsquery('english', :tsquery) OR p.tags && CAST(:words AS text[]))`,
            { tsquery: terms.join(" | "), words: terms },
          )
          .orderBy(
            `ts_rank(${vector}, to_tsquery('english', :tsquery))`,
            "DESC",
          )
          .addOrderBy("p.sales_count", "DESC")
          .addOrderBy("p.id", "ASC")
          .limit(30)
          .getMany()
      : [];
    const filler = await (
      matched.length
        ? this.published().andWhere("p.id NOT IN (:...matched)", {
            matched: matched.map((product) => product.id),
          })
        : this.published()
    )
      .orderBy("p.sales_count", "DESC")
      .addOrderBy("p.rating_avg", "DESC")
      .addOrderBy("p.id", "ASC")
      .limit(40 - matched.length)
      .getMany();
    return [...matched, ...filler].map(productRow);
  }
}
