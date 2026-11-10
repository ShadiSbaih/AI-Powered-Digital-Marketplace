import { trimInput } from "../common/transform.js";
import { Transform } from "class-transformer";

import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";

export class ChatTurnDto {
  @IsIn(["user", "assistant"])
  role!: "user" | "assistant";
  @IsString() @MaxLength(2000) content!: string;
}
export class AssistantInputDto {
  @IsString() @MinLength(2) @MaxLength(1000) message!: string;

  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => ChatTurnDto)
  history: ChatTurnDto[] = [];
}
export class ListingInputDto {
  @IsString() @MaxLength(120) name: string = "";
  @IsString() @MaxLength(6000) notes: string = "";

  @IsOptional()
  @IsString()
  @Transform(trimInput)
  @MaxLength(80)
  categoryHint?: string;
}
