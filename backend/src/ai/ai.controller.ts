import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";

import { Throttle } from "@nestjs/throttler";
import { AuthGuard } from "../auth/auth.guard.js";
import { SellerGuard } from "../auth/seller.guard.js";
import { uploadOptions } from "../storage/upload.js";
import { AiService } from "./ai.service.js";
import { AssistantInputDto, ListingInputDto } from "./ai.dto.js";

@Controller("ai")
export class AiController {
  constructor(private readonly service: AiService) {}
  @Get("status") status() {
    return this.service.status();
  }
  @Post("listing")
  @HttpCode(200)
  @UseGuards(AuthGuard, SellerGuard)
  @UseInterceptors(FileInterceptor("file", uploadOptions))
  listing(
    @Body() body: ListingInputDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.listing(body, file);
  }
  @Post("assistant")
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  assistant(@Body() body: AssistantInputDto) {
    return this.service.assistant(body);
  }
}
