import type { DataSource } from "typeorm";
import {
  Profile,
  Category,
  Product,
  WishlistItem,
  Order,
  OrderItem,
  Review,
  DownloadEvent,
} from "../src/database/entities.js";
const FREE_PRODUCT = "00000000-0000-4000-8000-000000000001";
const PAID_PRODUCT = "00000000-0000-4000-8000-000000000002";
export async function resetDatabase(source: DataSource): Promise<void> {
  for (const entity of [
    DownloadEvent,
    Review,
    OrderItem,
    Order,
    WishlistItem,
    Product,
    Category,
    Profile,
  ])
    await source.getRepository(entity).deleteAll();
  await source.getRepository(Profile).insert([
    {
      id: "seller",
      email: "seller@example.test",
      name: "Seller",
      is_seller: true,
      store_name: "Fixture Studio",
    },
    { id: "buyer", email: "buyer@example.test", name: "Buyer" },
    { id: "other", email: "other@example.test", name: "Other buyer" },
  ]);
  const categories = source.getRepository(Category);
  await categories.insert({
    slug: "code-templates",
    name: "Code Templates",
    description: "TypeScript starter kits",
  });
  const category = await categories.findOneByOrFail({ slug: "code-templates" });
  for (const [id, title, price] of [
    [FREE_PRODUCT, "Free TypeScript Starter", 0],
    [PAID_PRODUCT, "Premium React Starter", 1234],
  ] as const)
    await source.getRepository(Product).insert({
      id,
      seller_id: "seller",
      category_id: category.id,
      slug: price ? "premium-starter" : "free-starter",
      title,
      tagline: "A useful starter",
      description: "A documented TypeScript starter",
      tags: ["typescript", "react"],
      features: ["Typed source"],
      price_cents: price,
      status: "published",
      file_key: `files/${id}/starter.zip`,
      file_name: "starter.zip",
      file_size: 100,
    });
}
