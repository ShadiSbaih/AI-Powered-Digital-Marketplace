import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';

export class BanUserDto {
  @IsString()
  @IsUUID()
  userId!: string;

  @IsIn(['purchase', 'login', 'full', null])
  @IsOptional()
  banType!: 'purchase' | 'login' | 'full' | null;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class ResolveReportDto {
  @IsString()
  @IsUUID()
  reportId!: string;

  @IsIn(['banned_purchase', 'banned_login', 'banned_full', 'dismissed'])
  resolution!: string;
}

export class DisputeReportItemDto {
  id!: string;
  orderId!: string;
  receiptNumber!: string;
  type!: string;
  reason!: string | null;
  reportedUser!: { id: string; name: string | null; email: string | null };
  createdAt!: string;
  resolvedAt!: string | null;
  resolution!: string | null;
}

export class AdminUserDto {
  id!: string;
  name!: string | null;
  email!: string | null;
  banType!: string | null;
  bannedAt!: string | null;
  banReason!: string | null;
  createdAt!: string;
}

export class AdminOrderDto {
  id!: string;
  receiptNumber!: string;
  status!: string;
  totalCents!: number;
  buyerId!: string;
  buyerName!: string | null;
  buyerEmail!: string | null;
  createdAt!: string;
  paidAt!: string | null;
  paymentProofKey!: string | null;
}
