export type RevenuePointDto = {
  day: string;
  revenueCents: number;
  sales: number;
};

export type ProfileDto = {
  id: string;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
  isSeller: boolean;
  storeName: string | null;
  bio: string | null;
  createdAt: string;
};

export type UpdateProfileDto = {
  name?: string;
  storeName?: string;
  bio?: string;
  becomeSeller?: boolean;
};

export type ProductDto = {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  tags: string[];
  price: PriceDto;
  thumbnailUrl: string | null;
  rating: number;
  ratingCount: number;
  salesCount: number;
  status: "draft" | "published" | "archived";
  category: CategoryDto | null;
  seller: SellerDto;
  createdAt: string;
  updatedAt: string;
  wishlisted?: boolean;
  viewCount?: number;
  revenueCents?: number;
};

export type CreateReviewDto = {
  rating: number;
  title?: string;
  body?: string;
};

export type OkDto = {
  ok: boolean;
};

export type AiStatusDto = {
  enabled: boolean;
  model: string | null;
};

export type ListingDraftDto = {
  title: string;
  tagline: string;
  description: string;
  features: string[];
  tags: string[];
  categorySlug: string;
  seoTitle: string;
  seoDescription: string;
  suggestedPriceCents: number;
  pricingRationale: string;
  targetAudience: string;
  source: string;
  notice?: string;
};

export type AssistantInputDto = {
  message: string;
  history?: ChatTurnDto[];
};

export type AssistantResultDto = {
  reply: string;
  followUp: string | null;
  source: string;
  recommendations: RecommendationDto[];
};

export type CategoryDto = {
  slug: string;
  name: string;
  description?: string | null;
  productCount?: number;
};

export type MarketplaceStatsDto = {
  products: number;
  sellers: number;
  sales: number;
  avgRating: number;
  free: number;
};

export type ProductPageDto = {
  items: ProductDto[];
  page: number;
  limit: number;
  total: number;
  pages: number;
};

export type CatalogProductDetailDto = ProductDetailDto & {
  ratingBreakdown: Record<string, number>;
  related: ProductDto[];
  viewer: ViewerDto;
};

export type ReviewDto = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  createdAt: string;
  author: string | null;
  avatarUrl: string | null;
  product?: ReviewProductDto;
};

export type SellerDto = {
  id: string;
  name: string;
  bio?: string | null;
  avatarUrl?: string | null;
  joinedAt?: string;
  productCount?: number;
  sales?: number;
};

export type PaymentConfigDto = {
  provider: "whatsapp" | "stripe" | "unavailable";
  whatsappPhone?: string;
  testMode?: boolean;
};

export type CheckoutResultDto = {
  orderId: string;
  totalCents: number;
  subtotalCents: number;
  discountCents: number;
  status: string;
};

export type PaymentResultDto = {
  url?: string;
  status?: "paid" | "pending" | "owned";
  orderId?: string;
};

export type OrderHistoryDto = {
  id: string;
  receiptNumber: string;
  status: string;
  totalCents: number;
  createdAt: string;
  paidAt: string | null;
  items: HistoryItemDto[];
};

export type OrderReceiptDto = {
  id: string;
  receiptNumber: string;
  status: string;
  totalCents: number;
  subtotalCents: number;
  discountCents: number;
  paymentProvider: string;
  paymentRef: string | null;
  last4: string | null;
  createdAt: string;
  paidAt: string | null;
  buyer: BuyerDto;
  items: ReceiptItemDto[];
};

export type LibraryItemDto = {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  thumbnailUrl: string | null;
  category: CategoryDto | null;
  seller: string;
  file: FileDto | null;
  version: string | null;
  updatedAt: string;
  purchasedAt: string;
  orderId: string;
  receiptNumber: string;
  reviewed: boolean;
};

export type UrlDto = {
  url: string;
};

export type ProductDetailDto = ProductDto & {
  viewCount: number;
  description: string | null;
  features: string[];
  targetAudience: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  version: string | null;
  file: FileDto | null;
  screenshots: ScreenshotDto[];
  thumbnailKey: string | null;
  ratingBreakdown?: {
    [key: string]: number;
  };
  related?: ProductDto[];
  viewer?: ViewerDto;
};

export type PricingDto = {
  priceCents?: number;
  discountPercent?: number;
  discountEndsAt?: string | null;
  status?: "draft" | "published" | "archived";
};

export type DeleteProductDto = {
  deleted?: boolean;
  archived?: boolean;
};

export type SellerStatsDto = {
  days: number;
  revenueCents: number;
  sales: number;
  customers: number;
  periodRevenueCents: number;
  periodSales: number;
  previousPeriodRevenueCents: number;
  published: number;
  drafts: number;
  views: number;
  avgRating: number;
  conversionRate: number;
  series: RevenuePointDto[];
  topProducts: TopProductDto[];
};

export type SellerOrderDto = {
  id: string;
  title: string;
  slug: string;
  priceCents: number;
  listPriceCents: number;
  receiptNumber: string;
  paidAt: string;
  buyer: BuyerDto;
};

export type ErrorDto = {
  error: string;
  ownedIds?: string[];
};

export type RecommendationDto = {
  reason: string;
  product: ProductDto;
};

export type PriceDto = {
  listCents: number;
  finalCents: number;
  discountPercent: number;
  isFree: boolean;
  discountEndsAt: string | null;
};

export type ChatTurnDto = {
  role: "user" | "assistant";
  content: string;
};

export type FileDto = {
  name: string;
  size: number;
};

export type ScreenshotDto = {
  key: string;
  url: string;
};

export type ViewerDto = {
  owned: boolean;
  wishlisted: boolean;
  reviewed: boolean;
  isSeller: boolean;
};

export type ReviewProductDto = {
  title: string;
  slug: string;
};

export type HistoryItemDto = {
  productId: string;
  title: string;
  priceCents: number;
};

export type BuyerDto = {
  name: string | null;
  email: string | null;
  avatarUrl?: string | null;
};

export type ReceiptItemDto = {
  productId: string;
  title: string;
  priceCents: number;
  slug: string;
  seller: string;
  listPriceCents: number;
  thumbnailUrl: string | null;
  category: CategoryDto | null;
};

export type TopProductDto = {
  id: string;
  slug: string;
  title: string;
  views: number;
  rating: number;
  ratingCount: number;
  sales: number;
  revenueCents: number;
};

export type Product = ProductDto;

export type ProductDetail = ProductDetailDto;

export type Price = PriceDto;

export type Profile = ProfileDto;

export type Category = CategoryDto;

export type OrderReceipt = OrderReceiptDto;

export type ListingDraft = ListingDraftDto;

export type CartItem = Pick<
  Product,
  "id" | "slug" | "title" | "price" | "thumbnailUrl" | "category" | "seller"
>;

export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export type PendingSellerOrderDto = {
  orderId: string;
  receiptNumber: string;
  title: string;
  priceCents: number;
  buyerName: string | null;
  buyerEmail: string | null;
  buyerConfirmedAt: string | null;
  paymentProofKey: string | null;
};

export type DisputeReportDto = {
  id: string;
  orderId: string;
  receiptNumber: string;
  type: string;
  reason: string | null;
  reportedUser: { id: string; name: string | null; email: string | null };
  createdAt: string;
  resolvedAt: string | null;
  resolution: string | null;
};

export type AdminUserDto = {
  id: string;
  name: string | null;
  email: string | null;
  banType: string | null;
  bannedAt: string | null;
  banReason: string | null;
  createdAt: string;
};

export type AdminOrderDto = {
  id: string;
  receiptNumber: string;
  status: string;
  totalCents: number;
  buyerId: string;
  buyerName: string | null;
  buyerEmail: string | null;
  createdAt: string;
  paidAt: string | null;
  paymentProofKey: string | null;
};
