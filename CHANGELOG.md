# Changelog

All notable changes to Isay Fried Chicken POS are documented here.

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
- Dockerfile and Docker Compose setup with MongoDB.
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
