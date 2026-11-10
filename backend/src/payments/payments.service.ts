import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Stripe from "stripe";
import type { Order, OrderItem } from "../database/entities.js";
@Injectable()
export class PaymentsService {
  private readonly stripe: Stripe | null;
  private readonly secret: string | undefined;
  private readonly origin: string;
  private readonly testMode: boolean;
  constructor(config: ConfigService) {
    const key = config.get<string>("STRIPE_SECRET_KEY");
    this.stripe = key ? new Stripe(key) : null;
    this.secret = config.get<string>("STRIPE_WEBHOOK_SECRET");
    this.origin = config.get<string>("CLIENT_ORIGIN", "http://localhost:5173");
    this.testMode = Boolean(key?.startsWith("sk_test_"));
  }
  configuration() {
    return {
      provider: this.stripe ? ("stripe" as const) : ("unavailable" as const),
      testMode: this.testMode,
    };
  }
  private client() {
    if (!this.stripe)
      throw new ServiceUnavailableException(
        "Paid checkout is currently unavailable. Please try again later.",
      );
    return this.stripe;
  }
  async createSession(
    order: Order,
    items: OrderItem[],
    email?: string,
  ): Promise<Stripe.Checkout.Session> {
    const stripe = this.client();
    try {
      return await stripe.checkout.sessions.create(
        {
          mode: "payment",
          client_reference_id: order.id,
          customer_email: email,
          metadata: { orderId: order.id, receiptNumber: order.receipt_number },
          payment_intent_data: { metadata: { orderId: order.id } },
          line_items: items
            .filter((item) => item.unit_price_cents > 0)
            .map((item) => ({
              quantity: 1,
              price_data: {
                currency: "usd",
                unit_amount: item.unit_price_cents,
                product_data: { name: item.title },
              },
            })),
          success_url: `${this.origin}/orders/${order.id}?new=1&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${this.origin}/checkout/${order.id}?canceled=1`,
        },
        { idempotencyKey: `pollen-checkout-${order.id}` },
      );
    } catch {
      throw new BadGatewayException(
        "The payment provider is unavailable. Please try again.",
      );
    }
  }
  async session(id: string): Promise<Stripe.Checkout.Session> {
    try {
      return await this.client().checkout.sessions.retrieve(id, {
        expand: ["payment_intent.payment_method"],
      });
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new BadGatewayException(
        "The payment provider is unavailable. Please try again.",
      );
    }
  }
  verifyWebhook(
    body: Buffer | undefined,
    signature: string | undefined,
  ): Stripe.Event {
    if (!this.stripe || !this.secret) throw new NotFoundException();
    if (!body || !signature)
      throw new BadRequestException("Missing webhook signature or raw body.");
    try {
      return this.stripe.webhooks.constructEvent(body, signature, this.secret);
    } catch {
      throw new BadRequestException("Webhook signature verification failed.");
    }
  }
}
