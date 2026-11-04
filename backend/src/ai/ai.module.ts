import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { AiController } from "./ai.controller.js";
import { AiService } from "./ai.service.js";
import { GeminiService } from "./gemini.service.js";
@Module({
  imports: [AuthModule, CatalogModule],
  controllers: [AiController],
  providers: [AiService, GeminiService],
})
export class AiModule {}
