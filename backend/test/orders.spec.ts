import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ConfigService } from "@nestjs/config";
import { OrdersService } from "../src/orders/orders.service.js";
import { OrdersRepository } from "../src/orders/orders.repository.js";
import { PaymentsService } from "../src/payments/payments.service.js";
import { StorageService } from "../src/storage/storage.service.js";
import type { Order } from "../src/database/entities.js";

describe("whatsapp payment flow", () => {
  const repository = {
    own: jest.fn<OrdersRepository["own"]>(),
    setBuyerConfirmed: jest.fn<OrdersRepository["setBuyerConfirmed"]>(),
    setSellerConfirmed: jest.fn<OrdersRepository["setSellerConfirmed"]>(),
    markPaid: jest.fn<OrdersRepository["markPaid"]>(),
  };
  const config = new ConfigService({
    WHATSAPP_PHONE: "1234567890",
    CLIENT_ORIGIN: "http://localhost:5173",
  });
  const payments = new PaymentsService(config);
  const service = new OrdersService(
    repository as unknown as OrdersRepository,
    payments,
    {} as StorageService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("reports whatsapp provider in payments configuration", () => {
    expect(payments.configuration().provider).toBe("whatsapp");
    expect(payments.configuration().whatsappPhone).toBe("1234567890");
  });

  it("generates correct WhatsApp link with receipt number and amount", async () => {
    repository.own.mockResolvedValue({
      id: "order_123",
      receipt_number: "FCT-2026-ABC",
      total_cents: 2500,
      status: "pending_buyer",
    } as Order);

    const result = await service.whatsappLink("order_123", "user_1");
    expect(result.whatsappUrl).toContain("wa.me/1234567890");
    expect(result.whatsappUrl).toContain("FCT-2026-ABC");
    expect(result.whatsappUrl).toContain("25.00");
  });

  it("submits buyer proof and updates status", async () => {
    repository.own.mockResolvedValue({
      id: "order_123",
      status: "pending_buyer",
    } as Order);

    const res = await service.submitProof("order_123", "user_1", "proof-123.jpg");
    expect(res.ok).toBe(true);
    expect(repository.setBuyerConfirmed).toHaveBeenCalledWith(
      "order_123",
      "proof-123.jpg",
    );
  });

  it("seller confirms payment", async () => {
    repository.setSellerConfirmed.mockResolvedValue(true);

    const res = await service.sellerConfirm("order_123", "seller_1");
    expect(res.ok).toBe(true);
    expect(repository.setSellerConfirmed).toHaveBeenCalledWith("order_123", "seller_1");
  });
});
