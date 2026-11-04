import { createDataSource } from "./data-source.js";

const source = createDataSource(process.env.DATABASE_URL, false);
try {
  await source.initialize();
  await source.synchronize(true);
  console.log("Development marketplace schema reset.");
} finally {
  if (source.isInitialized) await source.destroy();
}
