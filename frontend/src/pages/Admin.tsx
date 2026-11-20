import { useState } from "react";
import { Navigate } from "react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "../features/admin/api.js";
import { useSession } from "../lib/session.js";
import { date, money, timeAgo } from "../lib/format.js";
import { ErrorState, PageLoader, Spinner } from "../components/ui.js";
import {
  AlertTriangle,
  Ban,
  Clock,
  FileText,
  ShieldAlert,
  UserCheck,
  UserX,
} from "lucide-react";
import type { DisputeReportDto, AdminUserDto, AdminOrderDto } from "../lib/types";

type Tab = "reports" | "banned" | "orders";

function ReportsTab() {
  const qc = useQueryClient();
  const reports = useQuery({
    queryKey: ["admin-reports"],
    queryFn: adminApi.reports,
  });

  const resolve = useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) =>
      adminApi.resolveReport(id, resolution),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-reports"] });
      qc.invalidateQueries({ queryKey: ["admin-banned"] });
    },
  });

  if (reports.isPending) return <PageLoader />;
  if (reports.isError) return <ErrorState error={reports.error} />;
  if (!reports.data.length) {
    return (
      <div className="card p-12 text-center text-muted">
        <p className="text-base">لا توجد بلاغات أو تقارير حالياً 🎉</p>
      </div>
    );
  }

  const resolutionLabels: Record<string, string> = {
    banned_purchase: "حظر الشراء",
    banned_login: "حظر الدخول",
    banned_full: "حظر كامل",
    dismissed: "تم التجاهل",
  };

  return (
    <div className="space-y-4">
      {reports.data.map((r: DisputeReportDto) => (
        <div key={r.id} className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-warn" />
                <span className="font-semibold text-ink">
                  {r.type === "seller_timeout"
                    ? "تأخر البائع عن التأكيد (24 ساعة)"
                    : r.type === "manual"
                      ? "تقرير يدوي"
                      : r.type}
                </span>
                {r.resolution && (
                  <span className="badge bg-emerald-100 text-emerald-800 font-medium">
                    {resolutionLabels[r.resolution] ?? r.resolution}
                  </span>
                )}
              </div>

              <p className="mt-1 font-mono text-xs text-muted">
                الطلب: <span className="font-semibold text-ink">{r.receiptNumber}</span> · {timeAgo(r.createdAt)}
              </p>

              <div className="mt-2 rounded-xl bg-wash p-3 text-xs">
                <p>
                  <strong>المستخدم المُبلّغ عنه:</strong> {r.reportedUser.name ?? "بدون اسم"} ({r.reportedUser.email ?? r.reportedUser.id})
                </p>
                {r.reason && (
                  <p className="mt-1 text-muted">
                    <strong>السبب:</strong> {r.reason}
                  </p>
                )}
              </div>
            </div>

            {!r.resolution ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted">اتخاذ إجراء:</span>
                <button
                  className="btn-quiet btn-sm text-warn hover:bg-warn-soft"
                  disabled={resolve.isPending}
                  onClick={() => resolve.mutate({ id: r.id, resolution: "banned_purchase" })}
                >
                  حظر الشراء
                </button>
                <button
                  className="btn-quiet btn-sm text-danger hover:bg-danger-soft"
                  disabled={resolve.isPending}
                  onClick={() => resolve.mutate({ id: r.id, resolution: "banned_login" })}
                >
                  حظر الدخول
                </button>
                <button
                  className="btn-quiet btn-sm bg-danger/10 text-danger hover:bg-danger/20 font-semibold"
                  disabled={resolve.isPending}
                  onClick={() => resolve.mutate({ id: r.id, resolution: "banned_full" })}
                >
                  حظر كامل
                </button>
                <button
                  className="btn-quiet btn-sm"
                  disabled={resolve.isPending}
                  onClick={() => resolve.mutate({ id: r.id, resolution: "dismissed" })}
                >
                  تجاهل
                </button>
              </div>
            ) : (
              <p className="text-xs text-muted">
                تم الإغلاق {r.resolvedAt ? timeAgo(r.resolvedAt) : ""}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function BannedTab() {
  const qc = useQueryClient();
  const banned = useQuery({
    queryKey: ["admin-banned"],
    queryFn: adminApi.bannedUsers,
  });

  const [manualUserId, setManualUserId] = useState("");
  const [manualBanType, setManualBanType] = useState<"purchase" | "login" | "full">("purchase");
  const [manualReason, setManualReason] = useState("");

  const banMutation = useMutation({
    mutationFn: (args: { userId: string; banType: "purchase" | "login" | "full" | null; reason?: string }) =>
      adminApi.ban(args.userId, args.banType, args.reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-banned"] });
      setManualUserId("");
      setManualReason("");
    },
  });

  if (banned.isPending) return <PageLoader />;
  if (banned.isError) return <ErrorState error={banned.error} />;

  const banTypeBadge: Record<string, { label: string; class: string }> = {
    purchase: { label: "حظر الشراء", class: "bg-amber-100 text-amber-800" },
    login: { label: "حظر تسجيل الدخول", class: "bg-red-100 text-red-700" },
    full: { label: "حظر كامل", class: "bg-red-600 text-white" },
  };

  return (
    <div className="space-y-6">
      {/* Manual Ban Card */}
      <div className="card p-6">
        <h3 className="text-base font-bold flex items-center gap-2">
          <UserX className="size-5 text-danger" /> حظر مستخدم يدوياً
        </h3>
        <form
          className="mt-4 grid gap-4 sm:grid-cols-4 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualUserId.trim()) return;
            banMutation.mutate({
              userId: manualUserId.trim(),
              banType: manualBanType,
              reason: manualReason || undefined,
            });
          }}
        >
          <div>
            <label className="field-label">معرف المستخدم (User ID)</label>
            <input
              className="input bg-surface"
              required
              placeholder="مثال: usr_xxx أو UUID"
              value={manualUserId}
              onChange={(e) => setManualUserId(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label">نوع الحظر</label>
            <select
              className="input bg-surface"
              value={manualBanType}
              onChange={(e) => setManualBanType(e.target.value as any)}
            >
              <option value="purchase">حظر الشراء فقط</option>
              <option value="login">منع تسجيل الدخول</option>
              <option value="full">حظر كامل وشامل</option>
            </select>
          </div>
          <div>
            <label className="field-label">سبب الحظر</label>
            <input
              className="input bg-surface"
              placeholder="مثال: لم يؤكد الطلب"
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn-primary"
            disabled={banMutation.isPending || !manualUserId.trim()}
          >
            {banMutation.isPending ? <Spinner className="size-4" /> : <Ban className="size-4" />}
            تطبيق الحظر
          </button>
        </form>
      </div>

      {/* Banned Users Table */}
      <div className="card overflow-x-auto">
        <div className="p-4 border-b border-line">
          <h3 className="font-semibold text-sm">المستخدمون المحظورون ({banned.data.length})</h3>
        </div>
        {!banned.data.length ? (
          <p className="p-8 text-center text-sm text-muted">لا يوجد مستخدمون محظورون حالياً.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted border-b border-line bg-wash/30">
              <tr>
                <th className="px-5 py-3 font-medium">المستخدم</th>
                <th className="px-3 py-3 font-medium">نوع الحظر</th>
                <th className="px-3 py-3 font-medium">السبب</th>
                <th className="px-3 py-3 font-medium">تاريخ الحظر</th>
                <th className="px-5 py-3 font-medium text-right">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {banned.data.map((u: AdminUserDto) => (
                <tr key={u.id} className="hover:bg-wash/50 transition">
                  <td className="px-5 py-3">
                    <p className="font-medium text-ink">{u.name ?? "—"}</p>
                    <p className="text-xs text-muted">{u.email ?? u.id}</p>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`badge font-semibold ${
                        (u.banType && banTypeBadge[u.banType]?.class) ?? "bg-wash text-ink"
                      }`}
                    >
                      {(u.banType && banTypeBadge[u.banType]?.label) ?? u.banType}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs text-muted">{u.banReason ?? "—"}</td>
                  <td className="px-3 py-3 text-xs text-muted">
                    {u.bannedAt ? date(u.bannedAt) : "—"}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      className="btn-quiet btn-sm gap-1 text-emerald-700 hover:bg-emerald-50"
                      disabled={banMutation.isPending}
                      onClick={() => banMutation.mutate({ userId: u.id, banType: null })}
                    >
                      <UserCheck className="size-3.5" /> إلغاء الحظر
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function OrdersTab() {
  const orders = useQuery({
    queryKey: ["admin-orders"],
    queryFn: adminApi.orders,
  });

  if (orders.isPending) return <PageLoader />;
  if (orders.isError) return <ErrorState error={orders.error} />;

  const statusMap: Record<string, { label: string; class: string }> = {
    pending_buyer: { label: "بانتظار إثبات المشتري", class: "bg-blue-100 text-blue-800" },
    pending_seller: { label: "بانتظار تأكيد البائع", class: "bg-amber-100 text-amber-800" },
    disputed: { label: "نزاع / ريبورت", class: "bg-red-100 text-red-800" },
    paid: { label: "مدفوع", class: "bg-emerald-100 text-emerald-800" },
  };

  return (
    <div className="card overflow-x-auto">
      <div className="p-4 border-b border-line">
        <h3 className="font-semibold text-sm">الطلبات المعلقة ({orders.data.length})</h3>
      </div>
      {!orders.data.length ? (
        <p className="p-8 text-center text-sm text-muted">لا توجد طلبات معلقة حالياً.</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted border-b border-line bg-wash/30">
            <tr>
              <th className="px-5 py-3 font-medium">رقم الطلب</th>
              <th className="px-3 py-3 font-medium">المشتري</th>
              <th className="px-3 py-3 font-medium">الحالة</th>
              <th className="px-3 py-3 font-medium text-right">المبلغ</th>
              <th className="px-3 py-3 font-medium">إثبات الدفع</th>
              <th className="px-5 py-3 font-medium">التاريخ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.data.map((o: AdminOrderDto) => (
              <tr key={o.id} className="hover:bg-wash/50 transition">
                <td className="px-5 py-3 font-mono text-xs font-semibold">{o.receiptNumber}</td>
                <td className="px-3 py-3">
                  <p className="font-medium text-ink">{o.buyerName ?? "—"}</p>
                  <p className="text-xs text-muted">{o.buyerEmail}</p>
                </td>
                <td className="px-3 py-3">
                  <span
                    className={`badge font-semibold ${
                      statusMap[o.status]?.class ?? "bg-wash text-ink"
                    }`}
                  >
                    {statusMap[o.status]?.label ?? o.status}
                  </span>
                </td>
                <td className="px-3 py-3 text-right numeral font-medium">
                  {money(o.totalCents)}
                </td>
                <td className="px-3 py-3 text-xs text-muted">
                  {o.paymentProofKey ? (
                    <span className="font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      مرفوع
                    </span>
                  ) : (
                    "لم يرفع بعد"
                  )}
                </td>
                <td className="px-5 py-3 text-xs text-muted">{timeAgo(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function Admin() {
  const { isSignedIn, isPending } = useSession();
  const [tab, setTab] = useState<Tab>("reports");

  if (isPending) return <PageLoader />;
  if (!isSignedIn) return <Navigate to="/sign-in" replace />;

  const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "reports", label: "البلاغات والتقارير", icon: <AlertTriangle className="size-4" /> },
    { key: "banned", label: "إدارة الحظر", icon: <Ban className="size-4" /> },
    { key: "orders", label: "الطلبات المعلقة", icon: <FileText className="size-4" /> },
  ];

  return (
    <div className="container-page pt-4">
      <div className="flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-2xl bg-iris/10 text-iris">
          <ShieldAlert className="size-6" />
        </div>
        <div>
          <p className="eyebrow">إدارة المنصة</p>
          <h1 className="text-[36px] leading-tight tracking-[-0.04em] font-display">
            لوحة تحكم الأدمن
          </h1>
        </div>
      </div>

      <nav className="mt-6 flex gap-2 border-b border-line pb-0">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
              tab === t.key
                ? "border-iris text-iris"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "reports" && <ReportsTab />}
        {tab === "banned" && <BannedTab />}
        {tab === "orders" && <OrdersTab />}
      </div>
    </div>
  );
}
