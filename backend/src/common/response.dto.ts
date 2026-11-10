export class CategoryDto {
  slug!: string;
  name!: string;
  description?: string | null;
  productCount?: number;
}
export class PriceDto {
  listCents!: number;
  finalCents!: number;
  discountPercent!: number;
  isFree!: boolean;
  discountEndsAt!: string | null;
}
export class SellerDto {
  id!: string;
  name!: string;
  bio?: string | null;
  avatarUrl?: string | null;
  joinedAt?: string;
  productCount?: number;
  sales?: number;
}
export class FileDto {
  name!: string;
  size!: number;
}
export class ScreenshotDto {
  key!: string;
  url!: string;
}
export class ViewerDto {
  owned!: boolean;
  wishlisted!: boolean;
  reviewed!: boolean;
  isSeller!: boolean;
}
export class ProductDto {
  id!: string;
  slug!: string;
  title!: string;
  tagline!: string | null;
  tags!: string[];
  price!: PriceDto;
  thumbnailUrl!: string | null;
  rating!: number;
  ratingCount!: number;
  salesCount!: number;
  status!: "draft" | "published" | "archived";

  category!: CategoryDto | null;
  seller!: SellerDto;
  createdAt!: string;
  updatedAt!: string;
  wishlisted?: boolean;
  viewCount?: number;
  revenueCents?: number;
}
export class ProductDetailDto extends ProductDto {
  description!: string | null;
  features!: string[];
  targetAudience!: string | null;
  seoTitle!: string | null;
  seoDescription!: string | null;
  version!: string | null;
  file!: FileDto | null;
  screenshots!: ScreenshotDto[];
  thumbnailKey!: string | null;
  override viewCount: number = 0;

  ratingBreakdown?: Record<string, number>;
  related?: ProductDto[];
  viewer?: ViewerDto;
}

export class ReviewProductDto {
  title!: string;
  slug!: string;
}
export class ReviewDto {
  id!: string;
  rating!: number;
  title!: string | null;
  body!: string | null;
  createdAt!: string;
  author!: string | null;
  avatarUrl!: string | null;

  product?: ReviewProductDto;
}
