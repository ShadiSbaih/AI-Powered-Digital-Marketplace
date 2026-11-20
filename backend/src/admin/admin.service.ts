import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, IsNull, Not } from 'typeorm';
import { DisputeReport, Order, Profile } from '../database/entities.js';
import type { BanUserDto, ResolveReportDto } from './admin.dto.js';

@Injectable()
export class AdminService {
  constructor(private readonly source: DataSource) {}

  async reports() {
    const rows = await this.source.getRepository(DisputeReport).find({
      relations: { order: true, reported_user: true },
      order: { created_at: 'DESC' },
      take: 200,
    });
    return rows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      receiptNumber: r.order.receipt_number,
      type: r.type,
      reason: r.reason,
      reportedUser: {
        id: r.reported_user_id,
        name: r.reported_user.name,
        email: r.reported_user.email,
      },
      createdAt: r.created_at.toISOString(),
      resolvedAt: r.resolved_at?.toISOString() ?? null,
      resolution: r.resolution,
    }));
  }

  async bannedUsers() {
    const rows = await this.source
      .getRepository(Profile)
      .find({ where: { ban_type: Not(IsNull()) }, order: { banned_at: 'DESC' } });
    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      banType: p.ban_type,
      bannedAt: p.banned_at?.toISOString() ?? null,
      banReason: p.ban_reason,
      createdAt: p.created_at.toISOString(),
    }));
  }

  async orders() {
    const rows = await this.source.getRepository(Order).find({
      relations: { buyer: true },
      where: [{ status: 'pending_buyer' }, { status: 'pending_seller' }, { status: 'disputed' }],
      order: { created_at: 'DESC' },
      take: 200,
    });
    return rows.map((o) => ({
      id: o.id,
      receiptNumber: o.receipt_number,
      status: o.status,
      totalCents: o.total_cents,
      buyerId: o.buyer_id,
      buyerName: o.buyer.name,
      buyerEmail: o.buyer.email,
      createdAt: o.created_at.toISOString(),
      paidAt: o.paid_at?.toISOString() ?? null,
      paymentProofKey: o.payment_proof_key,
    }));
  }

  async ban(dto: BanUserDto) {
    const profile = await this.source.getRepository(Profile).findOneBy({ id: dto.userId });
    if (!profile) throw new NotFoundException('User not found.');
    await this.source.getRepository(Profile).update(
      { id: dto.userId },
      {
        ban_type: dto.banType ?? null,
        banned_at: dto.banType ? new Date() : null,
        ban_reason: dto.reason ?? null,
      },
    );
    return { ok: true };
  }

  async resolveReport(dto: ResolveReportDto) {
    const report = await this.source.getRepository(DisputeReport).findOneBy({ id: dto.reportId });
    if (!report) throw new NotFoundException('Report not found.');
    await this.source.getRepository(DisputeReport).update(
      { id: dto.reportId },
      { resolved_at: new Date(), resolution: dto.resolution },
    );

    // Apply ban based on resolution
    const banTypeMap: Record<string, string | null> = {
      banned_purchase: 'purchase',
      banned_login: 'login',
      banned_full: 'full',
      dismissed: null,
    };
    const banType = banTypeMap[dto.resolution];
    if (dto.resolution !== 'dismissed') {
      await this.source.getRepository(Profile).update(
        { id: report.reported_user_id },
        { ban_type: banType, banned_at: new Date(), ban_reason: `Auto-ban from report ${report.id}` },
      );
    }
    return { ok: true };
  }
}
