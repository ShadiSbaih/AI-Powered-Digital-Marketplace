import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsString,
  IsUUID,
  ValidateBy,
} from "class-validator";
import { BuyerDto } from "../seller/seller.dto.js";
import { CategoryDto, FileDto } from "../common/response.dto.js";

export class CheckoutDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(25)
  @IsUUID("all", { each: true })
  productIds!: string[];
}

export class SubmitProofDto {
  @IsString()
  @IsNotEmpty()
  proofKey!: string;
}

export class ConfirmPaymentDto {
  @IsString()
  @ValidateBy({
    name: "stripeSessionId",
    validator: {
      validate: (value: unknown) =>
        typeof value === "string" &&
        value.startsWith("cs_") &&
        value.length > 3 &&
        [...value.slice(3)].every((character) =>
          "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_".includes(
            character,
          ),
        ),
    },
  })
  sessionId!: string;
}

export class HistoryItemDto {
  productId!: string;
  title!: string;
  priceCents!: number;
}

export class OrderHistoryDto {
  id!: string;
  receiptNumber!: string;
  status!: string;
  totalCents!: number;
  createdAt!: string;
  paidAt!: string | null;
  items!: HistoryItemDto[];
}

export class ReceiptItemDto extends HistoryItemDto {
  slug!: string;
  seller!: string;
  listPriceCents!: number;
  thumbnailUrl!: string | null;
  category!: CategoryDto | null;
}

export class OrderReceiptDto {
  id!: string;
  receiptNumber!: string;
  status!: string;
  totalCents!: number;
  subtotalCents!: number;
  discountCents!: number;
  paymentProvider!: string;
  paymentRef!: string | null;
  last4!: string | null;
  createdAt!: string;
  paidAt!: string | null;
  buyer!: BuyerDto;
  items!: ReceiptItemDto[];
}

export class LibraryItemDto {
  id!: string;
  slug!: string;
  title!: string;
  tagline!: string | null;
  thumbnailUrl!: string | null;
  category!: CategoryDto | null;
  seller!: string;
  file!: FileDto | null;
  version!: string | null;
  updatedAt!: string;
  purchasedAt!: string;
  orderId!: string;
  receiptNumber!: string;
  reviewed!: boolean;
}
