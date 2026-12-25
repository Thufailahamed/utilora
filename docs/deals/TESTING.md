# Utilora Deals: testing

## Commands

```bash
node_modules/.bin/vitest run tests/deals-engine.test.ts apps/api/deals.test.ts tests/edge-cache.test.ts
```

Browser tests need the API and a production build of the website. Choose any local token and use it in both places.

```bash
ADMIN_ACCESS_TOKEN=local-test node scripts/deals/local-api.mjs --port=8797 --state=/tmp/deals-state --fresh
```

```bash
UTILORA_API_URL=http://127.0.0.1:8797 pnpm --filter @utilora/web start --port 3071
```

```bash
UTILORA_DEALS_ADMIN_TOKEN=local-test node_modules/.bin/playwright test -c playwright.deals.config.ts
```

## What is covered

| Area                                                                                                                               | Where                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Prices, types, addresses, SSRF, redirects, sizes, retries, end of offers, ranking, catalogue rules                                 | `tests/deals-engine.test.ts`                                                 |
| Search, filters, countries, duplicates, reports, members, alerts, merchants, roles, affiliate links, request limits, imports, jobs | `apps/api/deals.test.ts`, on a real SQLite database with the real migrations |
| Shared cache for public pages, never for personal ones                                                                             | `tests/edge-cache.test.ts`                                                   |
| Pages on desktop and phone, axe, width, console errors, 404 answers, feed, sitemap, the whole way from submission to publication   | `e2e/deals.spec.ts`                                                          |

## Results of 25 December 2026

All checks ran on one Mac, against a local API and production builds.

| Check                                                             | Result                                                                                                                                                              |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine, API and cache tests of Deals                              | 84 passed                                                                                                                                                           |
| All unit tests of the repository                                  | 1,819 of 1,824 passed. Five image and PDF tests reached their time limit while the computer was busy with other builds. Their four files passed alone: 979 of 979   |
| Type check of website, API, admin, engine and desk                | Passed                                                                                                                                                              |
| Lint of the whole repository                                      | Passed                                                                                                                                                              |
| Workspace boundaries                                              | Passed                                                                                                                                                              |
| Format                                                            | Deals files pass. Twelve files of other work do not                                                                                                                 |
| Production builds of website and admin, API bundle for production | Passed. The API bundle is 26,122 KiB, 5,599 KiB compressed                                                                                                          |
| `pnpm verify:workers`                                             | Stops at a count of tools: the script expects 861 and there are 864. Deals adds no tools. With the right number, all steps pass, including the two Deals migrations |
| Browser tests of Deals, Chrome desktop and phone size             | 14 passed                                                                                                                                                           |
| Browser tests of header, home, workspace and website              | 48 passed, 4 skipped                                                                                                                                                |

### Speed

Local production build, 3,350 offers and 878 stores, repeated requests: home 42 to 57 ms, list of all stores 37 to 71 ms, lists 18 to 31 ms, search 33 to 39 ms.

After the second collection these checks ran again: Deals unit tests, type checks of the API, admin application, engine and desk, lint and format of the Deals files, boundaries, website build, Deals browser tests, and two loads of the offers file. The full unit suite and the browser tests of other pages did not run again.

Queries on a test copy with 100,204 published offers, SQLite on the same Mac:

| Query                | Before               | After  |
| -------------------- | -------------------- | ------ |
| First page of a list | 1 ms                 | 1 ms   |
| Search, one word     | 15 ms                | 15 ms  |
| Free offers by price | 263 ms               | 97 ms  |
| Offers by discount   | 272 ms               | 2 ms   |
| Category counts      | 12,946 ms            | 561 ms |
| Whole home page      | not finished in 60 s | 496 ms |

Counts stop at 5,000. Public answers are cached at the edge for 60 seconds, so these queries do not run for each visitor.

### Not tested

- Cloudflare itself: real D1, queue, R2, email, Turnstile and processor limits.
- Firefox, Safari, real phones and a screen reader used by a person.
- Core Web Vitals of real visitors.
- Real affiliate feeds, because no account exists. The feed adapter is tested with sample data.
