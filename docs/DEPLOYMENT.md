# Deployment

## Production release (2026-12-26, authorized — tab icon)

Replaced `icon.png`, `icon-192.png` and `icon-512.png` with the tilted ZappyKit mark. Reused OpenNext build `A-2V5xcTk0BGiIGwxZZI1`; only these three assets changed.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `5e7839ad-12b4-4378-b230-808976db5ebe` | `7addea31-2db6-4b5d-a76d-b9486b23ea54` |

## Production release (2026-12-26, authorized — AdSense ownership verification)

Added Google AdSense ownership verification for **`zappykit.com`** (`ca-pub-6701356322329716`) using **Meta tag + `/ads.txt`** while keeping live ad serving (`NEXT_PUBLIC_ADS_ENABLED`) off pending review and consent.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `7addea31-2db6-4b5d-a76d-b9486b23ea54` | `8bfc012e-2a5d-49f8-9f5d-7ff2beef75af` |

- `apps/web/app/layout.tsx` emits `<meta name="google-adsense-account" content="ca-pub-6701356322329716"/>` when `NEXT_PUBLIC_ADSENSE_CLIENT` is a valid publisher ID.
- `apps/web/app/ads.txt/route.ts` serves `google.com, pub-6701356322329716, DIRECT, f08c47fec0942fa0` when `NEXT_PUBLIC_ADSENSE_CLIENT` is set (remains 404 when unconfigured).
- `apps/web/wrangler.json` sets `NEXT_PUBLIC_ADSENSE_CLIENT="ca-pub-6701356322329716"` in `env.production.vars`.
- Verified live: `/` and `/pdf` emit the meta tag with `0` `adsbygoogle.js` script tags, `/ads.txt` returns `200 text/plain`, `/watch` remains `404`. OpenNext build ID `A-2V5xcTk0BGiIGwxZZI1`.

## Production release (2026-12-26, authorized — ZappyKit rebrand)

Rebranded the public website to **ZappyKit** (`zappykit` / `zappykit.com`), regenerated OG/app icon assets, pointed production `NEXT_PUBLIC_SITE_URL` and API `WEB_ORIGIN` at `https://zappykit.com`, and redeployed both Workers (Watch remains excluded, matching 2026-12-25).

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `8bfc012e-2a5d-49f8-9f5d-7ff2beef75af` | `d8bc4c6b-9b64-4fd4-959a-366c0d79f028` |
| `utilora-api-production` | `dd3f584c-e7a1-4e20-80b9-9897b580e46e` | `e06bae4c-09f0-42f4-bc64-1845ecc88930` |

- Website built with `NEXT_PUBLIC_SITE_URL=https://zappykit.com`, `NEXT_PUBLIC_API_URL=https://utilora-api-production.thufailahamed627.workers.dev`, `UTILORA_API_URL=https://utilora-api-production.thufailahamed627.workers.dev`, `NEXT_PUBLIC_GAMES_ORIGIN=https://utilora-play-games.thufailahamed627.workers.dev` (12,689 static pages, OpenNext build ID `Ir46kYIXFC03t-58DwF8S`, 12,521 R2 cache objects uploaded to `utilora-page-cache/production/`).
- Live checks passed on `https://zappykit.com`: `/` (200, canonical `https://zappykit.com`, `og:site_name=ZappyKit`, `og:image=https://zappykit.com/og-default.png`, 0 visible `Utilora` text), `/og-default.png` (200), `/icon-192.png` (200), `/icon-512.png` (200), `/manifest.webmanifest` (200, `ZappyKit`), `/robots.txt` (200, `Sitemap: https://zappykit.com/sitemap.xml`), `/sitemap.xml` (200, `zappykit.com`), `/pdf`, `/tools`, `/about`, `/developers`, `/status` (200), `/watch` (404), custom domain `zappykit.com -> utilora-web-production` confirmed active.
- No D1 migrations or R2 asset changes were required. Old R2 build folders in `utilora-page-cache` remain untouched until explicitly expired.

## Production release (2026-12-25, authorized)

Everything except Utilora Watch, the admin application and the remote MCP server was deployed to production.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `d8bc4c6b-9b64-4fd4-959a-366c0d79f028` | `eb6839af-3bad-45bc-b970-d614a5fd069a` |
| `utilora-api-production` | `e06bae4c-09f0-42f4-bc64-1845ecc88930` | `1697972b-7eb4-4381-a3ef-cf8c62390fcd` |
| `utilora-play-games`     | `32bdf889-a3d8-4fbe-a39d-7394a785072d` | New                                    |

- Database `utilora-production`: migrations 0006 to 0013 applied, then `infrastructure/d1/deals-offers.sql` loaded (3,353 offers). A copy from before is in `.data/utilora-production-before-2026-12-25.sql` (not in version control).
- The website was built from a temporary copy without Watch, with `NEXT_PUBLIC_GAMES_ORIGIN=https://utilora-play-games.thufailahamed627.workers.dev`. The project itself still contains Watch, so a plain deploy would publish it.
- Watch stays out: it needs a local SQLite file, shows invented sample titles, and its admin routes are open until an administrator exists.
- Admin and remote MCP stay out: `ADMIN_ACCESS_TOKEN` is not set in production, so nobody could sign in or issue API keys.
- `UTILORA_PLAY_API_URL` was not set, so online play is off. Template storage and its queue are not set up in production.
- The privacy and disclosure texts of Deals and Tech are drafts without a legal review.
- CheapShark answered 403 to the production Worker, so stored game prices are not refreshed from there.

## Live deployment (2026-12-21, authorized; redeployed with Phase 3 PDF toolkit)

The public website and companion API are deployed on Cloudflare Workers (production env, `workers.dev` subdomain) under the account `Thufail Ahamed`. The latest deploy (2026-12-21 evening) ships the Phase 3 PDF toolkit (47 published PDF tools, dedicated `/pdf` homepage, self-hosted PDF.js/OCR assets, API discovery filtering): website Worker version `6f2d9dc5-43af-4b75-86f0-51876fb79767`, API Worker version `b62e511d-1531-4681-9572-61a0ed89df7c`. Live verification: **72/72 checks passed** (see [docs/DEPLOYMENT_VERIFICATION.md](DEPLOYMENT_VERIFICATION.md)).

- Website: **https://utilora-web-production.thufailahamed627.workers.dev**
- API: **https://utilora-api-production.thufailahamed627.workers.dev**
- Verification evidence and exact deployment details: [docs/DEPLOYMENT_VERIFICATION.md](DEPLOYMENT_VERIFICATION.md).

Configuration recorded in the repository:

- `apps/web/wrangler.json` — production env `utilora-web-production`, `workers_dev: true`, live `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `UTILORA_API_URL` vars and service binding `API_SERVICE` → `utilora-api-production` (required because Worker-to-Worker fetch to another `workers.dev` Worker on the same account returns error 1042).
- `apps/api/wrangler.toml` — production D1 binding `utilora-production` (ID `645e29a8-a28e-4087-9f59-5c286ce5d41b`), `WEB_ORIGIN` set to the deployed website origin, migrations `0001`–`0005` applied remotely. Staging placeholders remain provisional.
- No R2 bucket, Queue, Durable Object, paid compute, admin Worker, remote MCP Worker, live ads, payments or package publication was provisioned/activated. R2-dependent API upload/job routes return honest `STORAGE_NOT_CONFIGURED`.
- Phase 3 deployment sizes: website Worker **18,014.30 KiB raw / 3,901.37 KiB gzip** plus 279 static assets (18 MB including PDF.js 3.6 MB and OCR 8.4 MB assets); API Worker **7,266.03 KiB raw / 1,524.02 KiB gzip** (startup 71 ms). No D1 migrations were added in Phase 3; existing production D1 migrations 0001–0005 remain applied.

## Redeploy

```sh
# API (after migrations/changes)
pnpm --filter @utilora/api exec wrangler d1 migrations apply utilora-production --env production --remote
pnpm --filter @utilora/api exec wrangler deploy --env production

# Website
cd apps/web
NEXT_PUBLIC_SITE_URL=https://utilora-web-production.thufailahamed627.workers.dev \
NEXT_PUBLIC_API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
UTILORA_API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
  pnpm build:worker
pnpm exec opennextjs-cloudflare deploy --env production

# Live verification
BASE_URL=https://utilora-web-production.thufailahamed627.workers.dev \
API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node scripts/verify-live.mjs
```

Custom domain attachment requires a Cloudflare zone for the domain (currently no `utilora.com` zone in the account) and explicit approval. Staging deployment workflow remains manual/gated and requires real staging resource IDs/secrets. Provision additional resources (D1/R2/queues/isolated compute) only when authorized; never commit credentials or raw tokens.
