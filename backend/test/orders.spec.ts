import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type Stripe from "stripe";
import { ConfigService } from "@nestjs/config";
import { OrdersService } from "../src/orders/orders.service.js";
import { OrdersRepository } from "../src/orders/orders.repository.js";
import { PaymentsService } from "../src/payments/payments.service.js";
import { StorageService } from "../src/storage/storage.service.js";
import type { Order } from "../src/database/entities.js";
describe("payment fulfillment", () => {
  const repository = {
    byId: jest.fn<OrdersRepository["byId"]>(),
    markPaid: jest.fn<OrdersRepository["markPaid"]>(),
  };
  const service = new OrdersService(
    repository as unknown as OrdersRepository,
    {} as PaymentsService,
    {} as StorageService,
  );
  const session = (changes: Partial<Stripe.Checkout.Session> = {}) =>
    ({
      id: "cs_test_one",
      metadata: { orderId: "order" },
      payment_status: "paid",
      currency: "usd",
      amount_total: 1000,
      payment_intent: null,
      ...changes,
    }) as Stripe.Checkout.Session;
  beforeEach(() => {
    jest.clearAllMocks();
    repository.byId.mockResolvedValue({
      id: "order",
      status: "pending",
      payment_ref: "cs_test_one",
      total_cents: 1000,
    } as Order);
    repository.markPaid.mockResolvedValue(true);
  });
  it("does not fulfill unpaid sessions", async () => {
    expect(await service.fulfill(session({ payment_status: "unpaid" }))).toBe(
      false,
    );
    expect(repository.markPaid).not.toHaveBeenCalled();
  });
  it("rejects amount and currency mismatches", async () => {
    await expect(
      service.fulfill(session({ amount_total: 999 })),
    ).rejects.toThrow("amount");
    await expect(service.fulfill(session({ currency: "eur" }))).rejects.toThrow(
      "amount",
    );
    expect(repository.markPaid).not.toHaveBeenCalled();
  });
  it("does not replay a completed transition", async () => {
    repository.byId.mockResolvedValue({
      id: "order",
      status: "paid",
      total_cents: 1000,
    } as Order);
    expect(await service.fulfill(session())).toBe(true);
    expect(repository.markPaid).not.toHaveBeenCalled();
  });
  it("passes verified payment details to the transactional repository", async () => {
    await service.fulfill(session());
    expect(repository.markPaid).toHaveBeenCalledWith("order", {
      provider: "stripe",
      reference: "cs_test_one",
      last4: null,
    });
  });
  it("reports disabled paid checkout", async () => {
    const config = new ConfigService({
      STRIPE_SECRET_KEY: "",
      STRIPE_WEBHOOK_SECRET: "",
      CLIENT_ORIGIN: "http://localhost:5173",
    });
    const payments = new PaymentsService(config);
    expect(payments.configuration().provider).toBe("unavailable");
    await expect(payments.session("cs_test")).rejects.toThrow("unavailable");
  });
});
