import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { SellerGuard } from '../auth/seller.guard.js';
import { CurrentUser, type AuthUser } from '../common/auth-user.js';
import { CheckoutDto, SubmitProofDto } from './orders.dto.js';
import { OrdersService } from './orders.service.js';

@Controller()
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Get('payments/config')
  configuration() {
    return this.service.configuration();
  }

  @Post('checkout')
  @UseGuards(AuthGuard)
  checkout(@CurrentUser() user: AuthUser, @Body() body: CheckoutDto) {
    return this.service.checkout(user.id, body.productIds);
  }

  @Post('checkout/:orderId/whatsapp')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  whatsappLink(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) id: string,
  ) {
    return this.service.whatsappLink(id, user.id);
  }

  @Post('checkout/:orderId/proof')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  submitProof(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) id: string,
    @Body() body: SubmitProofDto,
  ) {
    return this.service.submitProof(id, user.id, body.proofKey);
  }

  @Post('products/:id/claim')
  @UseGuards(AuthGuard)
  claim(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.claim(user.id, id);
  }

  @Get('orders')
  @UseGuards(AuthGuard)
  history(@CurrentUser() user: AuthUser) {
    return this.service.history(user.id);
  }

  @Get('orders/:id')
  @UseGuards(AuthGuard)
  receipt(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.receipt(id, user.id);
  }

  @Get('library')
  @UseGuards(AuthGuard)
  library(@CurrentUser() user: AuthUser) {
    return this.service.library(user.id);
  }

  @Post('downloads/:productId')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  download(
    @CurrentUser() user: AuthUser,
    @Param('productId', ParseUUIDPipe) id: string,
  ) {
    return this.service.download(id, user.id);
  }

  /** Seller: list orders pending confirmation */
  @Get('seller/pending-orders')
  @UseGuards(AuthGuard, SellerGuard)
  pendingConfirmation(@CurrentUser() user: AuthUser) {
    return this.service.pendingConfirmation(user.id);
  }

  /** Seller: confirm payment received */
  @Post('seller/orders/:orderId/confirm')
  @HttpCode(200)
  @UseGuards(AuthGuard, SellerGuard)
  sellerConfirm(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.service.sellerConfirm(orderId, user.id);
  }
}
