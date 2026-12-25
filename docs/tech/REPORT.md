# Utilora Tech: report, 25 December 2026

Nothing is deployed or published. All checks ran on one Mac against local production builds.

## Real numbers

| Item                                |                                Now | Target in the brief |
| ----------------------------------- | ---------------------------------: | ------------------: |
| Product records with a named source |                             44,824 |              50,000 |
| Products offered to search engines  |                             41,183 |                   - |
| Other pages in the sitemap          |                              1,195 |                   - |
| Categories                          |                                 27 |                   - |
| Products with a licensed photo      |                                673 |                   - |
| Products with a score               |                              7,150 |                   - |
| Chips with rendering results        | 476 CPU, 231 GPU, from 43,591 runs |                   - |
| AI models                           |                                604 |                   - |
| Games with checked requirements     |                                  5 |               1,000 |
| Guides                              |                                 25 |                 500 |
| Glossary terms                      |                                103 |                   - |
| Calculators and visual tools        |                                 54 |                  30 |
| Shops with permission               |                                  0 |                   - |

"Validated" means that a record passed the build's type, range and source rules. No person checked each record. Most PC parts come from a database that volunteers edit.

## Partial

- Guides, games and products are below their targets. More of them need research or licensed data, and invented records were not an option.
- Prices, alerts, paid links, reviews and advertising work or are prepared, and stay off until there is an agreement. The price panel, history chart and admin import were checked with made-up local entries only.
- Imports are started by hand. No timer fetches sources.
- Benchmarks cover Blender only.
- English only.

## Needed from the owner

- A legal review of the privacy and disclosure drafts, and of the CC BY-SA duties on merged data.
- Shop and affiliate agreements. Advertising approval.
- An email sender for alerts. A moderator before reviews are switched on.
- Approval to deploy. See `DEPLOYMENT.md`.

## Checks

| Check                                                                           | Result                                                                                        |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| All unit tests                                                                  | 1,922 of 1,923 passed. One image test timed out while a build ran, and passed alone, 27 of 27 |
| Tech engine, calculators and API                                                | Passed again after the last change                                                            |
| Tech browser tests, Chrome desktop and phone size, with axe and overflow checks | 94 passed                                                                                     |
| Header, website and responsive browser tests                                    | 39 passed, 4 skipped. The keyboard search test failed once and then passed 4 of 4             |
| Every non-product address in the sitemap                                        | 1,195 of 1,195 answered 200                                                                   |
| Types of website, API, admin, mobile and packages                               | Passed                                                                                        |
| Lint, workspace boundaries                                                      | Passed                                                                                        |
| Format                                                                          | Tech files pass. Other files in the repository do not                                         |
| Production builds of website and admin                                          | Passed                                                                                        |
| API bundle, dry run                                                             | 26,125 KiB, 5,600 KiB compressed                                                              |

Not run: Firefox, Safari, real phones, a screen reader by hand, `pnpm verify:workers`, the OpenNext bundle for Cloudflare, and the browser tests of other modules.

## Speed

Local build, middle of five requests: 4 to 20 ms for each kind of page. Phone size with a four times slower processor and no network delay: largest paint 1.4 s on `/tech` and under 0.2 s on the list, product and builder pages. Layout shift 0. A live site will be slower.

## Changes outside Tech

- Site header, footer links and quick links have Tech. Header links are closer together from 1041 to 1100 px so that they fit.
- `next.config.ts` lets other sites show `/tech/embed/*` in a frame, under a policy that blocks scripts.
- `.prettierignore` skips the generated catalogue.
- Shared files with small additions: `robots.ts`, `sitemap-data.ts`, `edge-cache.ts`, the API entry and the admin menu.

## Next

1. Legal review, then approval to deploy.
2. One shop agreement, which turns on prices, deals, alerts and budgets.
3. A licensed benchmark source for games and laptops.
