import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "@jest/globals";
import request from "supertest";
import Stripe from "stripe";
import { spawn, type ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DataSource, EntitySchema } from "typeorm";
import { createDataSource } from "../src/database/data-source.js";
import {
  Profile,
  Product,
  Category,
  Order,
  OrderItem,
} from "../src/database/entities.js";
import { resetDatabase } from "./fixtures.js";
const FREE_PRODUCT = "00000000-0000-4000-8000-000000000001";
const PAID_PRODUCT = "00000000-0000-4000-8000-000000000002";
const TEST_SECRET = "whsec_facet_test";
describe("marketplace HTTP and PostgreSQL", () => {
  const harness = { source: createDataSource(process.env.TEST_DATABASE_URL) };
  let child: ChildProcess;
  let baseUrl: string;
  let rootUrl: string;
  const buyer = { Authorization: "Bearer buyer-token" };
  const seller = { Authorization: "Bearer seller-token" };
  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL)
      throw new Error("Use npm run test:integration from the repository root.");
    child = spawn(
      process.execPath,
      [
        fileURLToPath(
          new URL("../dist-test/test/integration-server.js", import.meta.url),
        ),
      ],
      { env: process.env, stdio: ["ignore", "inherit", "inherit", "ipc"] },
    );
    baseUrl = await new Promise<string>((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", (code) =>
        reject(new Error(`Test API exited: ${code}`)),
      );
      child.on("message", (message: { port?: number; rootPort?: number }) => {
        if (message.port) {
          rootUrl = `http://127.0.0.1:${message.rootPort}`;
          resolve(`http://127.0.0.1:${message.port}`);
        }
      });
    });
    await harness.source.initialize();
  });
  beforeEach(async () => {
    await resetDatabase(harness.source);
  });
  afterAll(async () => {
    if (harness.source.isInitialized) await harness.source.destroy();
    if (child?.connected) {
      const closed = new Promise<void>((resolve) =>
        child.once("exit", () => resolve()),
      );
      child.disconnect();
      await closed;
    }
  });
  const server = () => baseUrl;
  it("boots the production module and limits anonymous AI requests", async () => {
    await request(rootUrl).get("/api/health").expect(200);
    for (let i = 0; i < 10; i++)
      await request(rootUrl)
        .post("/api/ai/assistant")
        .send({ message: "React starter" })
        .expect(200);
    await request(rootUrl)
      .post("/api/ai/assistant")
      .send({ message: "React starter" })
      .expect(429);
  });
  it("archives products referenced by pending orders and preserves reporting", async () => {
    await request(server())
      .post("/api/checkout")
      .set(buyer)
      .send({ productIds: [PAID_PRODUCT] })
      .expect(201);
    await request(server())
      .delete(`/api/seller/products/${PAID_PRODUCT}`)
      .set(seller)
      .expect(200)
      .expect((response) => expect(response.body.archived).toBe(true));
    await request(server())
      .get("/api/seller/stats?days=7")
      .set(seller)
      .expect(200)
      .expect((response) => expect(response.body.series).toHaveLength(7));
    await request(server()).get("/api/media/files/private.zip").expect(404);
  });
  it("creates marketplace profiles from verified identities", async () => {
    await harness.source.getRepository(Profile).delete({ id: "other" });
    await request(server())
      .get("/api/me")
      .set({ Authorization: "Bearer other-token" })
      .expect(200)
      .expect((response) =>
        expect(response.body.email).toBe("other@example.test"),
      );
  });
  it("keeps marketplace profile edits across authentication", async () => {
    await request(server())
      .patch("/api/me")
      .set(buyer)
      .send({ name: "My edited name" })
      .expect(200);
    await request(server())
      .get("/api/me")
      .set(buyer)
      .expect(200)
      .expect((response) => expect(response.body.name).toBe("My edited name"));
  });
  it("searches the synchronized catalog and applies price filters", async () => {
    const res = await request(server())
      .get("/api/products?q=TypeScript&maxPrice=0")
      .expect(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].id).toBe(FREE_PRODUCT);
    await request(server()).get("/api/products?limit=999").expect(400);
  });
  it("preserves entity data on synchronization and enforces relationships", async () => {
    await harness.source.synchronize();
    const categories = harness.source.getRepository(Category);
    const products = harness.source.getRepository(Product);
    const category = await categories.findOneByOrFail({
      slug: "code-templates",
    });
    await expect(
      categories.insert({ slug: category.slug, name: "Duplicate" }),
    ).rejects.toThrow();
    await expect(
      products.insert({
        seller_id: "missing-seller",
        slug: "invalid-seller",
        title: "Invalid seller",
      }),
    ).rejects.toThrow();
    await categories.delete({ id: category.id });
    expect(
      (await products.findOneByOrFail({ id: FREE_PRODUCT })).category_id,
    ).toBeNull();
    await request(server())
      .post("/api/checkout")
      .set(buyer)
      .send({ productIds: [PAID_PRODUCT] })
      .expect(201);
    await expect(products.delete({ id: PAID_PRODUCT })).rejects.toThrow();
  });
  it("paginates search results and sees product edits immediately", async () => {
    const first = await request(server())
      .get("/api/products?q=starter&limit=1&page=1")
      .expect(200);
    const second = await request(server())
      .get("/api/products?q=starter&limit=1&page=2")
      .expect(200);
    expect(first.body.total).toBe(2);
    expect(second.body.total).toBe(2);
    expect(first.body.items[0].id).not.toBe(second.body.items[0].id);
    await harness.source
      .getRepository(Product)
      .update({ id: FREE_PRODUCT }, { title: "Freshly edited product" });
    const updated = await request(server())
      .get("/api/products?q=freshly")
      .expect(200);
    expect(updated.body.items.map((item: { id: string }) => item.id)).toEqual([
      FREE_PRODUCT,
    ]);
  });
  it("enforces authentication, seller authorization and DTO validation", async () => {
    await request(server()).get("/api/me").expect(401);
    await request(server()).get("/api/seller/products").set(buyer).expect(403);
    await request(server())
      .patch("/api/me")
      .set(buyer)
      .send({ becomeSeller: "true" })
      .expect(400);
    await request(server())
      .post("/api/checkout")
      .set(buyer)
      .send({ productIds: ["bad"] })
      .expect(400);
    await request(server())
      .post(`/api/checkout/${PAID_PRODUCT}/confirm`)
      .set(buyer)
      .send({ sessionId: "cs_invalid-character!" })
      .expect(400);
  });
  it("isolates wishlists and product viewer data by identity", async () => {
    await request(server())
      .put(`/api/wishlist/${FREE_PRODUCT}`)
      .set(buyer)
      .expect(204);
    const own = await request(server())
      .get("/api/products/free-starter")
      .set(buyer)
      .expect(200);
    const other = await request(server())
      .get("/api/products/free-starter")
      .set({ Authorization: "Bearer other-token" })
      .expect(200);
    expect(own.body.viewer.wishlisted).toBe(true);
    expect(other.body.viewer.wishlisted).toBe(false);
  });
  it("claims a free product once under concurrent requests and authorizes downloads", async () => {
    await request(server())
      .post(`/api/downloads/${FREE_PRODUCT}`)
      .set(buyer)
      .expect(403);
    const results = await Promise.all(
      [1, 2].map(() =>
        request(server())
          .post(`/api/products/${FREE_PRODUCT}/claim`)
          .set(buyer),
      ),
    );
    expect(results.every((result) => result.status === 201)).toBe(true);
    expect(
      await harness.source.getRepository(Order).countBy({ status: "paid" }),
    ).toBe(1);
    const product = await harness.source
      .getRepository(Product)
      .findOneByOrFail({ id: FREE_PRODUCT });
    expect(product.sales_count).toBe(1);
    await request(server())
      .post(`/api/downloads/${FREE_PRODUCT}`)
      .set(buyer)
      .expect(200);
    await request(server())
      .post(`/api/downloads/${FREE_PRODUCT}`)
      .set({ Authorization: "Bearer other-token" })
      .expect(403);
    await request(server())
      .get("/api/library")
      .set(buyer)
      .expect(200)
      .expect((response) => expect(response.body[0].id).toBe(FREE_PRODUCT));
  });
  it("reprices on the server, reuses pending carts and protects receipts", async () => {
    const first = await request(server())
      .post("/api/checkout")
      .set(buyer)
      .send({ productIds: [PAID_PRODUCT] })
      .expect(201);
    const again = await request(server())
      .post("/api/checkout")
      .set(buyer)
      .send({ productIds: [PAID_PRODUCT] })
      .expect(201);
    expect(first.body.totalCents).toBe(1234);
    expect(again.body.orderId).toBe(first.body.orderId);
    await request(server())
      .get(`/api/orders/${first.body.orderId}`)
      .set({ Authorization: "Bearer other-token" })
      .expect(404);
  });
  it("rolls back order creation when fulfillment cannot update a product", async () => {
    await harness.source
      .getRepository(Product)
      .update({ id: FREE_PRODUCT }, { sales_count: 2147483647 });
    await request(server())
      .post("/api/checkout")
      .set(buyer)
      .send({ productIds: [FREE_PRODUCT] })
      .expect(500);
    expect(await harness.source.getRepository(Order).count()).toBe(0);
    expect(await harness.source.getRepository(OrderItem).count()).toBe(0);
  });
  it("accepts signed raw webhook bodies and fulfills repeated callbacks once", async () => {
    const order = await request(server())
      .post("/api/checkout")
      .set(buyer)
      .send({ productIds: [PAID_PRODUCT] })
      .expect(201);
    const session = {
      id: "cs_test_fixture",
      metadata: { orderId: order.body.orderId },
      payment_status: "paid",
      currency: "usd",
      amount_total: 1234,
      payment_intent: null,
    } as unknown as Stripe.Checkout.Session;
    await new Promise<void>((resolve) => {
      const id = "session-fixture";
      const done = (message: { requestId?: string }) => {
        if (message.requestId === id) {
          child.off("message", done);
          resolve();
        }
      };
      child.on("message", done);
      child.send({ session, requestId: id });
    });
    const stripe = new Stripe("sk_test_fixture");
    const payload = JSON.stringify({
      id: "evt_fixture",
      type: "checkout.session.completed",
      data: { object: { id: session.id } },
    });
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: TEST_SECRET,
    });
    try {
      for (let i = 0; i < 2; i++)
        await request(server())
          .post("/api/webhooks/stripe")
          .set("Content-Type", "application/json")
          .set("stripe-signature", signature)
          .send(payload)
          .expect(200);
      await request(server())
        .post("/api/webhooks/stripe")
        .set("Content-Type", "application/json")
        .set("stripe-signature", signature)
        .send(payload + " ")
        .expect(400);
      const row = await harness.source
        .getRepository(Product)
        .findOneByOrFail({ id: PAID_PRODUCT });
      expect(row.sales_count).toBe(1);
    } finally {
      /* The fixture server owns provider doubles. */
    }
  });
  it("publishes multipart listings, transforms arrays and validates dates", async () => {
    const res = await request(server())
      .post("/api/seller/products")
      .set(seller)
      .field("title", "Uploaded TypeScript Kit")
      .field("priceCents", "2000")
      .field("features", '["Typed source"]')
      .field("tags", '["typescript"]')
      .field("status", "published")
      .attach("file", Buffer.from("fixture"), {
        filename: "kit.zip",
        contentType: "application/zip",
      })
      .expect(201);
    expect(res.body.price.finalCents).toBe(2000);
    expect(res.body.features).toEqual(["Typed source"]);
    await request(server())
      .patch(`/api/seller/products/${res.body.id}`)
      .set(seller)
      .field("discountEndsAt", "not-a-date")
      .expect(400);
    await request(server())
      .get(`/api/seller/products/${res.body.id}`)
      .set({ Authorization: "Bearer other-token" })
      .expect(403);
  });
  it("requires ownership for reviews and provides AI fallback", async () => {
    await request(server())
      .post(`/api/products/${FREE_PRODUCT}/reviews`)
      .set(buyer)
      .send({ rating: 5 })
      .expect(403);
    await request(server())
      .post(`/api/products/${FREE_PRODUCT}/claim`)
      .set(buyer)
      .expect(201);
    await request(server())
      .post(`/api/products/${FREE_PRODUCT}/reviews`)
      .set(buyer)
      .send({ rating: 5, title: "Useful", body: "Typed source works." })
      .expect(201);
    await request(server())
      .post(`/api/products/${FREE_PRODUCT}/reviews`)
      .set(buyer)
      .send({ rating: 3, title: "Updated", body: "Updated review." })
      .expect(201);
    const reviews = await request(server())
      .get(`/api/products/${FREE_PRODUCT}/reviews`)
      .expect(200);
    expect(reviews.body).toHaveLength(1);
    expect(reviews.body[0].rating).toBe(3);
    const detail = await request(server())
      .get("/api/products/free-starter")
      .expect(200);
    expect(detail.body.rating).toBe(3);
    expect(detail.body.ratingCount).toBe(1);
    await request(server())
      .post("/api/ai/assistant")
      .send({ message: "A free TypeScript React starter" })
      .expect(200)
      .expect((response) => expect(response.body.source).toBe("heuristic"));
    await request(server())
      .post("/api/ai/listing")
      .set(seller)
      .field("name", "React starter")
      .expect(200)
      .expect((response) => expect(response.body.source).toBe("heuristic"));
  });
  it("seeds fixture products without duplicating them on a second run", async () => {
    async function seed(iteration: number) {
      const requestId = "seed-" + iteration;
      const result = await new Promise<{ ok: boolean; error?: string }>(
        (resolve) => {
          const done = (message: {
            requestId?: string;
            ok: boolean;
            error?: string;
          }) => {
            if (message.requestId === requestId) {
              child.off("message", done);
              resolve(message);
            }
          };
          child.on("message", done);
          child.send({ requestId, seed: true });
        },
      );
      expect(result).toEqual({ requestId, ok: true });
    }
    await seed(1);
    const count = await harness.source.getRepository(Product).count();
    expect(count).toBeGreaterThan(2);
    await seed(2);
    expect(await harness.source.getRepository(Product).count()).toBe(count);
  });
  it("resets the marketplace schema without touching managed identity data", async () => {
    const managedIdentity = new EntitySchema({
      name: "ManagedIdentityFixture",
      tableName: "user",
      schema: "neon_auth",
      columns: {
        id: { type: "text", primary: true },
        email: { type: "text", nullable: true },
        name: { type: "text", nullable: true },
        image: { type: "text", nullable: true },
      },
    });
    const runner = harness.source.createQueryRunner();
    await runner.createSchema("neon_auth", true);
    await runner.release();
    const identitySource = new DataSource({
      type: "postgres",
      url: process.env.TEST_DATABASE_URL!,
      schema: "neon_auth",
      entities: [managedIdentity],
      synchronize: true,
    });
    const resetSource = createDataSource(process.env.TEST_DATABASE_URL, false);
    try {
      await identitySource.initialize();
      await identitySource
        .getRepository(managedIdentity)
        .save({ id: "identity-fixture", name: "Still here" });
      await resetSource.initialize();
      await resetSource.synchronize(true);
      const identity = await identitySource
        .getRepository(managedIdentity)
        .findOneBy({ id: "identity-fixture" });
      expect(identity?.name).toBe("Still here");
      expect(await resetSource.getRepository(Product).count()).toBe(0);
    } finally {
      if (resetSource.isInitialized) await resetSource.destroy();
      if (identitySource.isInitialized) await identitySource.destroy();
    }
  });
});
