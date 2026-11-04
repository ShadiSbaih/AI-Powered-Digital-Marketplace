import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import type { JWTPayload } from "jose";
import { Profile } from "../database/entities.js";
import { IdentityProfileRepository } from "./identity-profile.repository.js";

@Injectable()
export class ProfileSyncService {
  constructor(
    private readonly source: DataSource,
    private readonly identities: IdentityProfileRepository,
  ) {}
  async ensure(claims: JWTPayload & { sub: string }): Promise<void> {
    const repository = this.source.getRepository(Profile);
    // Marketplace profile edits belong to the account owner. Authentication only creates missing profiles.
    if (await repository.existsBy({ id: claims.sub })) return;
    const text = (value: unknown): string | null =>
      typeof value === "string" ? value : null;
    const identity = await this.identities.find(claims.sub);
    const email = identity?.email ?? text(claims.email);
    try {
      await repository.insert({
        id: claims.sub,
        email,
        name:
          identity?.name ??
          text(claims.name) ??
          email?.split("@")[0] ??
          "Member",
        avatar_url: identity?.image ?? text(claims.image),
        is_seller: false,
        store_name: null,
        bio: null,
      });
    } catch (error) {
      if (!(
        typeof error === "object" &&
        error !== null &&
        "driverError" in error &&
        (error.driverError as { code?: string }).code === "23505"
      ))
        throw error;
    }
  }
}
