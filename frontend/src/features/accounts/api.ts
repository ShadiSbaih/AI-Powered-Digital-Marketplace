import { request } from "../../lib/api";
import type {
  CreateReviewDto,
  OkDto,
  ProductDto,
  ProfileDto,
  UpdateProfileDto,
} from "../../lib/types";
export const accountsApi = {
  me: () => request<ProfileDto>("GET", "/me"),
  update: (body: UpdateProfileDto) =>
    request<ProfileDto>("PATCH", "/me", { body }),
  wishlist: () => request<ProductDto[]>("GET", "/wishlist"),
  save: (id: string) => request<void>("PUT", `/wishlist/${id}`),
  remove: (id: string) => request<void>("DELETE", `/wishlist/${id}`),
  review: (id: string, body: CreateReviewDto) =>
    request<OkDto>("POST", `/products/${id}/reviews`, { body }),
};
