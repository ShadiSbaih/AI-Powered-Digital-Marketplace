import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileFieldsInterceptor } from "@nestjs/platform-express";

import { AuthGuard } from "../auth/auth.guard.js";
import { SellerGuard } from "../auth/seller.guard.js";
import { CurrentUser, type AuthUser } from "../common/auth-user.js";
import { uploadOptions, type ProductUploads } from "../storage/upload.js";
import {
  CreateProductDto,
  PricingDto,
  SellerQueryDto,
  UpdateProductDto,
} from "./seller.dto.js";
import { SellerService } from "./seller.service.js";
const productUpload = () =>
  FileFieldsInterceptor(
    [
      { name: "file", maxCount: 1 },
      { name: "thumbnail", maxCount: 1 },
      { name: "screenshots", maxCount: 6 },
    ],
    uploadOptions,
  );

@UseGuards(AuthGuard, SellerGuard)
@Controller("seller")
export class SellerController {
  constructor(private readonly service: SellerService) {}
  @Get("products") list(@CurrentUser() user: AuthUser) {
    return this.service.list(user.id);
  }
  @Get("products/:id") detail(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.detail(id, user.id);
  }
  @Post("products")
  @UseInterceptors(productUpload())
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateProductDto,
    @UploadedFiles() files: ProductUploads,
  ) {
    return this.service.create(user.id, body, files);
  }
  @Patch("products/:id")
  @UseInterceptors(productUpload())
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() body: UpdateProductDto,
    @UploadedFiles() files: ProductUploads,
  ) {
    return this.service.update(id, user.id, body, files);
  }
  @Patch("products/:id/pricing")
  pricing(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() body: PricingDto,
  ) {
    return this.service.pricing(id, user.id, body);
  }
  @Delete("products/:id") remove(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.remove(id, user.id);
  }
  @Get("stats") stats(
    @CurrentUser() user: AuthUser,
    @Query() query: SellerQueryDto,
  ) {
    return this.service.stats(user.id, query.days);
  }
  @Get("orders") orders(
    @CurrentUser() user: AuthUser,
    @Query() query: SellerQueryDto,
  ) {
    return this.service.orders(user.id, query.limit);
  }
  @Get("reviews") reviews(@CurrentUser() user: AuthUser) {
    return this.service.reviews(user.id);
  }
}
