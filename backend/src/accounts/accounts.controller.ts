import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "../auth/auth.guard.js";
import { CurrentUser, type AuthUser } from "../common/auth-user.js";
import { AccountsService } from "./accounts.service.js";
import { UpdateProfileDto, CreateReviewDto } from "./accounts.dto.js";

@UseGuards(AuthGuard)
@Controller()
export class AccountsController {
  constructor(private readonly service: AccountsService) {}
  @Get("me") profile(@CurrentUser() user: AuthUser) {
    return this.service.profile(user.id);
  }
  @Patch("me") update(
    @CurrentUser() user: AuthUser,
    @Body() body: UpdateProfileDto,
  ) {
    return this.service.update(user.id, body);
  }
  @Get("wishlist") wishlist(@CurrentUser() user: AuthUser) {
    return this.service.wishlist(user.id);
  }
  @Put("wishlist/:productId") @HttpCode(204) save(
    @CurrentUser() user: AuthUser,
    @Param("productId", ParseUUIDPipe) id: string,
  ) {
    return this.service.saveWishlist(user.id, id);
  }
  @Delete("wishlist/:productId") @HttpCode(204) remove(
    @CurrentUser() user: AuthUser,
    @Param("productId", ParseUUIDPipe) id: string,
  ) {
    return this.service.removeWishlist(user.id, id);
  }
  @Post("products/:id/reviews") review(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: CreateReviewDto,
  ) {
    return this.service.review(user.id, id, body);
  }
}
