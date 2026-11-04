import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { StorageModule } from "../storage/storage.module.js";
import { SellerController } from "./seller.controller.js";
import { SellerRepository } from "./seller.repository.js";
import { SellerService } from "./seller.service.js";
@Module({
  imports: [AuthModule, StorageModule],
  controllers: [SellerController],
  providers: [SellerRepository, SellerService],
})
export class SellerModule {}
