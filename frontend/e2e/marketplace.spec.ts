import { test, expect, type Page } from "@playwright/test";
const api = "http://127.0.0.1:4100";
async function identity(page: Page, role: "buyer" | "seller" | null) {
  await page.route("**/test-auth/**", async (route) => {
    if (!role) return route.fulfill({ json: null });
    const timestamp = "2026-01-01T00:00:00.000Z";
    await route.fulfill({
      json: {
        user: {
          id: role,
          email: `${role}@example.test`,
          name: role === "seller" ? "Seller" : "Buyer",
          image: null,
          emailVerified: true,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
        session: {
          id: `session-${role}`,
          userId: role,
          token: `${role}-token`,
          expiresAt: "2099-01-01T00:00:00.000Z",
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      },
    });
  });
}
test.beforeEach(async ({ request }) => {
  await request.post(`${api}/__test/reset`);
});
test("browse and filter the real catalog anonymously", async ({ page }) => {
  await identity(page, null);
  await page.goto("/browse");
  await expect(
    page.getByRole("link", { name: "Free TypeScript Starter", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Premium React Starter", exact: true }),
  ).toBeVisible();
  await page.goto("/browse?free=true");
  await expect(
    page.getByRole("link", { name: "Free TypeScript Starter", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Premium React Starter", exact: true }),
  ).toHaveCount(0);
});
test("claim a product, view its receipt and download from the library", async ({
  page,
}) => {
  await identity(page, "buyer");
  await page.goto("/products/free-starter");
  await page.getByRole("button", { name: "Get it free", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Download", exact: true }),
  ).toBeVisible();
  await page.goto("/orders");
  await page
    .getByRole("link")
    .filter({ hasText: "Free TypeScript Starter" })
    .first()
    .click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname.startsWith("/orders/") &&
      url.pathname.slice("/orders/".length).length > 0 &&
      !url.pathname.slice("/orders/".length).includes("/"),
  );
  await expect(page.getByText("FCT-", { exact: false }).first()).toBeVisible();
  await page.goto("/library");
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect((await downloaded).suggestedFilename()).toBe("starter.zip");
});
test("seller uploads and publishes a typed listing", async ({ page }) => {
  await identity(page, "seller");
  await page.goto("/studio/products/new");
  await page.getByLabel("Title", { exact: true }).fill("Browser Published Kit");
  await page
    .getByLabel("Tagline", { exact: true })
    .fill("A typed kit from the seller studio");
  await page
    .getByLabel("Category", { exact: true })
    .selectOption("code-templates");
  await page.getByLabel("Price (USD)", { exact: true }).fill("15");
  await page.locator("#product-file").setInputFiles({
    name: "kit.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("browser fixture"),
  });
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page).toHaveURL((url) =>
    url.pathname.startsWith("/products/browser-published-kit"),
  );
  await expect(
    page.getByRole("heading", { name: "Browser Published Kit", exact: true }),
  ).toBeVisible();
});
