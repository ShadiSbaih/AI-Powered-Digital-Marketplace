import type { PropsWithChildren } from "react";
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CartProvider, loadCart, useCart } from "../lib/cart";
import { ToastProvider } from "../lib/toast";
import { ApiError } from "../lib/api";
import { accountsApi } from "../features/accounts/api";
import { catalogApi } from "../features/catalog/api";
import { ordersApi } from "../features/orders/api";
import { useCatalogProducts } from "../features/catalog/queries";
import { useSession } from "../lib/session";
import { StudioLayout } from "../pages/studio/Studio";
import Cart from "../pages/Cart";
import { product, profile } from "./fixtures";
const auth = vi.hoisted(() => ({ id: "buyer", pending: false }));
vi.mock("../lib/auth", () => ({
  getAccessToken: async () => (auth.id ? `${auth.id}-token` : null),
  authClient: {
    useSession: () => ({
      isPending: auth.pending,
      error: null,
      data: auth.id
        ? { user: { id: auth.id, name: "Buyer", email: "buyer@example.test" } }
        : null,
    }),
    signOut: async () => {
      auth.id = "";
    },
  },
}));
function providers() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return function Providers({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/cart"]}>
          <CartProvider>
            <ToastProvider>{children}</ToastProvider>
          </CartProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );
  };
}
beforeEach(() => {
  auth.id = "buyer";
  auth.pending = false;
  vi.spyOn(accountsApi, "me").mockResolvedValue(profile);
});
describe("persisted cart recovery", () => {
  it("recovers from invalid JSON and invalid snapshots", () => {
    localStorage.setItem("pollen.cart.v1", "{broken");
    expect(loadCart()).toEqual([]);
    localStorage.setItem(
      "pollen.cart.v1",
      JSON.stringify([
        null,
        {},
        { ...product, price: { ...product.price, finalCents: -10 } },
        product,
        product,
      ]),
    );
    expect(loadCart()).toHaveLength(1);
  });
  it("persists typed cart updates without duplicate products", () => {
    const { result } = renderHook(() => useCart(), { wrapper: providers() });
    act(() => {
      result.current.add(product);
      result.current.add(product);
    });
    expect(result.current.count).toBe(1);
    expect(JSON.parse(localStorage.getItem("pollen.cart.v1")!)).toHaveLength(1);
    act(() => result.current.remove(product.id));
    expect(result.current.count).toBe(0);
  });
});
describe("session and identity transitions", () => {
  it("exposes profile errors instead of treating them as onboarding", async () => {
    vi.mocked(accountsApi.me).mockRejectedValue(
      new ApiError("Profile service is unavailable", 503),
    );
    const { result } = renderHook(() => useSession(), { wrapper: providers() });
    await waitFor(() =>
      expect(result.current.error?.message).toBe(
        "Profile service is unavailable",
      ),
    );
    expect(result.current.profile).toBeNull();
    expect(result.current.isSignedIn).toBe(true);
  });
  it("renders profile failure in the seller studio", async () => {
    vi.mocked(accountsApi.me).mockRejectedValue(
      new ApiError("Profile service is unavailable", 503),
    );
    render(<StudioLayout />, { wrapper: providers() });
    expect(
      await screen.findByText("Profile service is unavailable"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Open your store.")).not.toBeInTheDocument();
  });
  it("does not retain another account’s personalized catalog", async () => {
    vi.spyOn(catalogApi, "products").mockImplementation(async () => ({
      items: [{ ...product, wishlisted: auth.id === "buyer" }],
      page: 1,
      limit: 12,
      total: 1,
      pages: 1,
    }));
    const { result, rerender } = renderHook(() => useCatalogProducts({}), {
      wrapper: providers(),
    });
    await waitFor(() =>
      expect(result.current.data?.items[0].wishlisted).toBe(true),
    );
    auth.id = "other";
    rerender();
    expect(result.current.data).toBeUndefined();
    await waitFor(() =>
      expect(result.current.data?.items[0].wishlisted).toBe(false),
    );
    auth.id = "";
    rerender();
    expect(result.current.data).toBeUndefined();
    await waitFor(() =>
      expect(result.current.data?.items[0].wishlisted).toBe(false),
    );
  });
  it("waits for authentication to settle before requesting personalized data", () => {
    auth.pending = true;
    const call = vi.spyOn(catalogApi, "products");
    renderHook(() => useCatalogProducts({}), { wrapper: providers() });
    expect(call).not.toHaveBeenCalled();
  });
});
describe("checkout", () => {
  function Location() {
    return <div data-testid="location">{useLocation().pathname}</div>;
  }
  it("completes free checkout without opening Stripe", async () => {
    localStorage.setItem("pollen.cart.v1", JSON.stringify([product]));
    vi.spyOn(ordersApi, "configuration").mockResolvedValue({
      provider: "unavailable",
      testMode: false,
    });
    vi.spyOn(ordersApi, "checkout").mockResolvedValue({
      orderId: "receipt",
      status: "paid",
      totalCents: 0,
      subtotalCents: 0,
      discountCents: 0,
    });
    const stripe = vi.spyOn(ordersApi, "start");
    render(
      <>
        <Cart />
        <Location />
      </>,
      { wrapper: providers() },
    );
    const button = await screen.findByRole("button", {
      name: "Continue to payment",
    });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/orders/receipt",
      ),
    );
    expect(stripe).not.toHaveBeenCalled();
  });
  it("shows paid checkout unavailability and never displays simulated cards", async () => {
    localStorage.setItem(
      "pollen.cart.v1",
      JSON.stringify([
        {
          ...product,
          price: {
            ...product.price,
            listCents: 1234,
            finalCents: 1234,
            isFree: false,
          },
        },
      ]),
    );
    vi.spyOn(ordersApi, "configuration").mockResolvedValue({
      provider: "unavailable",
      testMode: false,
    });
    vi.spyOn(ordersApi, "checkout").mockResolvedValue({
      orderId: "receipt",
      status: "pending",
      totalCents: 1234,
      subtotalCents: 1234,
      discountCents: 0,
    });
    render(<Cart />, { wrapper: providers() });
    const button = await screen.findByRole("button", {
      name: "Continue to payment",
    });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Paid checkout is currently unavailable",
    );
    expect(screen.queryByLabelText("Card number")).not.toBeInTheDocument();
  });
});
