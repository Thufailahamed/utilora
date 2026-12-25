# Utilora Tech architecture

Utilora Tech lives at `/tech`. It reuses the site shell, tokens, member profiles and the calculator engine.

## Parts

| Part        | Place                                           | Job                                                                                                                                        |
| ----------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Engine      | `packages/tech-engine`                          | Category schemas, units, query parser, search, comparison, scoring, compatibility, power, AI memory, requirements. Pure TypeScript, no I/O |
| Calculators | `packages/calculator-engine/tech`               | Formula specs in the shared `CalculatorSpec` shape                                                                                         |
| Collectors  | `scripts/tech/collect.mjs`                      | Download the approved open sources into a cache folder                                                                                     |
| Build       | `scripts/tech/build.mjs`                        | Normalise, validate, merge, score and write the read model                                                                                 |
| Read model  | `apps/web/public/tech/data`                     | JSON files served with the static assets                                                                                                   |
| Website     | `apps/web/app/tech`, `apps/web/components/tech` | Server-rendered pages                                                                                                                      |
| Operations  | `apps/api/tech`, migration `0013_tech.sql`      | Offers, price history, alerts, shared builds, corrections, member libraries, counters                                                      |
| Admin       | `apps/admin/app/tech`                           | Data quality, sources, corrections, offers                                                                                                 |

## Why the catalogue is a static read model

Product specifications change when a source is imported, not when a visitor arrives. Serving them as files needs no database read, costs nothing extra per visit and cannot be slowed by traffic. The parts that do change with people (offers, alerts, builds, corrections) are in D1.

Each category has one index file with the values used by filters and cards. Full records sit in 256 shards chosen by a hash of the slug, so a product page reads one file. The Worker keeps parsed indexes in memory.

The index grows with the category. Past roughly 40,000 rows in one category the index should be split by year or moved to D1 with an FTS5 table. The engine's `search()` contract stays the same.

## Honesty rules in code

- A missing value is absent, never zero. The build drops zeros for fields where zero means "not entered".
- Every value names its source. Values read from a product's name are marked as such.
- A score needs enough evidence, or it is not shown.
- Compatibility has four answers. Missing data gives "Not enough information", never "Compatible".
- Prices come only from an imported, permitted offer. There is no estimated price.

## Caching

`sharedTechPage` in `apps/web/lib/edge-cache.ts` lets the shared cache keep public pages for an hour, and pages with settings or prices for two minutes. `/tech/saved` and builds shared by visitors are never kept.

## Search engines

`/sitemaps/tech/pages.xml` lists the pages, and one file per category lists products with at least 45% of their fields known. Filtered lists, saved items, deals without offers and thin records are `noindex`.
