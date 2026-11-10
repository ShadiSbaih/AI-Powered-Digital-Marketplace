import { createDataSource } from "./data-source.js";

const source = createDataSource(process.env.DATABASE_URL, false);
try {
  await source.initialize();
  const applied = await source.runMigrations({ transaction: "all" });
  console.log(
    applied.length
      ? `Applied ${applied.map((migration) => migration.name).join(", ")}.`
      : "Database schema is up to date.",
  );
} finally {
  if (source.isInitialized) await source.destroy();
}
