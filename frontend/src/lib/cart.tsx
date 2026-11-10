import type { PropsWithChildren } from "react";
import type { CartItem } from "./types";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export interface CartState {
  items: CartItem[];
  add: (product: CartItem) => void;
  remove: (id: string) => void;
  clear: () => void;
  has: (id: string) => boolean;
  count: number;
  subtotal: number;
  total: number;
  savings: number;
}
const CartContext = createContext<CartState | null>(null);
const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object";
export function isCartItem(value: unknown): value is CartItem {
  if (
    !record(value) ||
    !["id", "slug", "title"].every((key) => typeof value[key] === "string") ||
    !record(value.price)
  )
    return false;
  const price = value.price;
  if (
    !["listCents", "finalCents", "discountPercent"].every(
      (key) =>
        typeof price[key] === "number" &&
        Number.isSafeInteger(price[key]) &&
        Number(price[key]) >= 0,
    )
  )
    return false;
  if (
    typeof price.isFree !== "boolean" ||
    !(price.discountEndsAt === null || typeof price.discountEndsAt === "string")
  )
    return false;
  if (value.thumbnailUrl !== null && typeof value.thumbnailUrl !== "string")
    return false;
  if (
    value.category !== null &&
    (!record(value.category) ||
      typeof value.category.slug !== "string" ||
      typeof value.category.name !== "string")
  )
    return false;
  return (
    record(value.seller) &&
    typeof value.seller.id === "string" &&
    typeof value.seller.name === "string"
  );
}
const STORAGE_KEY = "pollen.cart.v1";

export function loadCart(): CartItem[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "[]",
    );
    return Array.isArray(parsed)
      ? parsed
          .filter(isCartItem)
          .filter(
            (item, index, all) =>
              all.findIndex((other) => other.id === item.id) === index,
          )
          .slice(0, 25)
      : [];
  } catch {
    return [];
  }
}

// The cart only remembers which products you picked plus a display snapshot.
// Prices are recalculated by the server when the order is created.
export function CartProvider({ children }: PropsWithChildren) {
  const [items, setItems] = useState(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // storage unavailable (private mode) — cart still works for this tab
    }
  }, [items]);

  const add = useCallback((product: CartItem) => {
    setItems((current) =>
      current.some((i) => i.id === product.id)
        ? current
        : [
            ...current,
            {
              id: product.id,
              slug: product.slug,
              title: product.title,
              price: product.price,
              thumbnailUrl: product.thumbnailUrl,
              category: product.category,
              seller: product.seller,
            },
          ],
    );
  }, []);

  const remove = useCallback(
    (id: string) =>
      setItems((current) =>
        current.some((i) => i.id === id)
          ? current.filter((i) => i.id !== id)
          : current,
      ),
    [],
  );
  const clear = useCallback(() => setItems([]), []);
  const has = useCallback(
    (id: string) => items.some((i) => i.id === id),
    [items],
  );

  const value = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + i.price.listCents, 0);
    const total = items.reduce((s, i) => s + i.price.finalCents, 0);
    return {
      items,
      add,
      remove,
      clear,
      has,
      count: items.length,
      subtotal,
      total,
      savings: subtotal - total,
    };
  }, [items, add, remove, clear, has]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = (): CartState => {
  const value = useContext(CartContext);
  if (!value) throw new Error("CartProvider is missing.");
  return value;
};
