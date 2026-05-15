# IsayChicken — Scalability findings & fixes

The original test (May 15, 2026) at 1k records exposed three real bugs and a
serious render-time bottleneck. After the refactor, the system was re-tested
at **1,000,000 orders + 5,000 products + 50,000 customers** and is now usable
at that scale. This file documents the findings, the fixes, and the final
benchmarks.

## Bugs fixed

1. **Order tab badges showed clamp values, not real counts.**
   The badges came from `.length` of a `limit:100` array. Fixed by replacing
   with parallel `Order.countDocuments({status: ...})` calls (memoized for
   15s) on the `{status:1, createdAt:-1}` compound index.

2. **`/kitchen` had React hydration errors on every load.**
   `minutesAgo()` ran `Date.now()` at render time, so SSR and client
   computed different values. Fixed by gating the relative-time render on a
   `mounted` state and adding `suppressHydrationWarning` on the time badge.

3. **Orders page client-side search missed most of the data.**
   The `OrdersTable` filtered the already-fetched 200 records, so older
   orders were invisible. Fixed by moving search/filter/pagination to URL
   params (`?q=`, `?type=`, `?payment=`, `?status=`, `?page=`) so the
   `listOrdersPaginated` server action does the real lookup.

## Architecture changes for scale

### MongoDB indexes (added)
- `Order`: `{createdAt: -1}`, `{status: 1, createdAt: -1}`,
  `{paymentStatus: 1, createdAt: -1}`, `{customerId: 1, createdAt: -1}`,
  `{orderType: 1, createdAt: -1}`
- `Product`: `{category: 1, name: 1}`,
  `{available: 1, category: 1, name: 1}`,
  text index on `{name, description}`
- `Customer`: text index on `{name, phone}`, `{totalSpent: -1}`
- `Payment`: `{orderId: 1}`, `{method: 1, createdAt: -1}`
- `InventoryLog`: `{createdAt: -1}`, `{productId: 1, createdAt: -1}`

### Server actions
- `listProducts`, `listOrdersPaginated`, `listInventoryProducts`,
  `listCustomers` all accept `{q, page, pageSize, ...filters}` and return
  `{rows, total, page, pageSize, totalPages}`.
- `countDocuments` uses `{limit: 5001}` for filtered queries so heavy
  regex matches return "5,000+" instead of a multi-second exact count.
- `Order.estimatedDocumentCount()` is used when the filter is empty
  (collection metadata, no scan).
- `getSalesSummary` was rewritten as a single aggregation pipeline using
  `totalCost` (precomputed at write time) instead of `$reduce` over items.
- `todayOrderStats`, `getSalesSummary`, `getSalesByDay`,
  `countOrdersByStatus`, `listLowStockProducts`, `getInventoryStats` are
  wrapped by an in-process **memoize cache with single-flight** (15-30s
  TTL) so a thundering herd of dashboard / orders / reports requests
  doesn't multiply DB work. Cache is invalidated on writes.

### POS
- Loads up to 500 available products instead of all of them.
- Replaced the customer dropdown with a `CustomerPicker` combobox that
  fetches the top 25 matches via `searchCustomers(query)` on the server.

### CSV export
- Streams rows from a Mongo cursor through a `ReadableStream`.  Bounded
  memory regardless of date range; serves a 1 M row / 194 MB file from
  one Next.js process without OOM.

### Order numbers
- New format `ISF-YYMMDD-{ms36}{rand36}` is collision-resistant under
  high concurrency.

## Benchmarks

### Page load (median over 5 reps, single-request, dev mode)

| Path | At 1k orders (before) | At 1M orders (after) |
| --- | ---: | ---: |
| /dashboard | 107 ms | 59 ms |
| /products | **1,887 ms** (10.5 MB) | 122 ms (554 KB) |
| /orders | 205 ms | 53 ms |
| /orders?q=ISF | n/a | 52 ms |
| /pos | 245 ms (2.4 MB) | 140 ms (1.3 MB) |
| /inventory | 1,423 ms (8 MB) | 131 ms (660 KB) |
| /customers | 232 ms | 67 ms |
| /reports | 53 ms | 39 ms (cache warm) |
| /reports?range=30d | n/a | 37 ms |
| /kitchen | 194 ms | 103 ms |
| /employees | 47 ms | 34 ms |
| /settings | 36 ms | 32 ms |

### Concurrent load (50 reqs, c=10) at 1M orders

| Path | RPS | p50 | p95 |
| --- | ---: | ---: | ---: |
| /products | 11.8 | 794 ms | 937 ms |
| /orders | **27.4** | 335 ms | 419 ms |
| /pos | 8.7 | 1,152 ms | 1,289 ms |
| /inventory | 11.6 | 838 ms | 930 ms |
| /reports | **53.8** | 173 ms | 188 ms |
| /dashboard | 37.4 | 234 ms | 316 ms |
| /customers | 20.2 | 473 ms | 534 ms |
| /kitchen | 12.5 | 748 ms | 1,033 ms |

For comparison, before the refactor `/products` ran at **0.8 RPS / p95
13.9 s** at just 1k records — a regression that would have crashed the
store on a real shift.

### CSV export at 1M orders

- 1,000,001 rows / 194 MB streamed in 108 s = ~9,200 rows/sec.
- Next.js process stayed at 2.3 GB RSS for the full export (bounded).

### Seed timings (1M orders + 5k products + 50k customers)

- Total wall: **1m 25s**
- Peak RSS during seed: **470 MB**
- Insertion rate: ~20k orders/s

## Files added or rewritten

```
src/components/orders/orders-tabs.tsx          (new)
src/components/pos/customer-picker.tsx         (new)
src/components/ui/pagination-controls.tsx      (new)
src/components/ui/popover.tsx                  (new)
src/components/ui/url-search.tsx               (new)
src/lib/cache.ts                               (new)
scripts/seed-millions.ts                       (new)
```

## How to reproduce

1. Set `MONGODB_URI` in `.env.local` and start MongoDB locally.
2. Seed: `npx tsx scripts/seed-millions.ts` (or override
   `SEED_PRODUCTS`, `SEED_ORDERS`, `SEED_CUSTOMERS`, `SEED_BATCH`,
   `SEED_DAYS`).
3. `npm run dev` — log in as `admin@isaychicken.com / admin123`.
4. Concurrent load test: see `scripts/seed-heavy.ts` for a smaller seed
   plus the inline node script that fired 50 requests at concurrency 10.

## Operational notes / future work

- **Material-view daily metrics.** With 1 M+ rows the cold reports
  aggregations still take 1-2 s. A nightly job that writes per-day
  totals into a `DailyMetric` collection would drop that to single
  digits without depending on cache warmth.
- **Production builds.** Numbers above are dev mode. `next start` after
  `next build` is typically 3-5 × faster than `next dev`.
- **Index on `paymentMethod`?** Reports group by it; the unfiltered
  `$group` at 1M is index-blind. Adding `{paymentMethod: 1, createdAt: -1}`
  would help that one chart.
- **POS product virtualization.** At 5k+ available SKUs the POS grid
  could use `@tanstack/react-virtual` for smoother scrolling.
