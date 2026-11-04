import { spawn } from "node:child_process";
import { testDatabase } from "./test-database.mjs";
const run = (args, options = {}) =>
  new Promise((done, reject) => {
    const child = spawn(process.execPath, args, {
      stdio: "inherit",
      ...options,
    });
    child.once("error", reject);
    child.once("exit", (code) => done(code ?? 1));
  });
if (
  (await run([
    "node_modules/typescript/bin/tsc",
    "-p",
    "backend/tsconfig.test.json",
    "--outDir",
    "backend/dist-test",
  ])) !== 0
)
  throw new Error("Test harness compilation failed.");
const database = await testDatabase();
try {
  process.exitCode = await run(
    [
      "--experimental-vm-modules",
      "../node_modules/jest/bin/jest.js",
      "--config",
      "jest.integration.config.cjs",
      "--runInBand",
    ],
    {
      cwd: new URL("../backend/", import.meta.url),
      env: { ...process.env, TEST_DATABASE_URL: database.url },
    },
  );
} finally {
  await database.stop();
}
