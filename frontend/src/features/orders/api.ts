import { request } from "../../lib/api";
import type {
  CheckoutResultDto,
  LibraryItemDto,
  OrderHistoryDto,
  OrderReceiptDto,
  PaymentConfigDto,
  PaymentResultDto,
  PendingSellerOrderDto,
  UrlDto,
} from "../../lib/types";

export const ordersApi = {
  configuration: () => request<PaymentConfigDto>("GET", "/payments/config"),
  checkout: (productIds: string[]) =>
    request<CheckoutResultDto>("POST", "/checkout", {
      body: { productIds },
    }),
  start: (id: string) =>
    request<PaymentResultDto>("POST", `/checkout/${id}/stripe`),
  confirm: (id: string, sessionId: string) =>
    request<PaymentResultDto>("POST", `/checkout/${id}/confirm`, {
      body: { sessionId },
    }),
  whatsappLink: (id: string) =>
    request<{ whatsappUrl?: string; status?: "paid"; orderId?: string }>(
      "POST",
      `/checkout/${id}/whatsapp`,
    ),
  submitProof: (id: string, proofKey: string) =>
    request<{ ok: boolean }>("POST", `/checkout/${id}/proof`, {
      body: { proofKey },
    }),
  claim: (id: string) =>
    request<PaymentResultDto>("POST", `/products/${id}/claim`),
  history: () => request<OrderHistoryDto[]>("GET", "/orders"),
  receipt: (id: string) => request<OrderReceiptDto>("GET", `/orders/${id}`),
  library: () => request<LibraryItemDto[]>("GET", "/library"),
  download: (id: string) => request<UrlDto>("POST", `/downloads/${id}`),
  pendingOrders: () =>
    request<PendingSellerOrderDto[]>("GET", "/seller/pending-orders"),
  sellerConfirm: (orderId: string) =>
    request<{ ok: boolean }>("POST", `/seller/orders/${orderId}/confirm`),
};
