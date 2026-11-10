import { request } from "../../lib/api";
import type {
  DeleteProductDto,
  PricingDto,
  ProductDetailDto,
  ProductDto,
  ReviewDto,
  SellerOrderDto,
  SellerStatsDto,
} from "../../lib/types";
export const sellerApi = {
  products: () => request<ProductDto[]>("GET", "/seller/products"),
  detail: (id: string) =>
    request<ProductDetailDto>("GET", `/seller/products/${id}`),
  create: (form: FormData) =>
    request<ProductDetailDto>("POST", "/seller/products", { form }),
  update: (id: string, form: FormData) =>
    request<ProductDetailDto>("PATCH", `/seller/products/${id}`, {
      form,
    }),
  pricing: (id: string, body: PricingDto) =>
    request<ProductDetailDto>("PATCH", `/seller/products/${id}/pricing`, {
      body,
    }),
  remove: (id: string) =>
    request<DeleteProductDto>("DELETE", `/seller/products/${id}`),
  stats: (days: number) =>
    request<SellerStatsDto>("GET", "/seller/stats", {
      params: { days },
    }),
  orders: (limit: number) =>
    request<SellerOrderDto[]>("GET", "/seller/orders", {
      params: { limit },
    }),
  reviews: () => request<ReviewDto[]>("GET", "/seller/reviews"),
};
