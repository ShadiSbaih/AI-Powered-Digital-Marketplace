import { request } from "../../lib/api";
import type {
  CatalogProductDetailDto,
  CategoryDto,
  MarketplaceStatsDto,
  ProductPageDto,
  ReviewDto,
  SellerDto,
  QueryParams,
} from "../../lib/types";
export const catalogApi = {
  categories: () => request<CategoryDto[]>("GET", "/categories"),
  stats: () => request<MarketplaceStatsDto>("GET", "/stats"),
  products: (params: QueryParams = {}) =>
    request<ProductPageDto>("GET", "/products", { params }),
  detail: (slug: string) =>
    request<CatalogProductDetailDto>(
      "GET",
      `/products/${encodeURIComponent(slug)}`,
    ),
  reviews: (id: string) =>
    request<ReviewDto[]>("GET", `/products/${id}/reviews`),
  seller: (id: string) =>
    request<SellerDto>("GET", `/sellers/${encodeURIComponent(id)}`),
};
