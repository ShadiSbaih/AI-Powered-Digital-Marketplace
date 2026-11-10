import { Transform, Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

const booleanQuery = ({ value }: { value: unknown }) =>
  value === "true" ? true : value === "false" ? false : value;
export class CatalogQueryDto {
  @IsOptional() @IsString() @MaxLength(300) q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;
  @IsOptional() @IsString() @MaxLength(80) tag?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  seller?: string;

  @IsIn(["popular", "rating", "newest", "price_asc", "price_desc", "relevance"])
  sort: string = "popular";

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  @IsOptional()
  @Transform(booleanQuery)
  @IsBoolean()
  free?: boolean;

  @IsOptional()
  @Transform(booleanQuery)
  @IsBoolean()
  onSale?: boolean;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(48)
  limit: number = 12;
}
export class MarketplaceStatsDto {
  products!: number;
  sellers!: number;
  sales!: number;
  avgRating!: number;
  free!: number;
}
