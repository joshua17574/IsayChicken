# Changelog

All notable changes to Isay Fried Chicken POS are documented here.

## Unreleased

### Removed

- Orders board (`/orders`), Kitchen Display (`/kitchen`), Profile / Edit
  Profile (`/profile/edit`), and the in-app Change Password flow
  (`/change-password`, `/api/auth/change-password`) along with every
  component, server module, serializer, type, and test that backed them
  exclusively. The `kitchen` role is no longer one of the seeded roles
  and has been removed from `ROLES`, `ROLE_LABELS`, `ROLE_PERMISSIONS`,
  and the seed script. The middleware no longer redirects to
  `/change-password` when `forcePasswordChange` is set on a user.
- The notification bell in the topbar no longer surfaces pending-order
  counts — it now only shows low-stock items. The dashboard layout
  stops fetching `todayOrderStats()`.
- The `Receipt` component and `thermal-printer.ts` helper (used only by
  the removed orders detail page) and the order serializer
  (`serializeOrder`, `SerializedOrder`, `SerializedOrderItem`).

### Changed

- Pinned `next-auth` to the exact version `5.0.0-beta.31` (removed the `^`
  caret range in `package.json`). At the time of this change, no GA release
  of `next-auth` v5 exists on npm — the `5.0.0-beta.31` build is the highest
  beta on the most-recent v5 release line (the `beta` dist-tag points at it,
  and the `latest` dist-tag still points at v4). Pinning the exact version
  prevents a future `5.0.0-beta.32+` from being silently picked up by
  `npm install` and introducing unreviewed breaking changes into a
  money-handling app.

### Auth.js upgrade notes

- **Version**: `next-auth@5.0.0-beta.31` (transitively `@auth/core@0.41.2`).
- **Why a beta**: Auth.js v5 has been in beta for the entirety of the v5
  series — there is no `5.x` GA on npm yet. v4 is still tagged `latest` on
  the registry, but v4 is not an option for this app because the migration
  to the App Router middleware + `auth()` helper in `src/middleware.ts` and
  `src/lib/auth.ts` depends on the v5 API surface.
- **Pinning policy**: We pin the exact beta rather than tracking `^5.0.0-beta.31`
  because Auth.js betas have historically shipped breaking API changes
  between patch numbers (e.g. JWT/session callback signatures, cookie
  handling, and middleware export shapes). An exact pin makes upgrades an
  explicit, reviewed change.
- **Call sites audited**: `src/lib/auth-config.ts`, `src/lib/auth.ts`, and
  `src/middleware.ts` continue to compile and pass `tsc --noEmit` and
  `eslint .` against `5.0.0-beta.31`. No `any` casts or `@ts-expect-error`
  pragmas were added; the existing typed `AppUser` / `AuthToken` helpers
  in `auth-config.ts` already match the current `next-auth` types.
- **Behavior re-verified locally** against the pinned
  `next-auth@5.0.0-beta.31` build:
  - `npm run lint` and `npm run typecheck` are clean.
  - `npm run test` passes all 285 unit tests (28 files), including the
    permissions, login-rate-limit, password-change, and PayMongo HMAC
    suites that exercise the auth surface.
  - `npm run test:e2e` exercises both spec files; the 6
    `tests/e2e/paymongo-webhook.spec.ts` cases all pass, confirming
    that the `matcher` in `src/middleware.ts` still excludes the
    signed PayMongo webhook from the auth redirect.
  - JWT session `maxAge` (8h) and `updateAge` (1h) in
    `src/lib/auth-config.ts` are unchanged by this PR; session
    expiry is enforced by `@auth/core` against the same pinned
    version.

### TODO (revisit when next-auth v5 GA ships)

- Re-run `npm view next-auth versions --json` and look for a non-beta
  `5.x.y` release (or a `latest` dist-tag pointing at a 5.x build).
- When a GA exists, bump `next-auth` to the GA version, drop this TODO,
  and move the "Auth.js upgrade notes" entry into the release section
  for that version.

## 0.2.0 - 2026-05-16

### Added

- Auth.js v5 migration with App Router middleware protection.
- Playwright E2E smoke coverage with axe accessibility checks.
- Audit log model, server helpers, and admin audit page.
- Forced password rotation for seeded/bootstrap accounts.
- PayMongo sandbox payment scaffolding and payment status tracking.
- Multi-branch data isolation with branch-scoped models, queries, and admin branch switching.
- CSV and PDF report exports.
- Mutating-action rate limits for password changes, orders, and PayMongo checkout.
- Thermal receipt printer Web Serial scaffold.
- Lazy-loaded dashboard charts to keep the POS bundle lighter.
- POS keyboard shortcuts, stock-aware cart feedback, and improved accessible labels.

### Changed

- Tightened TypeScript checks with `noUncheckedIndexedAccess` and `noImplicitOverride`.
- Expanded unit tests for permissions and rate limiting.
- Updated CI to run lint, typecheck, unit tests, E2E tests, and build.
- Updated seed data to initialize the default branch and require password rotation.

### Security

- Added branch-scoped queries and indexes across core POS entities.
- Added expanded audit coverage for sensitive employee, settings, refund, inventory, and order changes.
- Added generated local seed passwords and production seed fail-fast behavior.
