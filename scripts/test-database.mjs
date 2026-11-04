import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { createServer } from "node:net";
import EmbeddedPostgres from "embedded-postgres";
export async function testDatabase() {
  const configured = process.env.TEST_DATABASE_URL;
  if (configured) {
    if (new URL(configured).pathname !== "/facet_test")
      throw new Error(
        "TEST_DATABASE_URL must identify the dedicated facet_test database.",
      );
    return { url: configured, stop: async () => {} };
  }
  const port = await new Promise((done, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(() => done(port));
    });
  });
  const directory = resolve(
    await mkdtemp(join(tmpdir(), "facet-postgres-test-")),
  );
  if (!directory.startsWith(resolve(tmpdir()) + sep))
    throw new Error("Unexpected test directory.");
  const postgres = new EmbeddedPostgres({
    databaseDir: directory,
    port,
    user: "postgres",
    password: "facet-test",
    persistent: false,
    createPostgresUser: false,
    onLog: () => {},
    onError: console.error,
  });
  try {
    await postgres.initialise();
    await postgres.start();
    await postgres.createDatabase("facet_test");
  } catch (error) {
    await postgres.stop().catch(() => {});
    throw error;
  }
  return {
    url: `postgresql://postgres:facet-test@127.0.0.1:${port}/facet_test`,
    stop: () => postgres.stop(),
  };
}
