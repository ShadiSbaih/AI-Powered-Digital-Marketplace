import { Injectable, NotFoundException } from "@nestjs/common";
import { CatalogRepository } from "./catalog.repository.js";
import { CatalogQueryDto } from "./catalog.dto.js";
import { serializeProduct, serializeProductDetail } from "./catalog.mapper.js";
@Injectable()
export class CatalogService {
  constructor(private readonly repository: CatalogRepository) {}
  categories() {
    return this.repository.categories();
  }
  stats() {
    return this.repository.stats();
  }
  async list(filters: CatalogQueryDto, userId?: string) {
    const { rows, total, wishlisted } = await this.repository.list(
      filters,
      userId,
    );
    return {
      items: rows.map((row) => ({
        ...serializeProduct(row),
        wishlisted: wishlisted.has(row.id),
      })),
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.max(1, Math.ceil(total / filters.limit)),
    };
  }
  async detail(slug: string, userId?: string) {
    const row = await this.repository.bySlug(slug);
    if (!row || (row.status !== "published" && row.seller_id !== userId))
      throw new NotFoundException("This product is not available.");
    const { ratings, related, viewer } = await this.repository.detailContext(
      row,
      userId,
    );
    const ratingBreakdown: Record<string, number> = {
      "1": 0,
      "2": 0,
      "3": 0,
      "4": 0,
      "5": 0,
    };
    ratings.forEach((r) => {
      ratingBreakdown[String(r.rating)] = r.count;
    });
    return {
      ...serializeProductDetail(row),
      ratingBreakdown,
      related: related.map(serializeProduct),
      viewer: {
        owned: Boolean(viewer?.owned) || row.seller_id === userId,
        wishlisted: Boolean(viewer?.wishlisted),
        reviewed: Boolean(viewer?.reviewed),
        isSeller: row.seller_id === userId,
      },
    };
  }
  reviews(id: string) {
    return this.repository.reviews(id);
  }
  async seller(id: string) {
    const row = await this.repository.seller(id);
    if (!row) throw new NotFoundException("Seller not found.");
    return row;
  }
}
