import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from "@nestjs/common";

import { CurrentUser, type AuthUser } from "../common/auth-user.js";
import { OptionalAuthGuard } from "../auth/auth.guard.js";
import { CatalogQueryDto } from "./catalog.dto.js";
import { CatalogService } from "./catalog.service.js";

@Controller()
export class CatalogController {
  constructor(private readonly service: CatalogService) {}
  @Get("categories") categories() {
    return this.service.categories();
  }
  @Get("stats") stats() {
    return this.service.stats();
  }
  @Get("products")
  @UseGuards(OptionalAuthGuard)
  list(@Query() query: CatalogQueryDto, @CurrentUser() user?: AuthUser) {
    return this.service.list(query, user?.id);
  }
  @Get("products/:slug")
  @UseGuards(OptionalAuthGuard)
  detail(@Param("slug") slug: string, @CurrentUser() user?: AuthUser) {
    return this.service.detail(slug, user?.id);
  }
  @Get("products/:id/reviews") reviews(@Param("id", ParseUUIDPipe) id: string) {
    return this.service.reviews(id);
  }
  @Get("sellers/:id") seller(@Param("id") id: string) {
    return this.service.seller(id);
  }
}
