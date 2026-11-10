import { createDataSource, syncSchema } from "./data-source.js";

// Dropping the public schema is destructive, so it must be enabled explicitly
// in the development environment (backend/.env) and never in production.
if (process.env.NODE_ENV === "production")
  throw new Error("db:reset is disabled when NODE_ENV=production.");
if (process.env.ALLOW_DB_RESET !== "true")
  throw new Error(
    "db:reset drops every marketplace table. Set ALLOW_DB_RESET=true in backend/.env for a disposable development database to continue.",
  );

const source = createDataSource(process.env.DATABASE_URL, false);
try {
  await source.initialize();
  await syncSchema(source, true);
  console.log("Development marketplace schema reset.");
} finally {
  if (source.isInitialized) await source.destroy();
}
