export interface PricedProduct {
  price_cents: number;
  discount_percent: number;
  discount_ends_at: Date | string | null;
}
export function effectivePrice(product: PricedProduct, now = new Date()) {
  const active =
    product.discount_percent > 0 &&
    (!product.discount_ends_at || new Date(product.discount_ends_at) > now);
  const percent = active ? product.discount_percent : 0;
  const final = Math.round(product.price_cents * (1 - percent / 100));
  return {
    listCents: product.price_cents,
    finalCents: final,
    discountPercent: percent,
  };
}

/** SQL twin of `effectivePrice` for filtering and sorting in the database (alias `p`). */
export const EFFECTIVE_PRICE_SQL = `CAST(ROUND(p.price_cents * (1 - (CASE WHEN p.discount_percent > 0 AND (p.discount_ends_at IS NULL OR p.discount_ends_at > now()) THEN p.discount_percent ELSE 0 END) / 100.0)) AS integer)`;

export const ACTIVE_SALE_SQL = `(p.discount_percent > 0 AND (p.discount_ends_at IS NULL OR p.discount_ends_at > now()))`;
