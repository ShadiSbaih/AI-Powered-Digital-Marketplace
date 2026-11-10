# Facet — AI-Powered Digital Product Marketplace

[![Stack](https://img.shields.io/badge/Stack-React%2019%20%7C%20Express%205%20%7C%20Tailwind%20v4-blue.svg)](#technology-stack)
[![Database](https://img.shields.io/badge/Database-Neon%20PostgreSQL-00E599.svg)](#database-design--schema)
[![AI](https://img.shields.io/badge/AI-Google%20Gemini%202.5-4285F4.svg)](#2-ai-powered-intelligence-google-gemini)
[![Payments](https://img.shields.io/badge/Payments-Stripe-635BFF.svg)](#4-checkout-payments--digital-fulfillment)
[![Storage](https://img.shields.io/badge/Storage-S3--Compatible%20Object%20Storage-FF9900.svg)](#4-checkout-payments--digital-fulfillment)

A production-grade, full-stack digital product marketplace engineered for independent digital creators and buyers. Independent creators can publish UI kits, templates, fonts, icon sets, audio assets, and presets. The platform features real-time seller analytics, Stripe-powered payments, secure cryptographic download delivery, and integrated Google Gemini generative AI for automated listing synthesis and grounded catalog shopping recommendations.

---

## Table of Contents

- [Architectural Overview](#architectural-overview)
- [Key Features & Functional Capabilities](#key-features--functional-capabilities)
- [Technology Stack](#technology-stack)
- [Database Design & Schema](#database-design--schema)
- [Repository Structure](#repository-structure)
- [Environment Configuration](#environment-configuration)
- [Installation & Getting Started](#installation--getting-started)
- [Operational Modes: Mock vs. Live](#operational-modes-mock-vs-live)
- [API Reference](#api-reference)
- [Security & Compliance](#security--compliance)
- [License](#license)

---

## Architectural Overview

Facet is structured as a decoupled full-stack monorepo featuring a Vite-powered React 19 Single Page Application (SPA) on the frontend and an Express 5 REST API on the backend, integrated with Neon serverless Postgres, Neon Auth, S3-compatible object storage, Google Gemini, and Stripe.

```mermaid
flowchart TD
    subgraph Client["Client Tier (Frontend - React 19 + Vite)"]
        UI["React SPA & Tailwind v4"]
        CartContext["Cart & Session Management"]
        AuthClient["Neon Auth Client (@neondatabase/auth)"]
    end

    subgraph Gateway["API Gateway Tier (Express 5 - Node.js)"]
        Proxy["Vite Dev Proxy (/api -> :4000)"]
        Router["Express Router & Zod Validation"]
        JWTMiddleware["Neon Auth JWKS Validator (jose)"]
        MulterMiddleware["Multer In-Memory Asset Parser"]
    end

    subgraph Services["Service Tier"]
        AI["Gemini Service (@google/genai)"]
        Payments["Stripe Payment Service"]
        Storage["S3 Storage Client (AWS SDK v3)"]
        Fulfillment["Digital Fulfillment Engine"]
    end

    subgraph Data["Persistence & Cloud Infrastructure"]
        Postgres[("Neon PostgreSQL\n(Full-Text Search / GIN Index)")]
        S3Bucket[("Private S3-Compatible Bucket\n(Signed 5-Min URLs)")]
        StripeCloud["Stripe API & Webhooks"]
        GeminiAPI["Google Gemini 2.5 Flash"]
    end

    UI --> Proxy
    Proxy --> Router
    Router --> JWTMiddleware
    Router --> MulterMiddleware
    JWTMiddleware --> Services
    MulterMiddleware --> Services

    Services --> AI --> GeminiAPI
    Services --> Payments --> StripeCloud
    Services --> Storage --> S3Bucket
    Services --> Fulfillment --> Postgres
    Router --> Postgres
```

---

## Key Features & Functional Capabilities

Facet is built as a complete, modern digital marketplace designed to empower independent creators to monetize their work while providing buyers with a smooth, reliable shopping and discovery experience. Below is a detailed functional breakdown of everything the platform offers:

### 1. 🛍️ Buyer Experience & Discovery

* **Diverse Digital Asset Catalog**:
  * **8 Specialized Categories**: Browse and discover digital products organized across UI Kits, Code Templates, Icon Sets, Fonts, E-Books & Guides, Notion Templates, Audio Assets, and Design/Photography Presets.
  * **Curated Showcases**: The home page features handpicked sections including trending assets, recent community releases, best-value deals, and featured creator spotlights.
  * **Category Counters & Tags**: Visual category pills with live product counts let users quickly gauge catalog depth.

* **Smart Search & Granular Filtering**:
  * **Instant Keyword Search**: Search across product titles, taglines, long-form descriptions, and creator tags simultaneously.
  * **Budget & Price Brackets**: Quickly isolate products with one-click budget filters (Under $20, $20–$50, $50–$100, $100+), as well as a dedicated filter to find 100% free community resources.
  * **Quality Thresholds**: Filter by verified customer ratings (e.g., 3.0+, 4.0+, or 4.5+ stars) to find top-tier assets.
  * **Promotional Deals Filter**: One-click toggle to highlight products with active time-limited sales and discounts.
  * **Multi-Criteria Sorting**: Sort catalog results on the fly by *Most Popular*, *Highest Rated*, *Newest Arrivals*, *Price: Low to High*, or *Price: High to Low*.

* **Rich Product Detail Pages**:
  * **Interactive Media Gallery**: High-resolution cover images and an interactive multi-screenshot gallery allowing buyers to inspect assets and previews up close before making a purchase.
  * **Comprehensive Technical Specs**: Clear details on file types included, download file sizes, supported software (Figma, React, Tailwind, etc.), version numbers, and included deliverables.
  * **Creator Profile Cards**: Display the creator's store name, avatar, bio, and total products, making it easy to discover more work from favorite creators.
  * **Transparent Pricing & Sale Countdown**: Clear visibility into regular prices, active discount percentages, and automated countdown indicators for limited-time promotions.

* **Social Proof & Verified Customer Reviews**:
  * **Transparent 5-Star Ratings**: View the cumulative rating average and total review count for every product.
  * **Verified Purchase Feedback**: Detailed written customer reviews sharing hands-on impressions and asset quality.
  * **Easy Review Submission**: Buyers can easily rate (1 to 5 stars), title, and submit detailed feedback for products they've purchased directly from their library or product pages.

* **Personal Wishlists**:
  * **One-Click Save**: Heart any product across catalog cards or product pages to save it to a personal collection.
  * **Wishlist Management**: A dedicated Wishlist view lets shoppers keep track of products they intend to purchase later or move them straight to the shopping cart with a single click.

* **Frictionless Shopping Cart**:
  * **Multi-Item Cart**: Add products from multiple creators into a single unified cart and checkout in one seamless transaction.
  * **Automatic Discount Application**: Real-time calculations display original retail prices, applied promotional discounts, and exact total savings.

---

### 2. 🤖 AI-Powered Intelligence (Google Gemini)

* **Conversational AI Shopping Assistant (In-Store Concierge)**:
  * **Natural Language Needs Analysis**: Shoppers can converse naturally about what they are building or seeking in plain English (e.g., *"I'm designing a health and fitness mobile app in dark mode and need a clean UI kit and minimalist icons under $35"*).
  * **Grounded Catalog Recommendations**: Unlike generic AI chatbots, the assistant queries the live marketplace database in real time. It recommends only genuine, in-stock products with active prices, ratings, and a tailored explanation of why each item fits the buyer's exact project.
  * **Interactive Product Cards**: Suggested products appear directly in the conversation with thumbnail previews, prices, star ratings, and direct links to view or buy.
  * **Intelligent Follow-Up Prompts**: Generates contextual follow-up chips that buyers can click to refine results (e.g., *"Show me cheaper alternatives"* or *"Do you have anything compatible with Figma?"*).
  * **Homepage Deep-Linking**: Search directly from the main hero search bar to launch into a personalized AI shopping consultation instantly.

* **Automated AI Listing Generator for Creators**:
  * **Zero-Effort Listing Creation**: Eliminates writer's block and repetitive manual data entry when publishing new products.
  * **Intelligent File & Archive Inspection**: Creators simply drop their packaged digital deliverable (.zip archive) and optional working notes or title. The AI inspects the internal files, folder structures, and bundled documentation to deduce the asset's true contents.
  * **Complete End-to-End Listing Generation**: Automatically drafts all essential listing components in seconds:
    * **Catchy Product Title**: Market-ready, professional naming.
    * **Engaging Tagline**: Concise one-sentence summary highlighting the core value proposition.
    * **Comprehensive Description**: Formatted Markdown copy covering features, included files, and use cases.
    * **Key Feature Highlights**: Bulleted list of the top benefits and specifications.
    * **Searchable Tags**: Relevant category tags and discovery keywords.
    * **Target Audience Definition**: Clear classification of who benefits most from the asset (e.g., UI/UX Designers, SaaS Founders, Mobile Developers).
    * **Suggested Market Price**: Data-informed pricing suggestion calibrated to asset complexity and market standards.
  * **Full Creative Control**: All generated fields populate directly into the editable listing form, giving the seller complete freedom to adjust, refine, or regenerate before saving.

---

### 3. 🎨 Creator Studio & Storefront Management

* **Frictionless Seller Onboarding**:
  * **Instant Storefront Setup**: Any registered user can become a seller in seconds without complicated approval delays.
  * **Custom Store Identity**: Creators configure their public store name, custom storefront handle, and biography to establish their brand identity on the marketplace.

* **End-to-End Product Lifecycle Management**:
  * **Draft & Publish Workflow**: Work privately on listings in draft mode and publish them live to the marketplace only when ready.
  * **Asset & Cover Uploader**: Drag-and-drop file uploaders for primary cover images, multi-screenshot galleries, and downloadable digital deliverable packages (.zip).
  * **Catalog Control**: Easily update prices, edit descriptions, upload new file versions, or archive/delete listings at any time.

* **Promotional Pricing & Flash Sales**:
  * **Custom Discount Percentages**: Set promotional sale discounts (e.g., 20% off) to run promotions or reward early adopters.
  * **Automated Expiration Timers**: Set a specific end date for promotions (`discount_ends_at`). The platform automatically displays promotional countdown badges to buyers and restores regular list pricing when the sale expires.

* **Comprehensive Financial Analytics & Insights**:
  * **Executive Performance Metrics**: Instant overview of Total Net Revenue, Total Units Sold, and 30-day percentage growth comparisons.
  * **Interactive Revenue Timeline**: Visual daily earnings chart showing historical sales trends and revenue momentum over time.
  * **Top Sellers Breakdown**: Ranked visibility into which products generate the highest sales volume and earnings.
  * **Live Customer Order Stream**: Real-time list of all incoming customer purchases, including order dates, transaction totals, and buyer details.
  * **Store Reviews Manager**: Centralized feed of customer reviews and ratings left across all the creator's products to monitor buyer satisfaction.

---

### 4. 💳 Checkout, Payments & Digital Fulfillment

* **Stripe-Powered Global Payments**:
  * **Trusted & Secure Checkout**: Seamless card payments powered by Stripe, accepting major international credit and debit cards.
  * **Tamper-Proof Pricing**: Server-verified order processing ensures that list prices and active discounts cannot be manipulated on the client side.
  * **Instant Receipts**: Formal digital order receipts generated immediately upon completed payment.

* **Buyer Digital Library ("My Library")**:
  * **Permanent Digital Vault**: Centralized account dashboard displaying all digital products the customer has ever purchased or claimed.
  * **Product Details at a Glance**: Quick access to file names, download sizes, version numbers, seller names, and purchase dates.
  * **One-Click Re-Downloads**: Re-download purchased digital deliverables at any time in the future without additional charges.

* **Secure, Anti-Piracy File Delivery**:
  * **Private Cloud Storage**: Product deliverable archives (.zip) are securely stored in private cloud object storage and are never exposed via public URLs.
  * **Expiring Download Links**: When an authorized buyer clicks "Download", the system generates a secure, cryptographically signed download link that expires after 5 minutes.
  * **Anti-Leeching Protection**: Download links cannot be shared publicly, scraped, or accessed by unauthorized users, protecting creator assets from piracy.

* **Order History & Receipts**:
  * Dedicated transaction history with unique receipt numbers, date stamps, payment status, and itemized purchase summaries.

---

### 5. 👤 Accounts, Personas & Developer Experience

* **User Accounts & Profile Management**:
  * Fast sign-up, sign-in, and persistent session management.
  * Customizable user profile avatars, names, and creator bios.
  * Unified buyer/seller account model: a single account can purchase assets, build a personal library, and run a digital storefront without separate logins.

* **One-Click Persona Switcher (Demo / Testing)**:
  * Built-in demo switcher allowing developers, reviewers, and evaluators to instantly swap between different personas (e.g., Casual Buyer vs. Store Owner) with a single click.
  * Facilitates instant role testing without repeatedly logging out and re-authenticating.

* **Full Offline / Mock Engine**:
  * Self-contained in-browser mock mode equipped with pre-seeded products, reviews, and creator data.
  * Enables complete functional exploration—from catalog search and cart checkout to seller studio analytics and listing drafting—entirely offline without connecting to external cloud services or payment gateways.

---

## Technology Stack

| Domain | Technology | Purpose |
|---|---|---|
| **Frontend Framework** | React 19 | Declarative UI and component architecture |
| **Build & Tooling** | Vite 8 + Oxlint | Ultra-fast HMR bundler and high-performance linter |
| **Styling & Design** | Tailwind CSS v4 + Lucide Icons | Modern utility-first CSS and iconography |
| **Client State & Cache**| TanStack Query v5 (React Query) | Server-state caching, background revalidation |
| **Client Routing** | React Router v8 | Single Page Application route management |
| **Backend Framework** | Node.js (ESM) + Express 5 | High-throughput asynchronous REST API |
| **Database & ORM** | Neon PostgreSQL (`pg` pool) | Serverless relational database with full-text search |
| **Authentication** | Neon Auth (`@neondatabase/auth`, `jose`)| Identity provider, OAuth/passkey, and JWKS verification |
| **Object Storage** | AWS S3 SDK v3 (`@aws-sdk/client-s3`) | Private asset storage and presigned download links |
| **Artificial Intelligence**| Google Gemini 2.5 Flash (`@google/genai`)| Structured multimodal LLM processing |
| **Payment Gateway** | Stripe SDK (`stripe`) | Payment intents, checkout sessions, and webhooks |
| **Validation** | Zod 4 | Runtime request payload validation and schema generation |
| **File Processing** | Multer 2 + AdmZip | Multipart form-data parsing and archive inspection |

---

## Database Design & Schema

The relational schema is implemented in PostgreSQL with foreign key cascades and integrity constraints:

```mermaid
erDiagram
    profiles ||--o{ products : "authors / sells"
    profiles ||--o{ orders : "places as buyer"
    profiles ||--o{ reviews : "writes"
    profiles ||--o{ wishlist_items : "saves"
    profiles ||--o{ download_events : "triggers"
    categories ||--o{ products : "classifies"
    products ||--o{ order_items : "contained in"
    products ||--o{ reviews : "receives"
    products ||--o{ wishlist_items : "target of"
    products ||--o{ download_events : "accessed in"
    orders ||--|{ order_items : "comprises"

    profiles {
        TEXT id PK
        TEXT email
        TEXT name
        TEXT avatar_url
        BOOLEAN is_seller
        TEXT store_name
        TEXT bio
        TIMESTAMPTZ created_at
    }

    categories {
        SERIAL id PK
        TEXT slug UK
        TEXT name
        TEXT description
        INT sort_order
    }

    products {
        UUID id PK
        TEXT seller_id FK
        INT category_id FK
        TEXT slug UK
        TEXT title
        TEXT tagline
        TEXT description
        TEXT[] features
        TEXT[] tags
        INT price_cents
        INT discount_percent
        TIMESTAMPTZ discount_ends_at
        TEXT status
        TEXT file_key
        TSVECTOR search
        INT sales_count
        NUMERIC rating_avg
    }

    orders {
        UUID id PK
        TEXT receipt_number UK
        TEXT buyer_id FK
        TEXT status
        INT subtotal_cents
        INT discount_cents
        INT total_cents
        TEXT payment_provider
        TEXT payment_ref
        TIMESTAMPTZ paid_at
    }

    order_items {
        UUID id PK
        UUID order_id FK
        UUID product_id FK
        TEXT seller_id FK
        TEXT title
        INT unit_price_cents
    }

    reviews {
        UUID id PK
        UUID product_id FK
        TEXT user_id FK
        INT rating
        TEXT title
        TEXT body
        TIMESTAMPTZ created_at
    }

    wishlist_items {
        TEXT user_id PK,FK
        UUID product_id PK,FK
        TIMESTAMPTZ created_at
    }

    download_events {
        BIGSERIAL id PK
        TEXT user_id FK
        UUID product_id FK
        TIMESTAMPTZ created_at
    }
```

---

## Repository Structure

```text
.
├── .gitignore                      # Root Git exclusion rules (secrets, dependencies)
├── README.md                       # Master full-stack project documentation
│
├── backend/                        # Express 5 REST API service
│   ├── .env.example                # Backend environment configuration template
│   ├── .gitignore                  # Backend specific exclusions
│   ├── package.json                # Server dependencies and lifecycle scripts
│   └── src/
│       ├── config.js               # Centralized typed environment parsing
│       ├── server.js               # Express application initialization & middleware
│       ├── db/
│       │   ├── pool.js             # Neon Postgres connection pool
│       │   ├── schema.sql          # Relational DDL definitions & indexes
│       │   ├── migrate.js          # Automated database schema migration runner
│       │   ├── covers.js           # Demo product cover seeds
│       │   └── avatars.js          # Demo profile avatar seeds
│       ├── middleware/
│       │   ├── auth.js             # JWT bearer verification via Neon Auth JWKS
│       │   └── upload.js           # Multer file upload handlers (assets & covers)
│       ├── routes/
│       │   ├── accounts.js         # User profiles, seller status, wishlists
│       │   ├── catalog.js          # Product browsing, full-text search, reviews
│       │   ├── seller.js           # Seller studio CRUD, analytics, asset uploads
│       │   ├── orders.js           # Order placement, history, download URLs
│       │   ├── stripe-webhook.js   # Stripe event signature verification
│       │   └── ai.js               # Gemini assistant & listing generator routes
│       └── services/
│           ├── ai.js               # Google Gemini integration & Zod schemas
│           ├── fulfillment.js      # Post-purchase order completion
│           ├── payments.js         # Demo card processor (no-Stripe mode)
│           ├── pricing.js          # Server-authoritative price & discount calculations
│           ├── serialize.js        # DTO formatters and sanitizers
│           ├── storage.js          # S3 client and 5-minute presigned URL generator
│           └── stripe.js           # Official Stripe SDK client wrapper
│
└── frontend/                       # React 19 Client SPA
    ├── .env.example                # Client environment configuration template
    ├── .gitignore                  # Frontend specific exclusions
    ├── .oxlintrc.json              # Oxlint linter rules
    ├── index.html                  # HTML entry point
    ├── package.json                # Client dependencies and build scripts
    ├── vite.config.js              # Vite bundler configuration & /api proxy
    ├── public/                     # Static assets (favicons, mock previews)
    └── src/
        ├── main.jsx                # Application root with TanStack Query provider
        ├── App.jsx                 # Client router configuration
        ├── index.css               # Tailwind CSS v4 design tokens and theme
        ├── components/             # Reusable UI components
        │   ├── ui.jsx              # Primitives (Button, Dialog, Input, Badge)
        │   ├── Layout.jsx          # Header, navigation, search bar, footer
        │   ├── ProductCard.jsx     # Catalog listing card with badges & ratings
        │   ├── FacetCover.jsx      # Aspect-ratio image display with fallbacks
        │   ├── CategoryIcon.jsx    # SVG icons for product categories
        │   └── RevenueChart.jsx    # SVG daily earnings visualizer
        ├── lib/                    # Core utilities and client services
        │   ├── api.js              # Fetch client communicating with backend
        │   ├── auth.js             # Neon Auth client integration
        │   ├── cart.jsx            # Cart context and localStorage persistence
        │   ├── downloads.js        # Browser download stream trigger
        │   ├── format.js           # Currency, date, and byte size formatters
        │   ├── session.js          # Client session storage wrapper
        │   └── toast.jsx           # Global toast notifications system
        ├── pages/                  # Route views
        │   ├── Home.jsx            # Landing page with curated showcases
        │   ├── Browse.jsx          # Search and multi-filter discovery view
        │   ├── ProductDetail.jsx   # Product showcase, specs, and reviews
        │   ├── Cart.jsx            # Shopping cart overview
        │   ├── Checkout.jsx        # Stripe card payment and billing details
        │   ├── Orders.jsx          # Order history and receipts
        │   ├── Library.jsx         # User's digital assets library with download buttons
        │   ├── Auth.jsx            # Sign-in / registration modal
        │   ├── Assistant.jsx       # Conversational AI shopping assistant
        │   └── studio/
        │       ├── Studio.jsx      # Seller dashboard and analytics
        │       └── ProductEditor.jsx # Product publisher & AI copywriter
        └── mock/                   # In-browser mock layer for offline development
            ├── data.json           # Sample marketplace catalog
            ├── db.js               # In-memory reactive state
            ├── auth.js             # Stand-in auth provider
            ├── ai.js               # Heuristic fallback AI rules
            └── server.js           # Standalone mock request router
```

---

## Environment Configuration

### 1. Backend (`backend/.env`)

Copy the example template to create your local backend environment configuration:

```bash
cp backend/.env.example backend/.env
```

| Variable | Description | Example / Default |
|---|---|---|
| `PORT` | API server listening port | `4000` |
| `CLIENT_ORIGIN` | Allowed CORS frontend origin | `http://localhost:5173` |
| `DATABASE_URL` | Neon PostgreSQL pooled connection string | `postgresql://user:pass@ep-pooler.neon.tech/neondb?sslmode=require` |
| `NEON_AUTH_URL` | Neon Auth instance endpoint URL | `https://auth.your-neon-domain.tech` |
| `AWS_ENDPOINT_URL_S3` | S3-compatible storage endpoint URL | `https://storage.neon.tech` |
| `AWS_ACCESS_KEY_ID` | Storage access key credential | `your_access_key` |
| `AWS_SECRET_ACCESS_KEY`| Storage secret key credential | `your_secret_key` |
| `AWS_REGION` | Storage region | `us-east-1` |
| `S3_BUCKET` | Destination bucket name for digital assets | `facet-marketplace-assets` |
| `STRIPE_SECRET_KEY` | Stripe secret API key (Test or Live mode) | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET`| Stripe webhook signature signing secret | `whsec_...` |
| `GEMINI_API_KEY` | Google Gemini API key | `AIzaSy...` |
| `GEMINI_MODEL` | Primary Gemini model identifier | `gemini-2.5-flash` |
| `GEMINI_FALLBACK_MODEL`| Fallback Gemini model identifier | `gemini-2.0-flash` |

### 2. Frontend (`frontend/.env`)

Copy the frontend example template:

```bash
cp frontend/.env.example frontend/.env
```

| Variable | Description | Example / Default |
|---|---|---|
| `VITE_NEON_AUTH_URL` | Neon Auth instance URL for client authentication | `https://auth.your-neon-domain.tech` |

---

## Installation & Getting Started

### Prerequisites
- **Node.js**: Version 20.x or higher
- **Package Manager**: `npm` (v10+) or `pnpm`
- **Neon Account**: For Postgres, Neon Auth, and Object Storage credentials
- **Google AI Studio Account**: For a Gemini API Key

### Step 1: Install Dependencies

Install packages in both the backend and frontend workspaces:

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### Step 2: Initialize Database Schema

Execute the migration script against your Neon Postgres database:

```bash
cd backend
npm run db:migrate
```
*This establishes all relational tables, extensions (`pgcrypto`), full-text search vectors, and GIN indexes.*

Optionally load the demo catalog (categories, five demo studios, 23 products with covers, and reviews):

```bash
npm run db:seed
```

### Step 3: Launch the Services

**Terminal 1 — Backend API Server:**
```bash
cd backend
npm run dev
```
*The API will start at `http://localhost:4000` and report active connections for Storage, Stripe, and Gemini.*

**Terminal 2 — Frontend Application:**
```bash
cd frontend
npm run dev
```
*The Vite development server will open at `http://localhost:5173`. Vite automatically proxies `/api` calls directly to `http://localhost:4000`.*

---

## Operational Modes: Mock vs. Live

Facet includes an in-browser mock engine enabling front-of-house UI evaluation and rapid frontend styling without running a backend or third-party cloud services.

### Switching Between Modes

The mode is controlled via two files in `frontend/src/lib/`:

| File | Live Mode (Default) | Mock Mode (Offline Browser) |
|---|---|---|
| `frontend/src/lib/api.js` | Direct `fetch()` calls to `/api/*` proxied to Express | Uses `mockRequest()` from `src/mock/server.js` |
| `frontend/src/lib/auth.js` | `@neondatabase/auth` client | Uses mock auth client from `src/mock/auth.js` |

To run strictly in mock mode without any backend infrastructure:
1. Open `frontend/src/lib/api.js`, comment out the `REAL` section, and uncomment the `MOCK` section.
2. Open `frontend/src/lib/auth.js`, comment out the `REAL` section, and uncomment the `MOCK` section.
3. Start the frontend: `npm run dev` in `frontend/`. All purchases, cart items, reviews, and studio listings will persist directly in browser `localStorage`.

---

## API Reference

### Catalog & Discovery
| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/categories` | Retrieve all product categories | No |
| `GET` | `/api/products` | Query catalog with search, filters, and pagination | No |
| `GET` | `/api/products/:slug` | Retrieve full product details and reviews | No |
| `POST` | `/api/products/:id/reviews` | Submit product review (Rating: 1–5) | Yes |

### Accounts & Wishlists
| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/account/profile` | Retrieve authenticated user profile | Yes |
| `PATCH` | `/api/account/profile` | Update user profile data | Yes |
| `POST` | `/api/account/become-seller` | Activate seller capabilities and store name | Yes |
| `GET` | `/api/account/wishlist` | Retrieve buyer's wishlisted product items | Yes |
| `POST` | `/api/account/wishlist/:id` | Add or remove product from wishlist | Yes |

### Orders & Checkout
| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/checkout` | Create Stripe checkout session or demo order | Yes |
| `GET` | `/api/orders` | Retrieve authenticated user purchase history | Yes |
| `GET` | `/api/orders/:id` | Retrieve single order receipt and download items | Yes |
| `POST` | `/api/orders/:id/download/:productId`| Request 5-minute signed S3 download URL | Yes |
| `POST` | `/api/webhooks/stripe` | Stripe signature-verified payment webhook | Stripe Signature |

### Seller Studio
| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/seller/metrics` | Retrieve seller revenue, charts, and orders | Yes (Seller) |
| `GET` | `/api/seller/products` | Retrieve all listings owned by seller | Yes (Seller) |
| `POST` | `/api/seller/products` | Create a new digital product listing | Yes (Seller) |
| `PATCH` | `/api/seller/products/:id` | Update pricing, discounts, and metadata | Yes (Seller) |
| `DELETE`| `/api/seller/products/:id` | Archive or delete product listing | Yes (Seller) |
| `POST` | `/api/seller/upload` | Multipart upload for cover, screens, or ZIP archive | Yes (Seller) |

### Artificial Intelligence (Gemini)
| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/ai/assistant` | Conversational shopping query with catalog grounding | No / Optional |
| `POST` | `/api/ai/generate-listing`| Synthesize listing metadata from uploaded ZIP structure| Yes (Seller) |

---

## Security & Compliance

1. **Short-Lived Signed URLs**: Digital assets are never made public. S3 download URLs are generated with a strict 5-minute Time-To-Live (TTL) and verified against the authenticated user's order history.
2. **Cryptographic Webhook Verification**: Stripe webhooks require valid `stripe-signature` headers validated against `STRIPE_WEBHOOK_SECRET` before triggering order fulfillment.
3. **Stateless JWT Authorization**: API routes verify RS256 JWT tokens using Neon Auth JWKS keys, avoiding shared symmetric secrets.
4. **Environment Isolation**: Production credentials (`.env`) are strictly excluded from source control.
5. **Runtime Validation**: Every API mutation is validated against explicit Zod schemas to protect against prototype pollution and malformed payloads.

---

## License

This project is licensed under the [MIT License](LICENSE).

