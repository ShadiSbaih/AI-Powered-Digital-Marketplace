import { trimInput } from "../common/transform.js";
import { Transform } from "class-transformer";

import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MinLength(2)
  @MaxLength(60)
  storeName?: string;
  @IsOptional() @IsString() @MaxLength(400) bio?: string;
  @IsOptional() @IsBoolean() becomeSeller?: boolean;
}
export class CreateReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;
  @IsString() @MaxLength(120) title: string = "";
  @IsString() @MaxLength(3000) body: string = "";
}
