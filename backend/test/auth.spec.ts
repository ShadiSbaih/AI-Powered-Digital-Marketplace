import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import { createServer, type Server } from "node:http";
import { ConfigService } from "@nestjs/config";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { IdentityService } from "../src/auth/identity.service.js";
import { AuthService } from "../src/auth/auth.service.js";
import type { ProfileSyncService } from "../src/auth/profile-sync.service.js";
describe("Neon identity boundary", () => {
  let server: Server;
  let identity: IdentityService;
  let issuer: string;
  let pair: Awaited<ReturnType<typeof generateKeyPair>>;
  beforeAll(async () => {
    pair = await generateKeyPair("RS256");
    const key = {
      ...(await exportJWK(pair.publicKey)),
      kid: "fixture-key",
      use: "sig",
      alg: "RS256",
    };
    server = createServer((request, response) => {
      if (request.url !== "/.well-known/jwks.json") {
        response.statusCode = 404;
        response.end();
        return;
      }
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify({ keys: [key] }));
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const address = server.address() as { port: number };
    issuer = `http://127.0.0.1:${address.port}`;
    identity = new IdentityService(
      new ConfigService({ NEON_AUTH_URL: issuer }),
    );
  });
  afterAll(async () => {
    if (server)
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
  });
  const token = (options: { issuer?: string; expired?: boolean } = {}) =>
    new SignJWT({ email: "buyer@example.test" })
      .setProtectedHeader({ alg: "RS256", kid: "fixture-key" })
      .setSubject("buyer")
      .setIssuer(options.issuer ?? issuer)
      .setExpirationTime(options.expired ? 1 : "1h")
      .sign(pair.privateKey);
  it("accepts a signed token from the configured JWKS and issuer", async () => {
    expect((await identity.verify(await token())).sub).toBe("buyer");
  });
  it("pins a branch-specific issuer and supports explicit issuer overrides", async () => {
    const branch = `${issuer}/neondb/auth`;
    const service = new IdentityService(
      new ConfigService({ NEON_AUTH_URL: branch }),
    );
    expect((await service.verify(await token({ issuer: branch }))).sub).toBe(
      "buyer",
    );
    await expect(service.verify(await token())).rejects.toThrow("session");
    const legacy = new IdentityService(
      new ConfigService({ NEON_AUTH_URL: branch, NEON_AUTH_ISSUER: issuer }),
    );
    expect((await legacy.verify(await token())).sub).toBe("buyer");
  });
  it("rejects expired tokens and tokens from a different issuer", async () => {
    await expect(
      identity.verify(await token({ expired: true })),
    ).rejects.toThrow("session");
    await expect(
      identity.verify(await token({ issuer: "https://wrong.example" })),
    ).rejects.toThrow("session");
  });
  it("preserves profile database failures rather than converting them into expired sessions", async () => {
    const profiles = {
      ensure: async () => {
        throw new Error("profile database unavailable");
      },
    };
    const auth = new AuthService(
      identity,
      profiles as unknown as ProfileSyncService,
    );
    await expect(auth.authenticate(await token())).rejects.toThrow(
      "profile database unavailable",
    );
  });
});
