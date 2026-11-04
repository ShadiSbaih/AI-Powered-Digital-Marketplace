import { Controller, Get, NotFoundException, Param, Res } from "@nestjs/common";

import type { Response } from "express";
import { isPublicMediaKey, StorageService } from "./storage.service.js";
@Controller("media")
export class StorageController {
  constructor(private readonly storage: StorageService) {}
  @Get("*key")
  async media(
    @Param("key") parts: string | string[],
    @Res() response: Response,
  ): Promise<void> {
    const key = Array.isArray(parts) ? parts.join("/") : parts;
    if (!isPublicMediaKey(key)) throw new NotFoundException();
    response
      .set("Cache-Control", "private, max-age=1800")
      .redirect(302, await this.storage.signedMediaUrl(key));
  }
}
