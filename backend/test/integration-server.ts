import { createTestApp } from "./test-app.js";
import type Stripe from "stripe";
import { fileURLToPath } from "node:url";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { configureApp } from "../src/common/bootstrap.js";
if (!process.env.TEST_DATABASE_URL)
  throw new Error("TEST_DATABASE_URL is required.");
const harness = await createTestApp(process.env.TEST_DATABASE_URL);
// Boot the production module too, using only local fixtures and disabled external providers.
Object.assign(process.env, {
  DATABASE_URL: process.env.TEST_DATABASE_URL,
  NEON_AUTH_URL: "http://127.0.0.1:4100/test-auth",
  AWS_ENDPOINT_URL_S3: "http://127.0.0.1:4100/test-storage",
  AWS_ACCESS_KEY_ID: "fixture",
  AWS_SECRET_ACCESS_KEY: "fixture",
  STRIPE_SECRET_KEY: "",
  STRIPE_WEBHOOK_SECRET: "",
  GEMINI_API_KEY: "",
  CLIENT_ORIGIN: "http://127.0.0.1:5173",
});
const { AppModule } = await import("../src/app.module.js");
const production = await NestFactory.create(AppModule, new ExpressAdapter(), {
  rawBody: true,
  logger: false,
  abortOnError: false,
});
configureApp(production);
await production.listen(0, "127.0.0.1");
const rootAddress = production.getHttpServer().address() as { port: number };
const sessions = new Map<string, Stripe.Checkout.Session>();
harness.payments.session = async (id: string) => {
  const session = sessions.get(id);
  if (!session) throw new Error("Unknown test session.");
  return session;
};
process.on(
  "message",
  async (message: {
    session?: Stripe.Checkout.Session;
    requestId?: string;
    seed?: boolean;
  }) => {
    if (message.session) sessions.set(message.session.id, message.session);
    try {
      if (message.seed) {
        const { seedCatalog } = await import("../src/database/seed.js");
        await seedCatalog(
          harness.source,
          harness.storage,
          fileURLToPath(new URL("../../../frontend/public/", import.meta.url)),
        );
      }
      process.send?.({ requestId: message.requestId, ok: true });
    } catch (error) {
      process.send?.({
        requestId: message.requestId,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },
);
await harness.app.listen(0, "127.0.0.1");
const address = harness.app.getHttpServer().address() as { port: number };
process.send?.({ port: address.port, rootPort: rootAddress.port });
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await production.close();
  await harness.app.close();
  await harness.source.destroy();
  process.exit(0);
}
process.on("SIGTERM", () => void stop());
process.on("disconnect", () => void stop());
