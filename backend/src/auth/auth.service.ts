import { Injectable } from "@nestjs/common";
import { IdentityService } from "./identity.service.js";
import { ProfileSyncService } from "./profile-sync.service.js";
import type { AuthUser } from "../common/auth-user.js";
@Injectable()
export class AuthService {
  constructor(
    private readonly identity: IdentityService,
    private readonly profiles: ProfileSyncService,
  ) {}
  async authenticate(token: string): Promise<AuthUser> {
    const claims = await this.identity.verify(token);
    await this.profiles.ensure(claims);
    return {
      id: claims.sub,
      email: typeof claims.email === "string" ? claims.email : undefined,
    };
  }
}
