# Pollen — AI-powered digital marketplace

A React TypeScript marketplace with a conventional modular NestJS API. Buyers browse, save, purchase, review, and download digital products. Sellers manage listings, uploads, discounts, revenue, and customer activity. Gemini assists with listing drafts and catalog recommendations.

## Stack and workspace

| Area           | Technology                                                        |
| -------------- | ----------------------------------------------------------------- |
| Frontend       | React 19, TypeScript 5.9, Vite 8, React Router, Tailwind 4        |
| State          | TanStack Query; React contexts for cart and toasts                |
| Backend        | NestJS 12, Express adapter, TypeScript, constructor injection     |
| Database       | Neon PostgreSQL, TypeORM 1.1, SQL migrations for deployed schemas |
| Authentication | Neon Auth React adapter; JWT issuer/JWKS verification with jose   |
| Integrations   | Stripe hosted Checkout/webhooks, S3-compatible storage, Gemini    |
| Contracts      | Nest DTO validation and named frontend TypeScript types           |
| Tests          | Jest, Supertest, PostgreSQL, Vitest, Testing Library, Playwright  |

Use **Node 24 LTS** (`.nvmrc`) and **npm 11**. Node 22.22 or later in the 22 LTS line is also supported. Older Node 22 versions do not satisfy React Router's engine requirement. One root `package-lock.json` manages both workspaces.

```text
backend/src/
  auth/ accounts/ catalog/ seller/ orders/ ai/
  payments/ storage/ database/ config/ common/
frontend/src/
  components/ pages/ features/ lib/
```

Controllers validate HTTP input and call services. Services own business rules and orchestration. Feature repositories use TypeORM for persistence; Catalog search, filtering, sorting, pagination and seller reporting run in PostgreSQL (full-text search backed by a GIN index). Orders owns webhook processing and fulfillment; Payments wraps Stripe. Cross-feature exports stay explicit.

JWT verification follows Neon Auth: the Auth URL's origin is the expected issuer, and signing keys are read from `<NEON_AUTH_URL>/.well-known/jwks.json` (any path in the Auth URL, such as `/neondb/auth`, is kept). `NEON_AUTH_ISSUER` and `NEON_AUTH_JWKS_URL` support explicit provider overrides. Use the Auth URL of the intended Neon branch.

## Development setup

From the repository root:

```sh
npm ci
```

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. Configure a development Neon database branch, the same Neon Auth provider in both applications, and a private S3-compatible bucket. Environment files are ignored by Git. Required configuration is validated at startup.

```sh
npm run db:reset
npm run db:seed
npm run dev
```

The API listens on port 4000 and Vite on port 5173. Vite proxies `/api` to the backend. For hosting, serve the Vite build with SPA fallback and route `/api` to Nest. Run the built API with `npm start -w backend`. Deployment infrastructure is separate.

**Schema management.** Development databases are disposable: with `DB_SYNCHRONIZE=true` in `backend/.env`, the API creates and alters tables from the entities at startup, and `npm run db:reset` (which also needs `ALLOW_DB_RESET=true`) recreates the public marketplace schema, leaving the provider-managed Neon Auth schema untouched. Both settings are refused when `NODE_ENV=production`. Deployed databases must not use synchronization: set `NODE_ENV=production`, leave both flags unset, and run `npm run db:migrate` (TypeORM migrations in `backend/src/database/migrations`, applied in one transaction) before starting the API. When you change an entity, add a migration; the integration suite fails if migrations and entities drift apart. Pick one approach per database: migrations expect an empty schema, so an existing database created by synchronization or by the earlier Express version must be reset (it removes marketplace data) or replaced with a fresh Neon branch before migrating. Seed separately when sample data is needed.

The seed is idempotent by fixture IDs. It creates nine categories, five fixture seller profiles, and 23 products, uploading the sample ZIP and artwork into the configured development bucket. It creates no authentication accounts. Sign in through Neon to purchase products or open your own studio. Artwork remains under `frontend/public/mock/` as seed assets; browser mock routing and persona switching have been removed.

## Payments, files, and AI

Set both `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` for hosted checkout. Use Stripe test credentials during development. Forward Stripe events to `POST /api/webhooks/stripe`. The API verifies signatures against the original request bytes and retrieves sessions from Stripe before fulfillment.

Prices are recalculated on the server in integer USD cents and snapshotted on order items. Free orders complete without Stripe. Recent matching pending carts reuse an order; Stripe session creation uses an order-specific idempotency key. Repeated successful callbacks update sales once. Pollen never collects card numbers. Disabled paid checkout reports unavailable.

Deliverables remain private. Downloads require a paid purchase or seller ownership and return five-minute signed URLs. Purchases download the latest product file. Public media redirects only allow the `media/` namespace. Uploads retain the 150 MB per-file limit, one deliverable, one thumbnail, and six screenshots. Multipart arrays (`tags`, `features`, `removeScreenshots`) are JSON strings; numbers and dates are transformed and validated. Failed writes clean up newly uploaded objects.

Gemini is optional. Configure its key and model names to enable it. Recommendations are constrained to catalog candidates, generated JSON is validated, and provider failures use heuristic fallback. ZIP text extraction is bounded. The anonymous assistant permits ten requests per minute per client, with a general API limit as well. Limits are in-process for this single-instance monolith.

## API contracts

The frontend uses ordinary fetch functions and named TypeScript types. Errors have an `error` message and may include `ownedIds` for checkout conflicts. JSON dates are ISO 8601 strings; file sizes are numbers.

Catalog search uses PostgreSQL `websearch_to_tsquery` and supports English word forms, quoted phrases, `OR`, and exclusions prefixed by `-`, plus a title substring fallback. Results are ranked with weighted title, tagline, tags, and description matches.

| Feature         | Routes, prefixed with `/api`                                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| Health          | `GET /health`                                                                                              |
| Accounts        | `GET/PATCH /me`                                                                                            |
| Wishlist        | `GET /wishlist`, `PUT/DELETE /wishlist/:productId`                                                         |
| Catalog         | `GET /categories`, `/stats`, `/products`, `/products/:slug`, `/products/:id/reviews`, `/sellers/:id`       |
| Reviews         | `POST /products/:id/reviews`                                                                               |
| Checkout        | `POST /checkout`, `/checkout/:orderId/stripe`, `/checkout/:orderId/confirm`, `/products/:id/claim`         |
| Payments        | `GET /payments/config`, `POST /webhooks/stripe`                                                            |
| Purchases       | `GET /orders`, `/orders/:id`, `/library`; `POST /downloads/:productId`                                     |
| Seller listings | `GET/POST /seller/products`, `GET/PATCH/DELETE /seller/products/:id`, `PATCH /seller/products/:id/pricing` |
| Reporting       | `GET /seller/stats`, `/seller/orders`, `/seller/reviews`                                                   |
| AI              | `GET /ai/status`, `POST /ai/listing`, `/ai/assistant`                                                      |
| Media           | `GET /media/*key` (redirect)                                                                               |

The simulated `/checkout/:orderId/pay` endpoint is removed. The frontend checkout URL provides hosted-payment retry or an unavailable state.

## Verification

Run from the root:

```sh
npm run typecheck
npm run lint
npm test
npm run test:integration
npm run test:e2e
npm run build
```

Install Chromium once before browser tests:

```sh
npx playwright install chromium
```

Database and browser suites start temporary PostgreSQL when `TEST_DATABASE_URL` is absent, then stop it and remove temporary data. Alternatively provide an isolated database named **pollen_test**. These suites reset that test database; their connection does not use `DATABASE_URL`.

The HTTP suite uses a compiled Nest TestingModule in a native Node process, with Supertest issuing real requests. This avoids Jest VM interop problems between Nest's ESM packages and CommonJS integrations. It tests entity synchronization, search, transactions, authorization, multipart writes, fulfillment, and provider failure handling. The production AppModule is booted separately for health and rate-limit checks.

Browser tests use the same Nest features and PostgreSQL. External identity, storage, payment, and AI use controlled doubles. Test routes and credentials live under `backend/test` and are excluded from production builds. Live cloud credentials and real Stripe transactions require separate verification.

GitHub Actions uses Node 24 and ephemeral PostgreSQL 18, runs the suites, and builds both applications. `npm run format` formats maintained sources; generated contracts retain their generator's formatting.
