[![CI](https://github.com/joshua17574/IsayChicken/actions/workflows/ci.yml/badge.svg)](https://github.com/joshua17574/IsayChicken/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

# Isay Fried Chicken — POS System

A modern, fast, and security-conscious Point of Sale (POS) system for **Isay Fried Chicken**.
Built with Next.js App Router, TypeScript, Auth.js v5, MongoDB/Mongoose, Tailwind CSS, and shadcn/ui.

> Live demo: add your Vercel + MongoDB Atlas URLs here after deployment.

## Screenshots

Screenshots are captured from the local app and should be refreshed whenever the UI changes.

| POS | Kitchen | Dashboard | Receipt |
| --- | --- | --- | --- |
| ![POS screen](docs/screenshots/pos.png) | ![Kitchen display](docs/screenshots/kitchen.png) | ![Dashboard](docs/screenshots/dashboard.png) | ![Receipt](docs/screenshots/receipt.png) |

## Features

- **Authentication & roles** — Auth.js v5 with JWT sessions and 4 roles: Admin, Manager, Cashier, Kitchen Staff. Protected routes via Next.js middleware.
- **Dashboard** — daily sales, orders, pending orders, low-stock alerts, best sellers, 7-day chart, and quick action buttons.
- **POS screen** — product grid with categories, search, cart with quantity + notes + discounts, order types (Dine-in / Takeout / Delivery), customer & table input, payment methods (Cash / GCash / Card / Split), receipt preview, and print.
- **Product management** — CRUD with image URL, price, cost, stock, low-stock alert, category, and availability.
- **Inventory** — automatic stock decrement on sales, restock + adjustment + waste, low-stock callouts, and full inventory log history.
- **Orders** — all/pending/preparing/ready/completed/cancelled views, order detail page with status transitions, generated order numbers, and timestamps.
- **Kitchen display** — large cards, overdue highlighting, special-instructions visible, one-tap status transitions.
- **Customers** — CRUD with phone, address, notes, total orders, total spent. Customers linkable to orders.
- **Reports & analytics** — daily / 7d / 30d / month / yesterday ranges; revenue, profit, average order value; sales by payment & order type; best sellers; CSV/PDF exports.
- **Employees (admin only)** — view, add, edit role, deactivate users.
- **Receipt** — branded, print-friendly 80mm-style receipt with business info, items, totals, payment, thank-you message, and Web Serial thermal-printer scaffold.
- **Settings (admin)** — business info, tax %, currency, low-stock default, receipt footer, payment method toggles.


## Tech stack

- [Next.js 16](https://nextjs.org/) (App Router) + TypeScript
- [Auth.js v5](https://authjs.dev/) with Credentials provider (JWT sessions)
- [MongoDB Atlas](https://www.mongodb.com/atlas) + [Mongoose 8](https://mongoosejs.com/)
- [Tailwind CSS](https://tailwindcss.com/) + shadcn/ui patterns + [Radix UI](https://www.radix-ui.com/)
- [Lucide React](https://lucide.dev/) for icons
- [Recharts](https://recharts.org/) for charts
- [Sonner](https://sonner.emilkowal.ski/) toasts
- [Zod](https://zod.dev/) for validation, [bcrypt](https://github.com/kelektiv/node.bcrypt.js) (native binding) for password hashing

## Quick start

```bash
# 1. Install deps
npm install
# or: pnpm install

# 2. Copy env template and fill in values
cp .env.example .env.local
# edit .env.local and set MONGODB_URI + NEXTAUTH_SECRET

# 3. Seed the database (prints generated one-time passwords)
npm run seed
# or: pnpm seed

# 4. Run the dev server
npm run dev
# or: pnpm dev
```

Open <http://localhost:3000>. You'll be redirected to the login page.

### Seed accounts

The seed script creates local bootstrap users with generated passwords unless you explicitly set `SEED_*_PASSWORD` values.
Generated passwords are printed once by `npm run seed`; store them when they appear.
In production, the seed script fails fast unless every seeded user has an explicit password env var.

| Role | Default username | Password source |
| --- | --- | --- |
| Admin | `isay` | Generated locally or `SEED_ADMIN_PASSWORD` |
| Manager | `manager` | Generated locally or `SEED_MANAGER_PASSWORD` |
| Cashier | `cashier` | Generated locally or `SEED_CASHIER_PASSWORD` |
| Kitchen | `kitchen` | Generated locally or `SEED_KITCHEN_PASSWORD` |

Names and usernames can be customized with matching `SEED_*_NAME` and `SEED_*_USERNAME` env vars.

### Bootstrap admin via env vars

If you deploy to a host where you cannot run `npm run seed` against the live database (for example Vercel), set both `BOOTSTRAP_ADMIN_USERNAME` and `BOOTSTRAP_ADMIN_PASSWORD` in the host's environment variables and redeploy. On the very first sign-in attempt that submits those exact credentials, an admin user is created in the database with that username and password — only if no user with that username exists yet.

```env
BOOTSTRAP_ADMIN_USERNAME=isay
BOOTSTRAP_ADMIN_PASSWORD=replace-with-a-strong-admin-password
# Optional:
# BOOTSTRAP_ADMIN_NAME=Admin
# BOOTSTRAP_ADMIN_BRANCH_ID=main
```

- Existing users are never modified by this mechanism. Changing the env value later will not silently reset an account that is already in the database — rotate the password from the user's profile inside the app instead.
- The variables can be left in place safely once the account exists, but for least privilege you should remove them (or rotate the password in-app and clear the env values) after the initial sign-in.
- Only the admin account is created this way. Use the seed script or the **Employees** page for additional users.

## Security notes

> [!WARNING]
> Before deploying:
>
> 1. Set explicit `SEED_*_PASSWORD` values or skip seeding entirely.
> 2. Immediately rotate or deactivate bootstrap accounts from the **Employees** page.
> 3. Generate a strong `NEXTAUTH_SECRET` (e.g. `openssl rand -base64 32`) — never reuse the value from `.env.example`.
> 4. Restrict access to the seed script in production builds.

Implemented hardening includes generated seed passwords, production seed fail-fast behavior, bcrypt hashing with 12 rounds, JWT sessions, role-based route protection, and per-email/per-IP login throttling.

## Money handling

All money values are stored as integer centavos, not peso decimals. For example, `₱123.45` is persisted as `12345`.

- Use `src/lib/money.ts` helpers (`fromDecimalString`, `toDecimalString`, `add`, `sub`, `mul`, `applyPercent`, `splitEvenly`, and `format`) for every money calculation and display.
- Mongoose money fields use the shared `moneyField()` helper, which validates `Number` values as integer, non-negative centavos.
- Zod server-action inputs use `z.number().int().nonnegative()` via `moneySchema`.
- UI forms accept peso-decimal strings, convert to centavos before calling server actions, and render stored centavos with `Money.format`/`formatCurrency`.
- To migrate a legacy decimal database, run `pnpm tsx scripts/migrate-money-to-centavos.ts --dry-run`, inspect the generated `backups/money-centavos/*.json` dumps and change summary, then rerun without `--dry-run`. Use `--convert-integers` only after confirming the whole database still stores legacy peso values.

## Environment variables

See [`.env.example`](.env.example). Required:

- `MONGODB_URI` — MongoDB Atlas connection string
- `NEXTAUTH_SECRET` — random string used to sign JWTs (`openssl rand -base64 32` is fine)
- `NEXTAUTH_URL` — your app URL, e.g. `http://localhost:3000`

Optional:

- `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` — overrides for the seeded admin account
- `SEED_MANAGER_USERNAME`, `SEED_MANAGER_PASSWORD`, `SEED_MANAGER_NAME` — overrides for the seeded manager account
- `SEED_CASHIER_USERNAME`, `SEED_CASHIER_PASSWORD`, `SEED_CASHIER_NAME` — overrides for the seeded cashier account
- `SEED_KITCHEN_USERNAME`, `SEED_KITCHEN_PASSWORD`, `SEED_KITCHEN_NAME` — overrides for the seeded kitchen account
- The legacy `SEED_*_EMAIL` variables are still honored as fallbacks for `SEED_*_USERNAME`
- `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_PASSWORD`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_BRANCH_ID` — env-driven bootstrap admin (see [Bootstrap admin via env vars](#bootstrap-admin-via-env-vars))
- `PAYMONGO_SECRET_KEY`, `PAYMONGO_PUBLIC_KEY`, `PAYMONGO_WEBHOOK_SECRET` — sandbox/production PayMongo credentials
- `TRUST_PROXY_HEADERS` — set to `true` behind a trusted reverse proxy

## Project structure

```
src/
├── app/
│   ├── (dashboard)/           # Authenticated app shell with sidebar
│   │   ├── dashboard/         # Overview, KPIs, charts
│   │   ├── pos/               # POS order screen
│   │   ├── orders/            # All orders + detail page
│   │   ├── kitchen/           # Kitchen display
│   │   ├── products/          # Product CRUD
│   │   ├── inventory/         # Stock + logs
│   │   ├── customers/         # Customer CRUD
│   │   ├── reports/           # Sales analytics
│   │   ├── employees/         # User management (admin)
│   │   ├── settings/          # Business / payment settings (admin)
│   │   └── audit/             # Audit log review (admin)
│   ├── api/auth/[...nextauth] # Auth.js route handler
│   ├── login/                 # Login page
│   ├── layout.tsx             # Root layout + providers
│   └── globals.css            # Theme + print styles
├── components/
│   ├── ui/                    # shadcn-style primitives
│   ├── layout/                # Sidebar, topbar
│   ├── pos/                   # POS UI
│   ├── orders/                # Order tables, status badge
│   ├── products/              # Product form
│   ├── inventory/             # Adjust stock form
│   ├── kitchen/               # Kitchen board
│   ├── customers/             # Customer form
│   ├── employees/             # User form
│   ├── reports/               # Range filter
│   └── settings/              # Settings form
├── lib/
│   ├── auth.ts                # NextAuth options + helpers
│   ├── mongodb.ts             # Mongoose connection
│   ├── constants.ts           # Roles, enums, defaults
│   ├── serializers.ts         # Mongoose ↔ plain object
│   └── utils.ts               # Formatting helpers
├── models/                    # Mongoose schemas
├── server/                    # Server actions (CRUD, inventory, analytics)
├── middleware.ts              # Auth route protection
└── types/                     # Shared TS types
scripts/seed.ts                # Seed script for products, users, settings
```

## Development workflow

```bash
npm run dev       # Start dev server (Next.js)
npm run build     # Production build
npm run start     # Run production server
npm run lint      # Lint with ESLint
npm run seed      # Seed the database
npm run test:e2e  # Playwright E2E smoke test with axe checks
```

## Branding

- Primary green `#16A34A`
- Dark green `#166534`
- Light green `#DCFCE7`
- Accent yellow `#FACC15`
- Accent orange `#FB923C`
- Neutral background `#F8FAFC`

## Testing

This project uses [Vitest](https://vitest.dev/) for unit tests and [Playwright](https://playwright.dev/) with axe-core for E2E/accessibility smoke testing.

```bash
npm test            # Run unit tests once
npm run test:watch  # Watch mode
npm run test:coverage   # Generate coverage report (HTML + lcov)
npm run test:e2e        # Login → POS order → kitchen flow + accessibility checks
```

Tests live next to the code they cover, under `src/**/__tests__/*.test.ts`.
Coverage includes money/stock validation, authentication throttling, permissions, rate limiting, and order workflow rules.

## CI

Every push to `main` and every pull request runs through [GitHub Actions](.github/workflows/ci.yml):

1. `npm ci`
2. `npm run lint`
3. `npm run typecheck`
4. `npm test`
5. `npm run test:e2e`
6. `npm run build`

Dependabot is configured (`.github/dependabot.yml`) to open grouped weekly PRs for npm dependencies and monthly PRs for GitHub Actions.

## Release notes

See [CHANGELOG.md](CHANGELOG.md) for completed hardening and product improvements.

## Deployment

1. Create a MongoDB Atlas database and set `MONGODB_URI`.
2. Deploy the app to Vercel with `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, and seed/password variables set.
3. Run `npm run seed` once against the production database with explicit `SEED_*_PASSWORD` values.
4. Add the deployed URL to the live demo link above.

## License

[MIT](LICENSE) © Joshua Arca
