import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
@Injectable()
export class IdentityService {
  private readonly issuer: string;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  constructor(config: ConfigService) {
    const configured = config.getOrThrow<string>("NEON_AUTH_URL");
    const url = configured.endsWith("/") ? configured.slice(0, -1) : configured;
    // Neon Auth publishes keys at `<Auth URL>/.well-known/jwks.json` (the URL may
    // include a path such as /neondb/auth) and signs tokens with the URL's origin as issuer.
    this.issuer = config.get<string>("NEON_AUTH_ISSUER") || new URL(url).origin;
    this.jwks = createRemoteJWKSet(
      new URL(
        config.get<string>("NEON_AUTH_JWKS_URL") ||
          `${url}/.well-known/jwks.json`,
      ),
    );
  }
  async verify(token: string): Promise<JWTPayload & { sub: string }> {
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.issuer,
      });
      if (!payload.sub) throw new Error("Missing subject");
      return { ...payload, sub: payload.sub };
    } catch {
      throw new UnauthorizedException(
        "Your session has expired. Sign in again.",
      );
    }
  }
}
