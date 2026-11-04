import { useQuery } from "@tanstack/react-query";
import { authClient } from "../../lib/auth";
import type { QueryParams } from "../../lib/types";
import { catalogApi } from "./api";
export function useViewerKey(): string {
  const session = authClient.useSession();
  return session.isPending
    ? "pending"
    : (session.data?.user?.id ?? "anonymous");
}
export function useCatalogProducts(params: QueryParams) {
  const viewer = useViewerKey();
  return useQuery({
    queryKey: ["products", params, viewer],
    queryFn: () => catalogApi.products(params),
    enabled: viewer !== "pending",
  });
}
export function useProductDetail(slug: string) {
  const viewer = useViewerKey();
  return useQuery({
    queryKey: ["product", slug, viewer],
    queryFn: () => catalogApi.detail(slug),
    enabled: Boolean(slug) && viewer !== "pending",
  });
}
