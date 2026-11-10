import { plainToInstance } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  validateSync,
} from "class-validator";

class Environment {
  @IsInt() @Min(1) @Max(65535) PORT = 4000;
  @IsUrl({ require_tld: false }) CLIENT_ORIGIN = "http://localhost:5173";
  @IsString() @IsNotEmpty() DATABASE_URL!: string;
  @IsUrl({ require_tld: false }) NEON_AUTH_URL!: string;
  @IsOptional() @IsUrl({ require_tld: false }) NEON_AUTH_JWKS_URL?: string;
  @IsOptional() @IsUrl({ require_tld: false }) NEON_AUTH_ISSUER?: string;
  @IsUrl({ require_tld: false }) AWS_ENDPOINT_URL_S3!: string;
  @IsString() @IsNotEmpty() AWS_ACCESS_KEY_ID!: string;
  @IsString() @IsNotEmpty() AWS_SECRET_ACCESS_KEY!: string;
  @IsOptional() @IsIn(["true", "false"]) DB_SYNCHRONIZE?: string;
  @IsOptional() @IsString() NODE_ENV?: string;
  @IsOptional() @IsString() STRIPE_SECRET_KEY?: string;
  @IsOptional() @IsString() STRIPE_WEBHOOK_SECRET?: string;
}

export function validateEnvironment(
  input: Record<string, unknown>,
): Record<string, unknown> {
  const value = plainToInstance(Environment, {
    ...input,
    PORT: Number(input.PORT ?? 4000),
  });
  const errors = validateSync(value);
  if (errors.length)
    throw new Error(
      `Invalid environment: ${errors.map((error) => error.property).join(", ")}. See backend/.env.example.`,
    );
  if (
    !["postgres:", "postgresql:"].includes(
      URL.parse(value.DATABASE_URL)?.protocol ?? "",
    )
  )
    throw new Error("DATABASE_URL must be a PostgreSQL connection URL.");
  if (value.NODE_ENV === "production" && value.DB_SYNCHRONIZE === "true")
    throw new Error(
      "DB_SYNCHRONIZE=true is not allowed in production. Run `npm run db:migrate` instead.",
    );
  if (value.STRIPE_SECRET_KEY && !value.STRIPE_WEBHOOK_SECRET)
    throw new Error(
      "STRIPE_WEBHOOK_SECRET is required when Stripe is enabled.",
    );
  return { ...input, ...value };
}
