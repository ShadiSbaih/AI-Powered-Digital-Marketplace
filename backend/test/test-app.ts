import "reflect-metadata";
import {
  Global,
  Module,
  UnauthorizedException,
  type INestApplication,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { AccountsModule } from "../src/accounts/accounts.module.js";
import { CatalogModule } from "../src/catalog/catalog.module.js";
import { SellerModule } from "../src/seller/seller.module.js";
import { OrdersModule } from "../src/orders/orders.module.js";
import { AiModule } from "../src/ai/ai.module.js";
import { HealthController } from "../src/health.controller.js";
import { IdentityService } from "../src/auth/identity.service.js";
import { StorageService } from "../src/storage/storage.service.js";
import { PaymentsService } from "../src/payments/payments.service.js";
import type Stripe from "stripe";
import { GeminiService } from "../src/ai/gemini.service.js";
import { configureApp } from "../src/common/bootstrap.js";
import { createDataSource, syncSchema } from "../src/database/data-source.js";
import { resetDatabase } from "./fixtures.js";
import type { Request, Response } from "express";
import { readFile } from "node:fs/promises";
export const FREE_PRODUCT = "00000000-0000-4000-8000-000000000001";
export const PAID_PRODUCT = "00000000-0000-4000-8000-000000000002";
export const TEST_SECRET = "whsec_pollen_test";
export const testConfig = new ConfigService({
  NEON_AUTH_URL: "http://localhost:4000/test-auth",
  AWS_ENDPOINT_URL_S3: "http://localhost:4000/test-storage",
  AWS_ACCESS_KEY_ID: "fixture",
  AWS_SECRET_ACCESS_KEY: "fixture",
  STRIPE_SECRET_KEY: "sk_test_fixture",
  STRIPE_WEBHOOK_SECRET: TEST_SECRET,
  GEMINI_API_KEY: "",
  CLIENT_ORIGIN: "http://127.0.0.1:5173",
});
export interface TestHarness {
  app: INestApplication;
  source: DataSource;
  payments: PaymentsService;
  objects: Map<string, Buffer>;
  storage: Pick<StorageService, "ensureBucket" | "putObject" | "deleteObjects">;
}
export async function createTestApp(
  url: string,
  browser = false,
): Promise<TestHarness> {
  if (new URL(url).pathname !== "/pollen_test")
    throw new Error("Tests require a dedicated pollen_test database.");
  const source = createDataSource(url);
  await source.initialize();
  await syncSchema(source);
  @Global()
  @Module({
    providers: [
      { provide: DataSource, useValue: source },
      { provide: ConfigService, useValue: testConfig },
    ],
    exports: [DataSource, ConfigService],
  })
  class TestInfrastructure {}
  const objects = new Map<string, Buffer>();
  const storage = {
    ensureBucket: async () => {},
    putObject: async (key: string, buffer: Buffer) => {
      objects.set(key, buffer);
      return key;
    },
    deleteObjects: async (keys: (string | null | undefined)[]) => {
      keys.forEach((key) => {
        if (key) objects.delete(key);
      });
    },
    signedMediaUrl: async (key: string) =>
      `http://127.0.0.1:4100/__test/media/${encodeURIComponent(key)}`,
    signedDownloadUrl: async (key: string) =>
      `http://127.0.0.1:4100/__test/download/${encodeURIComponent(key)}`,
  };
  const payments = new PaymentsService(testConfig);
  const sessions = new Map<string, Stripe.Checkout.Session>();
  payments.createSession = async (order) => {
    const session = {
      id: `cs_test_${order.id}`,
      url: `http://127.0.0.1:4100/__test/checkout/${order.id}`,
      metadata: { orderId: order.id },
      client_reference_id: order.id,
      payment_status: "unpaid",
      currency: "usd",
      amount_total: order.total_cents,
      status: "open",
      payment_intent: null,
    } as unknown as Stripe.Checkout.Session;
    sessions.set(session.id, session);
    return session;
  };
  payments.session = async (id) => {
    const session = sessions.get(id);
    if (!session) throw new Error("Unknown fixture payment session.");
    return session;
  };
  const module = await Test.createTestingModule({
    imports: [
      TestInfrastructure,
      AccountsModule,
      CatalogModule,
      SellerModule,
      OrdersModule,
      AiModule,
    ],
    controllers: [HealthController],
  })
    .overrideProvider(IdentityService)
    .useValue({
      verify: async (token: string) => {
        const id = token.endsWith("-token") ? token.slice(0, -6) : token;
        if (!["seller", "buyer", "other"].includes(id))
          throw new UnauthorizedException();
        return { sub: id, email: `${id}@example.test` };
      },
    })
    .overrideProvider(StorageService)
    .useValue(storage)
    .overrideProvider(PaymentsService)
    .useValue(payments)
    .overrideProvider(GeminiService)
    .useValue({
      status: () => ({ enabled: false, model: null }),
      generateListing: async () => {
        throw new Error("Fixture AI failure");
      },
      recommendProducts: async () => {
        throw new Error("Fixture AI failure");
      },
    })
    .compile();
  const app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app);
  app.enableCors({ origin: "http://127.0.0.1:5173", credentials: true });
  if (browser) {
    const express = app.getHttpAdapter().getInstance();
    express.post(
      "/__test/reset",
      async (_request: Request, response: Response) => {
        await resetDatabase(source);
        objects.clear();
        response.json({ ok: true });
      },
    );
    express.get(
      "/__test/download/:key",
      async (_request: Request, response: Response) => {
        response.setHeader(
          "Content-Disposition",
          'attachment; filename="starter.zip"',
        );
        response
          .type("application/zip")
          .send(
            await readFile(
              new URL(
                "../../../frontend/public/mock/pollen-demo-download.zip",
                import.meta.url,
              ),
            ),
          );
      },
    );
    express.get(
      "/__test/media/:key",
      (request: Request, response: Response) => {
        const buffer = objects.get(String(request.params.key));
        if (!buffer) return response.status(404).end();
        return response.type("image/png").send(buffer);
      },
    );
  }
  await app.init();
  await resetDatabase(source);
  return { app, source, payments, objects, storage };
}
