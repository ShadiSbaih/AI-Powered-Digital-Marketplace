import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AccountsRepository } from "./accounts.repository.js";
import { UpdateProfileDto, CreateReviewDto } from "./accounts.dto.js";
import { iso, serializeProduct } from "../catalog/catalog.mapper.js";
import type { Profile } from "../database/entities.js";
const profileOut = (row: Profile) => ({
  id: row.id,
  email: row.email,
  name: row.name,
  avatarUrl: row.avatar_url,
  isSeller: row.is_seller,
  storeName: row.store_name,
  bio: row.bio,
  createdAt: iso(row.created_at),
});
@Injectable()
export class AccountsService {
  constructor(private readonly repository: AccountsRepository) {}
  async profile(id: string) {
    return profileOut(await this.repository.profile(id));
  }
  async update(id: string, body: UpdateProfileDto) {
    return profileOut(await this.repository.update(id, body));
  }
  async wishlist(id: string) {
    return (await this.repository.wishlist(id)).map((row) => ({
      ...serializeProduct(row),
      wishlisted: true,
    }));
  }
  async saveWishlist(user: string, id: string) {
    if (!(await this.repository.productExists(id)))
      throw new NotFoundException("Product not found.");
    await this.repository.saveWishlist(user, id);
  }
  removeWishlist(user: string, id: string) {
    return this.repository.removeWishlist(user, id);
  }
  async review(user: string, id: string, body: CreateReviewDto) {
    if (!(await this.repository.owns(user, id)))
      throw new ForbiddenException(
        "Only customers who own this product can review it.",
      );
    await this.repository.review(user, id, body);
    return { ok: true };
  }
}
