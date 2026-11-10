import type { Product } from "../database/entities.js";
import type { ProductDto, ProductDetailDto } from "../common/response.dto.js";
import { effectivePrice } from "./pricing.js";
export interface ProductRow extends Product {
  category_slug: string | null;
  category_name: string | null;
  seller_name: string;
  seller_bio?: string | null;
  seller_avatar?: string | null;
}
export const iso = (value: Date | string): string =>
  new Date(value).toISOString();
export const mediaUrl = (key: string | null): string | null =>
  key ? `/api/media/${key}` : null;
export function productRow(product: Product): ProductRow {
  return {
    ...product,
    category_slug: product.category?.slug ?? null,
    category_name: product.category?.name ?? null,
    seller_name: product.seller.store_name ?? product.seller.name ?? "Member",
    seller_bio: product.seller.bio,
    seller_avatar: product.seller.avatar_url,
  };
}
export function serializeProduct(row: ProductRow): ProductDto {
  const price = effectivePrice(row);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    tags: row.tags ?? [],
    price: {
      ...price,
      isFree: price.finalCents === 0,
      discountEndsAt: row.discount_ends_at ? iso(row.discount_ends_at) : null,
    },
    thumbnailUrl: mediaUrl(row.thumbnail_key),
    rating: Number(row.rating_avg ?? 0),
    ratingCount: row.rating_count ?? 0,
    salesCount: row.sales_count ?? 0,
    status: row.status as ProductDto["status"],
    category: row.category_slug
      ? {
          slug: row.category_slug,
          name: row.category_name ?? row.category_slug,
        }
      : null,
    seller: { id: row.seller_id, name: row.seller_name },
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}
export function serializeProductDetail(row: ProductRow): ProductDetailDto {
  return {
    ...serializeProduct(row),
    description: row.description,
    features: row.features ?? [],
    targetAudience: row.target_audience,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    version: row.version,
    file: row.file_key
      ? { name: row.file_name ?? "download", size: Number(row.file_size ?? 0) }
      : null,
    screenshots: (row.screenshot_keys ?? []).map((key) => ({
      key,
      url: mediaUrl(key)!,
    })),
    thumbnailKey: row.thumbnail_key,
    viewCount: row.view_count,
    seller: {
      id: row.seller_id,
      name: row.seller_name,
      bio: row.seller_bio,
      avatarUrl: row.seller_avatar,
    },
  };
}
