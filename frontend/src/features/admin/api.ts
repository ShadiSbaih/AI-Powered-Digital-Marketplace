import { request } from "../../lib/api";
import type {
  AdminOrderDto,
  AdminUserDto,
  DisputeReportDto,
  OkDto,
} from "../../lib/types";

export const adminApi = {
  reports: () => request<DisputeReportDto[]>("GET", "/admin/reports"),
  bannedUsers: () => request<AdminUserDto[]>("GET", "/admin/banned"),
  orders: () => request<AdminOrderDto[]>("GET", "/admin/orders"),
  ban: (
    userId: string,
    banType: "purchase" | "login" | "full" | null,
    reason?: string,
  ) =>
    request<OkDto>("POST", "/admin/ban", {
      body: { userId, banType, reason },
    }),
  resolveReport: (reportId: string, resolution: string) =>
    request<OkDto>("POST", "/admin/reports/resolve", {
      body: { reportId, resolution },
    }),
};
