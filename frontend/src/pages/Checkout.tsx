import { useViewerKey } from "../features/catalog/queries";
import type { OrderReceipt } from "../lib/types";
import { ordersApi } from "../features/orders/api";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CircleAlert, ExternalLink, Lock, ShieldCheck } from "lucide-react";
import { money } from "../lib/format.js";
import { ProductImage } from "../components/PollenCover.js";
import { ErrorState, PageLoader, Spinner } from "../components/ui.js";

/** Stripe Checkout: the server creates a hosted payment page for this order and we redirect to it. */
function StripePanel({
  order,
  testMode,
}: {
  order: OrderReceipt;
  testMode: boolean;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const canceled = params.get("canceled") === "1";

  const start = useMutation({
    mutationFn: () => ordersApi.start(order.id),
    onSuccess: (res) => {
      if (res.url) window.location.assign(res.url);
      else navigate(`/orders/${order.id}?new=1`, { replace: true }); // $0 order fulfilled directly
    },
  });

  return (
    <div className="card flex flex-col p-6 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[13px] text-muted">Secure payment by</p>
          <p className="mt-0.5 font-display text-[32px] font-bold leading-none tracking-[-0.04em] text-[#635bff]">
            stripe
          </p>
        </div>
        {testMode && (
          <span className="rounded-full bg-warn-soft px-3 py-1.5 text-xs font-semibold text-warn">
            Test mode
          </span>
        )}
      </div>

      {canceled && (
        <p
          className="mt-6 flex items-center gap-2.5 rounded-2xl bg-wash px-4 py-3 text-sm text-ink-soft"
          role="status"
        >
          <CircleAlert className="size-4 shrink-0 text-muted" /> Payment
          canceled — you haven’t been charged. You can try again below.
        </p>
      )}

      <ul className="mt-6 grid gap-2.5 text-sm text-ink-soft sm:grid-cols-2">
        <li className="tile flex items-center gap-3 p-4">
          <Lock className="size-4 shrink-0 text-iris" /> Card details go
          straight to Stripe — never to Pollen.
        </li>
        <li className="tile flex items-center gap-3 p-4">
          <ShieldCheck className="size-4 shrink-0 text-iris" /> Downloads unlock
          once Stripe confirms the payment.
        </li>
      </ul>

      {testMode && (
        <div className="mt-3 rounded-[var(--radius-inner)] bg-lilac p-4 text-sm text-ink-soft">
          <p className="font-semibold text-ink">Stripe test cards</p>
          <p className="mt-1">
            <span className="font-mono text-ink">4242 4242 4242 4242</span>{" "}
            succeeds ·{" "}
            <span className="font-mono text-ink">4000 0000 0000 0002</span> is
            declined · any future expiry, any CVC and any postal code.
          </p>
        </div>
      )}

      {start.isError && (
        <p
          className="mt-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger"
          role="alert"
        >
          {start.error.message}
        </p>
      )}

      <button
        className="btn-primary btn-lg mt-6 w-full"
        disabled={start.isPending}
        onClick={() => start.mutate()}
      >
        {start.isPending ? (
          <Spinner className="size-4 text-white" />
        ) : (
          <Lock className="size-4" />
        )}
        {start.isPending
          ? "Opening Stripe…"
          : `Pay ${money(order.totalCents)} with Stripe`}
        {!start.isPending && <ExternalLink className="size-4 opacity-70" />}
      </button>
      <p className="mt-3 text-center text-xs text-muted">
        You’ll be taken to Stripe’s secure checkout page and brought back here
        afterwards.
      </p>
    </div>
  );
}

export default function Checkout() {
  const viewer = useViewerKey();
  const { orderId } = useParams();
  const order = useQuery({
    queryKey: ["order", orderId, viewer],
    queryFn: () => ordersApi.receipt(orderId ?? ""),
  });
  const payments = useQuery({
    queryKey: ["payments-config"],
    queryFn: () => ordersApi.configuration(),
    staleTime: Infinity,
  });

  if (order.isPending || payments.isPending) return <PageLoader />;
  if (order.isError)
    return (
      <div className="container-page pt-16">
        <ErrorState error={order.error} />
      </div>
    );
  if (order.data.status === "paid")
    return <Navigate to={`/orders/${orderId}`} replace />;

  const o = order.data;
  const useStripe = payments.data?.provider === "stripe";

  return (
    <div className="container-page max-w-6xl pt-4">
      <Link to="/cart" className="text-sm text-muted hover:text-ink">
        ← Back to cart
      </Link>
      <h1 className="mt-3 text-[40px] leading-[1.05] tracking-[-0.04em] sm:text-[52px]">
        Payment
      </h1>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_400px]">
        {useStripe || o.totalCents === 0 ? (
          <StripePanel order={o} testMode={payments.data?.testMode ?? false} />
        ) : (
          <div className="card p-8" role="alert">
            Paid checkout is currently unavailable. Please try again later.
          </div>
        )}

        <aside className="card-dark h-fit p-6 sm:p-7">
          <p className="text-[13px] text-white/45">Order</p>
          <p className="font-mono text-sm text-white/80">{o.receiptNumber}</p>
          <ul className="mt-5 space-y-2.5">
            {o.items.map((i) => (
              <li
                key={i.productId}
                className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-2.5 pr-4"
              >
                <ProductImage
                  product={{ ...i, id: i.productId }}
                  className="h-12 w-16 shrink-0 rounded-xl"
                  showIcon={false}
                />
                <span className="line-clamp-2 flex-1 text-sm text-white/85">
                  {i.title}
                </span>
                <span className="font-display text-sm font-semibold text-white">
                  {i.priceCents ? money(i.priceCents) : "Free"}
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-2 text-sm">
            <div className="flex justify-between text-white/55">
              <dt>Subtotal</dt>
              <dd>{money(o.subtotalCents)}</dd>
            </div>
            {o.discountCents > 0 && (
              <div className="flex justify-between text-[#7ef0bd]">
                <dt>Discounts</dt>
                <dd>−{money(o.discountCents)}</dd>
              </div>
            )}
          </dl>
          <div className="mt-4 flex items-end justify-between border-t border-white/10 pt-4">
            <span className="text-sm text-white/55">Total</span>
            <span className="numeral text-[40px] leading-none text-white">
              {money(o.totalCents)}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
