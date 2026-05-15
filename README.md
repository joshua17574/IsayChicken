[![CI](https://github.com/joshua17574/IsayChicken/actions/workflows/ci.yml/badge.svg)](https://github.com/joshua17574/IsayChicken/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

# Isay Fried Chicken — POS System

A modern, fast, and production-ready Point of Sale (POS) system for **Isay Fried Chicken**.
Built with Next.js App Router, TypeScript, NextAuth.js, MongoDB/Mongoose, Tailwind CSS, and shadcn/ui.

## Features

- **Authentication & roles** — NextAuth.js with JWT sessions and 4 roles: Admin, Manager, Cashier, Kitchen Staff. Protected routes via Next.js proxy.
- **Dashboard** — daily sales, orders, pending orders, low-stock alerts, best sellers, 7-day chart, and quick action buttons.
- **POS screen** — product grid with categories, search, cart with quantity + notes + discounts, order types (Dine-in / Takeout / Delivery), customer & table input, payment methods (Cash / GCash / Card / Split), receipt preview, and print.
- **Product management** — CRUD with image URL, price, cost, stock, low-stock alert, category, and availability.
- **Inventory** — automatic stock decrement on sales, restock + adjustment + waste, low-stock callouts, and full inventory log history.
- **Orders** — all/pending/preparing/ready/completed/cancelled views, order detail page with status transitions, generated order numbers, and timestamps.
- **Kitchen display** — large cards, overdue highlighting, special-instructions visible, one-tap status transitions.
- **Customers** — CRUD with phone, address, notes, total orders, total spent. Customers linkable to orders.
- **Reports & analytics** — daily / 7d / 30d / month / yesterday ranges; revenue, profit, average order value; sales by payment & order type; best sellers.
- **Employees (admin only)** — view, add, edit role, deactivate users.
- **Receipt** — branded, print-friendly 80mm-style receipt with business info, items, totals, payment, and thank-you message.
- **Settings (admin)** — business info, tax %, currency, low-stock default, receipt footer, payment method toggles.

## Tech stack

- [Next.js 16](https://nextjs.org/) (App Router) + TypeScript
- [NextAuth.js 4](https://next-auth.js.org/) with Credentials provider (JWT sessions)
- [MongoDB Atlas](https://www.mongodb.com/atlas) + [Mongoose 8](https://mongoosejs.com/)
- [Tailwind CSS](https://tailwindcss.com/) + shadcn/ui patterns + [Radix UI](https://www.radix-ui.com/)
- [Lucide React](https://lucide.dev/) for icons
- [Recharts](https://recharts.org/) for charts
- [Sonner](https://sonner.emilkowal.ski/) toasts
- [Zod](https://zod.dev/) for validation, [bcryptjs](https://github.com/dcodeIO/bcrypt.js) for password hashing

## Quick start

```bash
# 1. Install deps
npm install

# 2. Copy env template and fill in values
cp .env.example .env.local
# edit .env.local and set MONGODB_URI + NEXTAUTH_SECRET

# 3. Seed the database (creates admin + sample products + categories + settings)
npm run seed

# 4. Run the dev server
npm run dev
```

Open <http://localhost:3000>. You'll be redirected to the login page.

### Default seed accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@isaychicken.com` | `admin123` |
| Manager | `manager@isaychicken.com` | `password123` |
| Cashier | `cashier@isaychicken.com` | `password123` |
| Kitchen | `kitchen@isaychicken.com` | `password123` |

These can be customised via `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and `SEED_ADMIN_NAME` env vars.

## Security notes

> [!WARNING]
> **The seed accounts above use default passwords meant only for local development.**
> Before deploying:
>
> 1. Override `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` env vars (or skip seeding entirely).
> 2. Immediately rotate the manager / cashier / kitchen passwords from the **Employees** page.
> 3. Generate a strong `NEXTAUTH_SECRET` (e.g. `openssl rand -base64 32`) — never reuse the value from `.env.example`.
> 4. Restrict access to the seed script in production builds.

Planned hardening (see *Roadmap* below): per-IP login rate limiting and a forced password rotation flow for seeded accounts.

## Environment variables

See [`.env.example`](.env.example). Required:

- `MONGODB_URI` — MongoDB Atlas connection string
- `NEXTAUTH_SECRET` — random string used to sign JWTs (`openssl rand -base64 32` is fine)
- `NEXTAUTH_URL` — your app URL, e.g. `http://localhost:3000`

Optional:

- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` — overrides for the seeded admin account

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
│   │   └── settings/          # Business / payment settings (admin)
│   ├── api/auth/[...nextauth] # NextAuth handler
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
├── proxy.ts                   # Auth route protection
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
```

## Branding

- Primary green `#16A34A`
- Dark green `#166534`
- Light green `#DCFCE7`
- Accent yellow `#FACC15`
- Accent orange `#FB923C`
- Neutral background `#F8FAFC`

## Testing

This project uses [Vitest](https://vitest.dev/) for unit tests.

```bash
npm test            # Run unit tests once
npm run test:watch  # Watch mode
npm run test:coverage   # Generate coverage report (HTML + lcov)
```

Tests live next to the code they cover, under `src/**/__tests__/*.test.ts`.

## CI

Every push to `main` and every pull request runs through [GitHub Actions](.github/workflows/ci.yml):

1. `npm ci`
2. `npm run lint`
3. `npm run typecheck`
4. `npm test`
5. `npm run build`

Dependabot is configured (`.github/dependabot.yml`) to open grouped weekly PRs for npm dependencies and monthly PRs for GitHub Actions.

## Roadmap

Tracked follow-ups for production hardening:

- [ ] Per-IP login rate limiting on the NextAuth credentials route
- [ ] Forced password rotation on first login for seeded accounts
- [ ] Audit log for admin actions (employee changes, settings edits, refunds)
- [ ] E2E smoke tests with Playwright (login → place order → kitchen → complete)
- [ ] Multi-branch / multi-store support
- [ ] Receipt thermal printer integration (currently HTML print only)
- [ ] Live demo deployment + README screenshots

## License

[MIT](LICENSE) © Joshua Arca
