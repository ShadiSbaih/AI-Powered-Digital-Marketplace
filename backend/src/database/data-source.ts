import "reflect-metadata";
import "dotenv/config";
import { DataSource } from "typeorm";
import { entities, NeonUser } from "./entities.js";
import { migrations } from "./migrations/index.js";
import { installSearchSupport } from "./search-support.js";

export const createDataSource = (
  url = process.env.DATABASE_URL,
  includeIdentity = true,
) => {
  if (!url)
    throw new Error(
      "DATABASE_URL is required. Use a development database or Neon branch.",
    );
  return new DataSource({
    type: "postgres",
    url,
    schema: "public",
    entities: includeIdentity ? [...entities, NeonUser] : entities,
    migrations,
    synchronize: false,
  });
};

/**
 * Entity-driven schema for disposable development and test databases only.
 * Deployed databases are managed with `npm run db:migrate` instead.
 */
export async function syncSchema(
  source: DataSource,
  dropBeforeSync = false,
): Promise<void> {
  await source.synchronize(dropBeforeSync);
  await installSearchSupport(source);
}
