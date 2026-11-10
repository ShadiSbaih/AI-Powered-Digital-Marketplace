import { describe, expect, it } from "@jest/globals";
import { effectivePrice } from "../src/catalog/pricing.js";
describe("server pricing", () => {
  const now = new Date("2026-11-04T12:00:00Z");
  it("rounds an active discount in integer cents", () => {
    expect(
      effectivePrice(
        { price_cents: 999, discount_percent: 25, discount_ends_at: null },
        now,
      ),
    ).toEqual({ listCents: 999, finalCents: 749, discountPercent: 25 });
  });
  it("expires a discount at its end time", () => {
    expect(
      effectivePrice(
        { price_cents: 1000, discount_percent: 50, discount_ends_at: now },
        now,
      ).finalCents,
    ).toBe(1000);
  });
  it("keeps free products free", () => {
    expect(
      effectivePrice(
        { price_cents: 0, discount_percent: 0, discount_ends_at: null },
        now,
      ).finalCents,
    ).toBe(0);
  });
});
