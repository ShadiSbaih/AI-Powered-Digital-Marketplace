import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import {
  Profile,
  Product,
  WishlistItem,
  OrderItem,
  Review,
} from "../database/entities.js";
import { productRow, type ProductRow } from "../catalog/catalog.mapper.js";
import type { UpdateProfileDto, CreateReviewDto } from "./accounts.dto.js";

@Injectable()
export class AccountsRepository {
  constructor(private readonly source: DataSource) {}

  profile(id: string) {
    return this.source.getRepository(Profile).findOneByOrFail({ id });
  }

  async update(id: string, body: UpdateProfileDto) {
    const changes: Partial<Profile> = { updated_at: new Date() };
    if (body.name !== undefined) changes.name = body.name;
    if (body.storeName !== undefined) changes.store_name = body.storeName;
    if (body.bio !== undefined) changes.bio = body.bio;
    if (body.becomeSeller) changes.is_seller = true;
    await this.source.getRepository(Profile).update({ id }, changes);
    return this.profile(id);
  }

  async wishlist(userId: string): Promise<ProductRow[]> {
    const items = await this.source.getRepository(WishlistItem).find({
      where: { user_id: userId, product: { status: "published" } },
      relations: { product: { seller: true, category: true } },
      order: { created_at: "DESC" },
    });
    return items.map(({ product }) => productRow(product));
  }

  productExists(id: string) {
    return this.source
      .getRepository(Product)
      .existsBy({ id, status: "published" });
  }

  async saveWishlist(userId: string, productId: string) {
    try {
      await this.source
        .getRepository(WishlistItem)
        .insert({ user_id: userId, product_id: productId });
    } catch (error) {
      if (!(
        typeof error === "object" &&
        error !== null &&
        "driverError" in error &&
        (error.driverError as { code?: string }).code === "23505"
      ))
        throw error;
    }
  }

  async removeWishlist(userId: string, productId: string) {
    await this.source
      .getRepository(WishlistItem)
      .delete({ user_id: userId, product_id: productId });
  }

  owns(userId: string, productId: string): Promise<boolean> {
    return this.source.getRepository(OrderItem).exists({
      where: {
        product_id: productId,
        order: { buyer_id: userId, status: "paid" },
      },
    });
  }

  async review(userId: string, productId: string, body: CreateReviewDto) {
    await this.source.transaction(async (manager) => {
      const products = manager.getRepository(Product);
      await products.findOneOrFail({
        where: { id: productId },
        lock: { mode: "pessimistic_write" },
      });
      const reviews = manager.getRepository(Review);
      await reviews.upsert(
        {
          product_id: productId,
          user_id: userId,
          rating: body.rating,
          title: body.title,
          body: body.body,
          created_at: new Date(),
        },
        ["product_id", "user_id"],
      );
      const rows = await reviews.findBy({ product_id: productId });
      const average =
        rows.reduce((sum, row) => sum + row.rating, 0) / rows.length;
      await products.update(
        { id: productId },
        { rating_avg: average, rating_count: rows.length },
      );
    });
  }
}
