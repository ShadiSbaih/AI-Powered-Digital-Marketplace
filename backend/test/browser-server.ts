import { createTestApp } from "./test-app.js";
if (!process.env.TEST_DATABASE_URL)
  throw new Error("Run browser tests with the root npm run test:e2e command.");
const harness = await createTestApp(process.env.TEST_DATABASE_URL, true);
await harness.app.listen(4100, "127.0.0.1");
async function stop() {
  await harness.app.close();
  if (harness.source.isInitialized) await harness.source.destroy();
  process.exit(0);
}
process.on("SIGTERM", () => void stop());
process.on("SIGINT", () => void stop());
