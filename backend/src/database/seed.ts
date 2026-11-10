import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { ConfigService } from "@nestjs/config";
import type { DataSource } from "typeorm";
import { createDataSource, syncSchema } from "./data-source.js";
import catalog from "./fixtures/catalog.json" with { type: "json" };
import { Category, Profile, Product } from "./entities.js";
import { keys, StorageService } from "../storage/storage.service.js";

export async function seedCatalog(
  source: DataSource,
  storage: Pick<StorageService, "ensureBucket" | "putObject" | "deleteObjects">,
  assets = fileURLToPath(new URL("../../../frontend/public/", import.meta.url)),
): Promise<void> {
  await storage.ensureBucket();
  const archive = await readFile(`${assets}/mock/pollen-demo-download.zip`);
  const epoch = new Date("2026-01-01T12:00:00Z");
  await source.transaction(async (manager) => {
    for (const [index, category] of catalog.categories.entries()) {
      const repository = manager.getRepository(Category);
      if (!(await repository.existsBy({ slug: category.slug })))
        await repository.insert({ ...category, sort_order: index });
    }
    for (const seller of catalog.sellers) {
      const repository = manager.getRepository(Profile);
      if (!(await repository.existsBy({ id: seller.id })))
        await repository.insert({
          id: seller.id,
          name: seller.name,
          store_name: seller.name,
          bio: seller.bio,
          is_seller: true,
          email: `${seller.id}@example.test`,
          created_at: epoch,
          updated_at: epoch,
        });
    }
  });
  for (const product of catalog.products) {
    if (await source.getRepository(Product).existsBy({ id: product.id }))
      continue;
    const category = await source
      .getRepository(Category)
      .findOneByOrFail({ slug: product.category });
    const uploaded: string[] = [];
    try {
      const fileKey = keys.file(product.id, product.file.name);
      await storage.putObject(fileKey, archive, "application/zip");
      uploaded.push(fileKey);
      let thumbnail: string | null = null;
      if (product.thumbnailUrl) {
        thumbnail = keys.media(product.id, `${product.slug}.webp`);
        await storage.putObject(
          thumbnail,
          await readFile(`${assets}${product.thumbnailUrl}`),
          "image/webp",
        );
        uploaded.push(thumbnail);
      }
      await source.getRepository(Product).insert({
        id: product.id,
        seller_id: product.sellerId,
        category_id: category.id,
        slug: product.slug,
        title: product.title,
        tagline: product.tagline,
        description: product.description,
        features: product.features,
        tags: product.tags,
        target_audience: product.targetAudience,
        seo_title: product.seoTitle,
        seo_description: product.seoDescription,
        price_cents: product.priceCents,
        discount_percent: product.discountPercent,
        discount_ends_at: null,
        status: product.status,
        version: product.version,
        file_key: fileKey,
        file_name: product.file.name,
        file_size: archive.length,
        thumbnail_key: thumbnail,
        screenshot_keys: [],
        sales_count: 0,
        view_count: 0,
        rating_avg: 0,
        rating_count: 0,
        created_at: epoch,
        updated_at: epoch,
      });
    } catch (error) {
      await storage.deleteObjects(uploaded);
      throw error;
    }
  }
  console.log(
    `Seeded ${catalog.categories.length} categories, ${catalog.sellers.length} fixture sellers, and ${catalog.products.length} products. Sign in with a real Neon account to buy or open a store.`,
  );
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  const source = createDataSource();
  const storage = new StorageService(new ConfigService(process.env));
  try {
    await source.initialize();
    if (
      process.env.DB_SYNCHRONIZE === "true" &&
      process.env.NODE_ENV !== "production"
    )
      await syncSchema(source);
    await seedCatalog(source, storage);
  } finally {
    storage.onModuleDestroy();
    if (source.isInitialized) await source.destroy();
  }
}
