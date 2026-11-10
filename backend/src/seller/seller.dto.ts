import { trimInput } from "../common/transform.js";
import { PartialType } from "@nestjs/mapped-types";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
export const jsonArray = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value || "[]") as unknown;
  } catch {
    return value;
  }
};
export class CreateProductDto {
  @IsString() @MinLength(3) @MaxLength(90) title!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(99900)
  priceCents!: number;

  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MaxLength(160)
  tagline?: string;

  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MaxLength(20000)
  description?: string;

  @IsOptional()
  @Transform(jsonArray)
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(400, { each: true })
  features?: string[];

  @IsOptional()
  @Transform(jsonArray)
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MaxLength(80)
  categorySlug?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(90)
  discountPercent?: number;

  @Transform(({ value }: { value: unknown }) => (value === "" ? null : value))
  @IsOptional()
  @IsDateString()
  discountEndsAt?: string | null;

  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MaxLength(400)
  targetAudience?: string;

  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MaxLength(70)
  seoTitle?: string;

  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MaxLength(170)
  seoDescription?: string;

  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MaxLength(20)
  version?: string;

  @IsOptional()
  @IsIn(["draft", "published", "archived"])
  status?: "draft" | "published" | "archived";
}
export class UpdateProductDto extends PartialType(CreateProductDto) {
  @IsOptional()
  @Transform(jsonArray)
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  removeScreenshots?: string[];
}
export class PricingDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99900)
  priceCents?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(90)
  discountPercent?: number;

  @IsOptional()
  @IsDateString()
  discountEndsAt?: string | null;

  @IsOptional()
  @IsIn(["draft", "published", "archived"])
  status?: "draft" | "published" | "archived";
}
export class SellerQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(7)
  @Max(365)
  days: number = 30;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 25;
}
export class RevenuePointDto {
  day!: string;
  revenueCents!: number;
  sales!: number;
}
export class TopProductDto {
  id!: string;
  slug!: string;
  title!: string;
  views!: number;
  rating!: number;
  ratingCount!: number;
  sales!: number;
  revenueCents!: number;
}
export class SellerStatsDto {
  days!: number;
  revenueCents!: number;
  sales!: number;
  customers!: number;
  periodRevenueCents!: number;
  periodSales!: number;
  previousPeriodRevenueCents!: number;
  published!: number;
  drafts!: number;
  views!: number;
  avgRating!: number;
  conversionRate!: number;
  series!: RevenuePointDto[];
  topProducts!: TopProductDto[];
}
export class BuyerDto {
  name!: string | null;
  email!: string | null;
  avatarUrl?: string | null;
}
export class SellerOrderDto {
  id!: string;
  title!: string;
  slug!: string;
  priceCents!: number;
  listPriceCents!: number;
  receiptNumber!: string;
  paidAt!: string;
  buyer!: BuyerDto;
}
