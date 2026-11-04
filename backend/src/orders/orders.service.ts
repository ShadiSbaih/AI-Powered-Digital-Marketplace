import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type Stripe from "stripe";
import { OrdersRepository } from "./orders.repository.js";
import { PaymentsService } from "../payments/payments.service.js";
import { StorageService } from "../storage/storage.service.js";
import type { AuthUser } from "../common/auth-user.js";
@Injectable()
export class OrdersService {
  constructor(
    private readonly repository: OrdersRepository,
    private readonly payments: PaymentsService,
    private readonly storage: StorageService,
  ) {}
  configuration() {
    return this.payments.configuration();
  }
  async checkout(user: string, ids: string[]) {
    const order = await this.repository.create(user, ids);
    return {
      orderId: order.id,
      totalCents: order.total_cents,
      subtotalCents: order.subtotal_cents,
      discountCents: order.discount_cents,
      status: order.status as "paid" | "pending",
    };
  }
  private async own(id: string, user: string) {
    const order = await this.repository.own(id, user);
    if (!order) throw new NotFoundException("Order not found.");
    return order;
  }
  async start(id: string, user: AuthUser) {
    const order = await this.own(id, user.id);
    if (order.status === "paid")
      return { status: "paid" as const, orderId: id };
    if (order.total_cents === 0) {
      await this.repository.markPaid(id, {
        provider: "free",
        reference: `free_${id}`,
      });
      return { status: "paid" as const, orderId: id };
    }
    if (order.status !== "pending")
      throw new BadRequestException(
        "This order is no longer payable. Start a new checkout.",
      );
    if (order.total_cents < 50)
      throw new BadRequestException(
        "Orders under $0.50 cannot be paid by card.",
      );
    if (order.payment_ref?.startsWith("cs_")) {
      const session = await this.payments.session(order.payment_ref);
      if (session.status === "open" && session.url) return { url: session.url };
      if (session.payment_status === "paid") {
        await this.fulfill(session);
        return { status: "paid" as const, orderId: id };
      }
      throw new BadRequestException(
        "This payment session has expired. Start a new checkout.",
      );
    }
    const session = await this.payments.createSession(
      order,
      await this.repository.items(id),
      user.email,
    );
    await this.repository.setSession(id, session.id);
    if (!session.url)
      throw new BadRequestException("The payment session has no checkout URL.");
    return { url: session.url };
  }
  async confirm(id: string, user: string, sessionId: string) {
    const order = await this.own(id, user);
    const session = await this.payments.session(sessionId);
    if ((session.metadata?.orderId ?? session.client_reference_id) !== order.id)
      throw new BadRequestException("Payment does not belong to this order.");
    if (!(await this.fulfill(session)))
      return { status: "pending" as const, orderId: id };
    return { status: "paid" as const, orderId: id };
  }
  async fulfill(session: Stripe.Checkout.Session): Promise<boolean> {
    const id = session.metadata?.orderId ?? session.client_reference_id;
    if (!id) throw new BadRequestException("Session has no order.");
    const order = await this.repository.byId(id);
    if (!order) throw new NotFoundException("Order not found.");
    if (
      session.currency !== "usd" ||
      session.amount_total !== order.total_cents
    )
      throw new BadRequestException("Payment amount does not match the order.");
    if (session.payment_status !== "paid") return false;
    if (order.status === "paid") return true;
    if (order.payment_ref && order.payment_ref !== session.id)
      throw new BadRequestException(
        "Payment session does not match the order.",
      );
    const intent =
      typeof session.payment_intent === "object"
        ? session.payment_intent
        : null;
    const method =
      intent && typeof intent.payment_method === "object"
        ? intent.payment_method
        : null;
    await this.repository.markPaid(id, {
      provider: "stripe",
      reference: intent?.id ?? session.id,
      last4: method?.card?.last4 ?? null,
    });
    return true;
  }
  async webhook(body: Buffer | undefined, signature: string | undefined) {
    const event = this.payments.verifyWebhook(body, signature);
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      await this.fulfill(await this.payments.session(event.data.object.id));
    }
    return { received: true };
  }
  async claim(user: string, id: string) {
    try {
      const order = await this.repository.create(user, [id], true);
      return { status: "paid" as const, orderId: order.id };
    } catch (error) {
      if (error instanceof ConflictException) {
        const detail = error.getResponse();
        if (typeof detail === "object" && "ownedIds" in detail)
          return { status: "owned" as const };
      }
      throw error;
    }
  }
  history(user: string) {
    return this.repository.history(user);
  }
  receipt(id: string, user: string) {
    return this.repository.receipt(id, user);
  }
  library(user: string) {
    return this.repository.library(user);
  }
  async download(id: string, user: string) {
    const product = await this.repository.download(id, user);
    if (!product) throw new NotFoundException("Product not found.");
    if (!product.owned && product.seller_id !== user)
      throw new ForbiddenException("Buy this product to download it.");
    if (!product.file_key)
      throw new NotFoundException(
        "The seller hasn't uploaded a file for this product yet.",
      );
    const url = await this.storage.signedDownloadUrl(
      product.file_key,
      product.file_name ?? "download",
      300,
    );
    await this.repository.recordDownload(id, user);
    return { url };
  }
}
