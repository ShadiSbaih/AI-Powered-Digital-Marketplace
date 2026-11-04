import { Injectable } from "@nestjs/common";
import { DataSource, In } from "typeorm";
import {
  Category,
  OrderItem,
  Product,
  Profile,
  Review,
  WishlistItem,
} from "../database/entities.js";
import { CatalogQueryDto, MarketplaceStatsDto } from "./catalog.dto.js";
import { iso, productRow, type ProductRow } from "./catalog.mapper.js";
import { effectivePrice } from "./pricing.js";
import { searchProducts } from "./search.js";
import type {
  CategoryDto,
  ReviewDto,
  SellerDto,
} from "../common/response.dto.js";

@Injectable()
export class CatalogRepository {
  constructor(private readonly source: DataSource) {}

  private products() {
    return this.source.getRepository(Product).find({
      where: { status: "published" },
      relations: { seller: true, category: true },
    });
  }

  async categories(): Promise<CategoryDto[]> {
    const [categories, products] = await Promise.all([
      this.source
        .getRepository(Category)
        .find({ order: { sort_order: "ASC", name: "ASC" } }),
      this.products(),
    ]);
    return categories.map((category) => ({
      slug: category.slug,
      name: category.name,
      description: category.description,
      productCount: products.filter(
        (product) => product.category_id === category.id,
      ).length,
    }));
  }

  async stats(): Promise<MarketplaceStatsDto> {
    const products = await this.products();
    const rated = products.filter((product) => Number(product.rating_avg) > 0);
    return {
      products: products.length,
      sellers: new Set(products.map((product) => product.seller_id)).size,
      sales: products.reduce((sum, product) => sum + product.sales_count, 0),
      avgRating: rated.length
        ? rated.reduce((sum, product) => sum + Number(product.rating_avg), 0) /
          rated.length
        : 0,
      free: products.filter((product) => product.price_cents === 0).length,
    };
  }

  async list(filters: CatalogQueryDto, userId?: string) {
    const now = new Date();
    const all = (await this.products()).filter((product) => {
      const price = effectivePrice(product, now).finalCents;
      const sale =
        product.discount_percent > 0 &&
        (!product.discount_ends_at || product.discount_ends_at > now);
      return (
        (!filters.category || product.category?.slug === filters.category) &&
        (!filters.tag || product.tags.includes(filters.tag.toLowerCase())) &&
        (!filters.seller || product.seller_id === filters.seller) &&
        (filters.minPrice === undefined ||
          price >= Math.round(filters.minPrice * 100)) &&
        (filters.maxPrice === undefined ||
          price <= Math.round(filters.maxPrice * 100)) &&
        (filters.minRating === undefined ||
          Number(product.rating_avg) >= filters.minRating) &&
        (!filters.free || price === 0) &&
        (!filters.onSale || sale)
      );
    });
    const matched = filters.q?.trim()
      ? await searchProducts(all, filters.q)
      : all.map((product) => ({ product, score: 0 }));
    matched.sort((a, b) => {
      const left = a.product;
      const right = b.product;
      switch (filters.sort) {
        case "relevance":
          return b.score - a.score || right.sales_count - left.sales_count;
        case "rating":
          return (
            Number(right.rating_avg) - Number(left.rating_avg) ||
            right.rating_count - left.rating_count
          );
        case "newest":
          return right.created_at.getTime() - left.created_at.getTime();
        case "price_asc":
          return (
            effectivePrice(left, now).finalCents -
              effectivePrice(right, now).finalCents ||
            right.sales_count - left.sales_count
          );
        case "price_desc":
          return (
            effectivePrice(right, now).finalCents -
              effectivePrice(left, now).finalCents ||
            right.sales_count - left.sales_count
          );
        default:
          return (
            right.sales_count - left.sales_count ||
            Number(right.rating_avg) - Number(left.rating_avg)
          );
      }
    });
    const total = matched.length;
    const rows = matched
      .slice((filters.page - 1) * filters.limit, filters.page * filters.limit)
      .map(({ product }) => productRow(product));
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
    const [reviews, products, owned, wishlisted, reviewed] = await Promise.all([
      this.source.getRepository(Review).findBy({ product_id: row.id }),
      this.products(),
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
    const ratings = [1, 2, 3, 4, 5].map((rating) => ({
      rating,
      count: reviews.filter((review) => review.rating === rating).length,
    }));
    const relevance = (product: Product) =>
      (product.category_id !== null && product.category_id === row.category_id
        ? 1
        : 0) + product.tags.filter((tag) => row.tags.includes(tag)).length;
    const related = products
      .filter((product) => product.id !== row.id && relevance(product) > 0)
      .sort(
        (a, b) => relevance(b) - relevance(a) || b.sales_count - a.sales_count,
      )
      .slice(0, 4)
      .map(productRow);
    await this.source
      .getRepository(Product)
      .increment({ id: row.id }, "view_count", 1);
    return { ratings, related, viewer: { owned, wishlisted, reviewed } };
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
    const products = await this.source
      .getRepository(Product)
      .findBy({ seller_id: id, status: "published" });
    return {
      id,
      name: seller.store_name ?? seller.name ?? "Member",
      bio: seller.bio,
      avatarUrl: seller.avatar_url,
      joinedAt: iso(seller.created_at),
      productCount: products.length,
      sales: products.reduce((sum, product) => sum + product.sales_count, 0),
    };
  }

  async candidates(words: string[]): Promise<ProductRow[]> {
    const products = await this.products();
    const matched = words.length
      ? await searchProducts(products, words.join(" OR "))
      : [];
    matched.sort(
      (a, b) =>
        b.score - a.score || b.product.sales_count - a.product.sales_count,
    );
    const best = matched.slice(0, 30).map(({ product }) => product);
    const used = new Set(best.map((product) => product.id));
    const filler = products
      .filter((product) => !used.has(product.id))
      .sort(
        (a, b) =>
          b.sales_count - a.sales_count ||
          Number(b.rating_avg) - Number(a.rating_avg),
      );
    return [...best, ...filler.slice(0, 40 - best.length)].map(productRow);
  }
}
