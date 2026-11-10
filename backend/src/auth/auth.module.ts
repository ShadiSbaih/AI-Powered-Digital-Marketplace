import { Module } from "@nestjs/common";
import { IdentityService } from "./identity.service.js";
import { ProfileSyncService } from "./profile-sync.service.js";
import { AuthGuard, OptionalAuthGuard } from "./auth.guard.js";
import { SellerGuard } from "./seller.guard.js";
import { AuthService } from "./auth.service.js";
import { IdentityProfileRepository } from "./identity-profile.repository.js";
@Module({
  providers: [
    IdentityService,
    IdentityProfileRepository,
    ProfileSyncService,
    AuthService,
    AuthGuard,
    OptionalAuthGuard,
    SellerGuard,
  ],
  exports: [AuthService, AuthGuard, OptionalAuthGuard, SellerGuard],
})
export class AuthModule {}
