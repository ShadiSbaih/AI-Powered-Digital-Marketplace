import type { Product, Profile } from "../lib/types";
export const product: Product = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "free-starter",
  title: "Free TypeScript Starter",
  tagline: "A useful starter",
  tags: ["typescript"],
  price: {
    listCents: 0,
    finalCents: 0,
    discountPercent: 0,
    isFree: true,
    discountEndsAt: null,
  },
  thumbnailUrl: null,
  rating: 0,
  ratingCount: 0,
  salesCount: 0,
  status: "published",
  category: { slug: "code-templates", name: "Code Templates" },
  seller: { id: "seller", name: "Fixture Studio" },
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};
export const profile: Profile = {
  id: "buyer",
  email: "buyer@example.test",
  name: "Buyer",
  avatarUrl: null,
  isSeller: false,
  storeName: null,
  bio: null,
  createdAt: "2026-01-01T00:00:00Z",
};
