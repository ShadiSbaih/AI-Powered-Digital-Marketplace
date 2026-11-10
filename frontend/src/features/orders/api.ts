import { request } from "../../lib/api";
import type {
  CheckoutResultDto,
  LibraryItemDto,
  OrderHistoryDto,
  OrderReceiptDto,
  PaymentConfigDto,
  PaymentResultDto,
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
  claim: (id: string) =>
    request<PaymentResultDto>("POST", `/products/${id}/claim`),
  history: () => request<OrderHistoryDto[]>("GET", "/orders"),
  receipt: (id: string) => request<OrderReceiptDto>("GET", `/orders/${id}`),
  library: () => request<LibraryItemDto[]>("GET", "/library"),
  download: (id: string) => request<UrlDto>("POST", `/downloads/${id}`),
};
