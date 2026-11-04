import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
  type RawBodyRequest,
} from "@nestjs/common";
import type { Request } from "express";

import { AuthGuard } from "../auth/auth.guard.js";
import { CurrentUser, type AuthUser } from "../common/auth-user.js";
import { CheckoutDto, ConfirmPaymentDto } from "./orders.dto.js";
import { OrdersService } from "./orders.service.js";

@Controller()
export class OrdersController {
  constructor(private readonly service: OrdersService) {}
  @Get("payments/config")
  configuration() {
    return this.service.configuration();
  }
  @Post("webhooks/stripe")
  @HttpCode(200)
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers("stripe-signature") signature?: string,
  ) {
    return this.service.webhook(request.rawBody, signature);
  }
  @Post("checkout")
  @UseGuards(AuthGuard)
  checkout(@CurrentUser() user: AuthUser, @Body() body: CheckoutDto) {
    return this.service.checkout(user.id, body.productIds);
  }
  @Post("checkout/:orderId/stripe")
  @HttpCode(200)
  @UseGuards(AuthGuard)
  start(
    @CurrentUser() user: AuthUser,
    @Param("orderId", ParseUUIDPipe) id: string,
  ) {
    return this.service.start(id, user);
  }
  @Post("checkout/:orderId/confirm")
  @HttpCode(200)
  @UseGuards(AuthGuard)
  confirm(
    @CurrentUser() user: AuthUser,
    @Param("orderId", ParseUUIDPipe) id: string,
    @Body() body: ConfirmPaymentDto,
  ) {
    return this.service.confirm(id, user.id, body.sessionId);
  }
  @Post("products/:id/claim")
  @UseGuards(AuthGuard)
  claim(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.service.claim(user.id, id);
  }
  @Get("orders")
  @UseGuards(AuthGuard)
  history(@CurrentUser() user: AuthUser) {
    return this.service.history(user.id);
  }
  @Get("orders/:id")
  @UseGuards(AuthGuard)
  receipt(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.service.receipt(id, user.id);
  }
  @Get("library")
  @UseGuards(AuthGuard)
  library(@CurrentUser() user: AuthUser) {
    return this.service.library(user.id);
  }
  @Post("downloads/:productId")
  @HttpCode(200)
  @UseGuards(AuthGuard)
  download(
    @CurrentUser() user: AuthUser,
    @Param("productId", ParseUUIDPipe) id: string,
  ) {
    return this.service.download(id, user.id);
  }
}
