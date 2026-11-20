import { useViewerKey } from "../features/catalog/queries";
import type { OrderReceipt } from "../lib/types";
import { ordersApi } from "../features/orders/api";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
} from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { money } from "../lib/format.js";
import { ProductImage } from "../components/PollenCover.js";
import { ErrorState, PageLoader, Spinner } from "../components/ui.js";
import { useRef, useState } from "react";

function WhatsAppPanel({ order }: { order: OrderReceipt }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [waOpened, setWaOpened] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const startWhatsApp = useMutation({
    mutationFn: () => ordersApi.whatsappLink(order.id),
    onSuccess: (res) => {
      if (res.status === "paid") {
        navigate(`/orders/${order.id}?new=1`, { replace: true });
        return;
      }
      if (res.whatsappUrl) {
        window.open(res.whatsappUrl, "_blank");
        setWaOpened(true);
      }
    },
  });

  const submitProof = useMutation({
    mutationFn: async () => {
      if (!proofFile) throw new Error("يرجى اختيار صورة إثبات التحويل أولاً.");
      const proofKey = `proof-${order.id}-${Date.now()}-${proofFile.name}`;
      return ordersApi.submitProof(order.id, proofKey);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["order", order.id] });
    },
    onError: (err: Error) => setUploadError(err.message),
  });

  return (
    <div className="card flex flex-col p-6 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid size-12 place-items-center rounded-2xl bg-[#25D366]/15 text-[#25D366]">
            <MessageCircle className="size-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold">الدفع عبر واتساب</h2>
            <p className="text-xs text-muted">تحويل بنكي مباشر مع تأكيد الطرفين</p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          تأكيد مزدوج
        </span>
      </div>

      <div className="mt-6 rounded-2xl bg-wash p-4 text-sm text-ink-soft">
        <ol className="space-y-3">
          <li className="flex items-start gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-iris text-xs font-bold text-white">
              1
            </span>
            <span>
              اضغط زر <strong>&quot;تواصل مع البائع عبر واتساب&quot;</strong> لفتح محادثة بها تفاصيل الطلب.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-iris text-xs font-bold text-white">
              2
            </span>
            <span>حوّل المبلغ وارفع صورة إشعار التحويل البنكي هنا.</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-iris text-xs font-bold text-white">
              3
            </span>
            <span>
              اضغط <strong>&quot;أكدت الدفع&quot;</strong>، وسيؤكد البائع استلام المبلغ خلال 24 ساعة لتفعيل التحميل تلقائياً.
            </span>
          </li>
        </ol>
      </div>

      {startWhatsApp.isError && (
        <p className="mt-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
          {startWhatsApp.error.message}
        </p>
      )}

      {/* Button 1: Open WhatsApp */}
      <div className="mt-6">
        <button
          className="btn-primary btn-lg w-full gap-2 bg-[#25D366] hover:bg-[#20ba59] text-white border-none"
          disabled={startWhatsApp.isPending}
          onClick={() => startWhatsApp.mutate()}
        >
          {startWhatsApp.isPending ? (
            <Spinner className="size-4 text-white" />
          ) : (
            <MessageCircle className="size-5" />
          )}
          {startWhatsApp.isPending
            ? "جاري تجهيز الرابط…"
            : `تواصل مع البائع عبر واتساب (${money(order.totalCents)})`}
          {!startWhatsApp.isPending && <ExternalLink className="size-4 opacity-80" />}
        </button>
      </div>

      {/* Button 2 & Proof Upload */}
      <div className="mt-6 border-t border-line pt-6">
        <h3 className="text-sm font-semibold text-ink">إثبات التحويل</h3>
        <p className="mt-1 text-xs text-muted">
          ارفع صورة وصل التحويل البنكي أو لقطة شاشة للمحادثة
        </p>

        <div
          className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line p-6 text-center transition hover:border-iris hover:bg-wash/50"
          onClick={() => fileRef.current?.click()}
        >
          {proofFile ? (
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-6 text-emerald-600" />
              <div className="text-left">
                <p className="text-sm font-medium">{proofFile.name}</p>
                <p className="text-xs text-muted">{(proofFile.size / 1024).toFixed(1)} KB</p>
              </div>
              <button
                type="button"
                className="rounded-full p-1 hover:bg-surface text-muted hover:text-ink"
                onClick={(e) => {
                  e.stopPropagation();
                  setProofFile(null);
                }}
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <>
              <Upload className="size-8 text-muted" />
              <p className="mt-2 text-sm font-medium text-ink">اختر صورة إثبات الدفع</p>
              <p className="text-xs text-muted">PNG, JPG أو PDF</p>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            onChange={(e) => {
              setProofFile(e.target.files?.[0] ?? null);
              setUploadError("");
            }}
          />
        </div>

        {uploadError && (
          <p className="mt-2 text-xs text-danger" role="alert">
            {uploadError}
          </p>
        )}

        <button
          className="btn-primary btn-lg mt-4 w-full"
          disabled={!proofFile || submitProof.isPending}
          onClick={() => submitProof.mutate()}
        >
          {submitProof.isPending ? (
            <Spinner className="size-4 text-white" />
          ) : (
            <ShieldCheck className="size-4" />
          )}
          {submitProof.isPending ? "جاري التأكيد..." : "رفعت الدفع — أرسل للتأكيد"}
        </button>
        {waOpened && !proofFile && (
          <p className="mt-2 text-center text-xs text-warn">
            يرجى اختيار صورة الإثبات ثم الضغط على تأكيد الدفع
          </p>
        )}
      </div>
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

  if (order.isPending) return <PageLoader />;
  if (order.isError)
    return (
      <div className="container-page pt-16">
        <ErrorState error={order.error} />
      </div>
    );

  const o = order.data;

  if (o.status === "paid") {
    return <Navigate to={`/orders/${orderId}`} replace />;
  }

  if (o.status === "pending_seller") {
    return (
      <div className="container-page max-w-xl pt-16">
        <div className="card flex flex-col items-center gap-4 p-8 text-center">
          <div className="grid size-16 place-items-center rounded-full bg-amber-100 text-amber-600">
            <Clock className="size-8" />
          </div>
          <h2 className="text-2xl font-bold">بانتظار تأكيد البائع</h2>
          <p className="text-sm text-muted">
            تم تسجيل إثبات دفعك بنجاح! ينتظر الطلب الآن تأكيد البائع لاستلام المبلغ.
            لدى البائع مهلة 24 ساعة، وسيتم تفعيل التحميل تلقائياً بمجرد التأكيد.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/orders" className="btn-primary">
              عرض كل طلباتي
            </Link>
            <Link to="/browse" className="btn-quiet">
              تصفح المنتجات
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page max-w-6xl pt-4">
      <Link to="/cart" className="text-sm text-muted hover:text-ink">
        ← العودة للسلة
      </Link>
      <h1 className="mt-3 text-[40px] leading-[1.05] tracking-[-0.04em] sm:text-[52px]">
        إتمام الشراء
      </h1>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_400px]">
        <WhatsAppPanel order={o} />

        <aside className="card-dark h-fit p-6 sm:p-7">
          <p className="text-[13px] text-white/45">رقم الطلب</p>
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
                  {i.priceCents ? money(i.priceCents) : "مجاني"}
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-2 text-sm">
            <div className="flex justify-between text-white/55">
              <dt>المجموع الفرعي</dt>
              <dd>{money(o.subtotalCents)}</dd>
            </div>
            {o.discountCents > 0 && (
              <div className="flex justify-between text-[#7ef0bd]">
                <dt>الخصم</dt>
                <dd>−{money(o.discountCents)}</dd>
              </div>
            )}
          </dl>
          <div className="mt-4 flex items-end justify-between border-t border-white/10 pt-4">
            <span className="text-sm text-white/55">الإجمالي المطلوب</span>
            <span className="numeral text-[40px] leading-none text-white">
              {money(o.totalCents)}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
