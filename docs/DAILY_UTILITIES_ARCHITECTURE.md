# Daily Utilities Architecture

Utilora Daily is the Phase 11 everyday-utility platform: 100 capabilities across time, productivity, calendars, travel, shopping, household management, cooking, family organization, decisions and digital lists.

## Layers

```
apps/web (hub, workspaces, dashboard)
        │
packages/tool-registry  ── daily tools from calculator specs
        │
packages/calculator-engine
  ├── groups/daily-*.ts  100 capability specs (fields, outputs, compute)
  ├── daily/            the shared everyday-utility engine
  └── catalog.ts        one merged calculator catalog
```

- **Engine** (`packages/calculator-engine/daily/`): pure functions for time, calendar arithmetic, tasks, planning templates, budgets, household costs, shopping comparisons, cooking, family organization, decisions, persistence envelopes and safe exports.
- **Specs** (`packages/calculator-engine/groups/daily-*.ts`): ten group modules. Each spec declares typed fields, declared outputs, a formula record and one pure `compute`.
- **Catalog** (`packages/calculator-engine/daily/catalog.ts`): the 100-capability A–J ordering, capability ids and assertions.
- **Registry bridge** (`packages/tool-registry/calculator-tools/`): turns each spec into a tool contract with a Zod input/output schema, published on the website, API, MCP, SDK and CLI.
- **Website** (`apps/web`): the `/daily` hub, per-tool workbench plus interactive workspace, and `/daily/dashboard`.

## Divisions

The calculator engine now owns three divisions: `calculators`, `finance` and `daily`. A division only changes the registry category and the allowed topic ids; the runtime contract is identical.

## Design constraints

- Website-first: no native mobile functionality was added.
- Pure calculators: no network, filesystem, clock, randomness or storage inside any `compute`.
- The interactive layer is the only place with timers, `localStorage` and browser APIs.
- One canonical source for every list, formula and route.
- The existing neutral-ink + lime theme, components and runtime are reused unchanged.

## Group mapping

| Group                              | Topic          | Capabilities |
| ---------------------------------- | -------------- | -----------: |
| A. Time and clock utilities        | `time`         |           15 |
| B. Productivity and organization   | `productivity` |           15 |
| C. Calendar and event planning     | `calendar`     |           10 |
| D. Travel and transportation       | `travel`       |           10 |
| E. Shopping and consumer utilities | `shopping`     |           10 |
| F. Household and home management   | `household`    |           10 |
| G. Cooking and food planning       | `cooking`      |           10 |
| H. Family and social organization  | `family`       |           10 |
| I. Decision-making utilities       | `decisions`    |            5 |
| J. Personal digital organization   | `digital`      |            5 |

Group D reuses the already-published automotive Fuel Cost Calculator at `/calculators/fuel-cost` instead of duplicating it; the other 99 capabilities are new Daily tools.

## Related documents

- [DAILY_UTILITY_ENGINE.md](DAILY_UTILITY_ENGINE.md) · [TIMER_ENGINE.md](TIMER_ENGINE.md) · [CALENDAR_ENGINE.md](CALENDAR_ENGINE.md)
- [PRODUCTIVITY_WORKSPACE.md](PRODUCTIVITY_WORKSPACE.md) · [DAILY_DASHBOARD.md](DAILY_DASHBOARD.md)
- [LOCAL_PERSISTENCE.md](LOCAL_PERSISTENCE.md) · [OFFLINE_UTILITIES.md](OFFLINE_UTILITIES.md) · [DAILY_PRIVACY.md](DAILY_PRIVACY.md)
- [DAILY_WORKFLOWS.md](DAILY_WORKFLOWS.md) · [DAILY_MCP_INTEGRATION.md](DAILY_MCP_INTEGRATION.md)
- [DAILY_UTILITIES_CATALOG.md](DAILY_UTILITIES_CATALOG.md) · [DAILY_CAPABILITY_MATRIX.md](DAILY_CAPABILITY_MATRIX.md)
