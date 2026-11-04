import "reflect-metadata";
import "dotenv/config";
import { DataSource } from "typeorm";
import { entities, NeonUser } from "./entities.js";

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
    synchronize: false,
  });
};
