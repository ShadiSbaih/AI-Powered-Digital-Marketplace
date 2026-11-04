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
