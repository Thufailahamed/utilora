# Deployment

## Production release (2026-12-27, authorized — merged converter pages and tighter crawler limits)

`/heic-to-jpg` and `/jpg-to-png` redirect permanently (308) to their `/image` tool pages, which now carry the useful text. Claude-SearchBot and ExaSearchBot are limited to 10 requests a minute each, and `robots.txt` disallows GoogleOther (see [SECURITY.md](SECURITY.md)).

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `2bd0eaa7-4d44-4404-9ce4-9df4386c1417` | `9c4b3228-72a1-4ae2-b18f-434e728f94ec` |

- New build `G86OWjvV0G9s-kA7WJyWM`. Built from a copy without Watch; `/watch` answers 404. The upload needs the working `pnpm` on `PATH`; without it the page upload stops with `wrangler login failed`.
- Live checks: both redirects, a JPG converted on desktop and phone sizes, sitemap 54 files and 16,142 pages without the old addresses. Of 30 quick requests, ExaSearchBot got 11 and Claude-SearchBot 12 before `429`; Googlebot got all 30.
- Browser tests before the release: 36 passed, 4 failed (`e2e/phase2.spec.ts` media inspector and batch processing, on desktop and mobile, both known).

## Production release (2026-12-27, authorized — Tools SEO and the Play menu)

Search titles, descriptions and related links for all 935 public tools and the 12 tool categories (`packages/tool-registry/tool-seo.ts`, `related.ts`). On phones, the cookie notice no longer covers the lower menu of Play.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `9c4b3228-72a1-4ae2-b18f-434e728f94ec` | `7ae8de1d-3ebd-4a34-96ad-103b462c0a2f` |

- New build `l1p5KIg_JLUFXhXkaelm0`: 12,525 pages uploaded in 639 s. Built from a copy without Watch; `/watch` answers 404.
- Live checks: 59 sampled tools show their new title, a text tool runs, the Play menu is free, sitemap 54 files and 16,144 pages. Two Tech products failed once during the sitemap check and answered 200 on three rechecks each.
- Browser tests before the release: 638 passed, 42 failed; 40 of these failed before this work, the other 2 were one test that is corrected.
- The duplicate HEIC and JPG to PNG pages were merged in the release above.

## Production release (2026-12-27, authorized — compare bar clear of the cookie notice)

The cookie notice covered the compare bar of Tech until it was answered. While the notice is open, the bar now sits below the site menu (`apps/web/app/tech/tech.css`). Tests are in `e2e/tech.spec.ts`.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `7ae8de1d-3ebd-4a34-96ad-103b462c0a2f` | `159f9c81-a6ae-4a25-a288-d4d4047ffdf4` |

- Reused build `F54B7Vdj_5SvJtKt-ckOo`; one style file (`22def841d0f133e1.css`) was uploaded.
- Live checks on phone and desktop: two products open their comparison with the notice open, the bar returns to the lower edge after an answer, no console errors.
- Still open: on phones the notice also covers the five links of the lower menu in Play.

## Production release (2026-12-27, authorized — faster Calculators and Finance, robots and sitemap fixes)

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `159f9c81-a6ae-4a25-a288-d4d4047ffdf4` | `a92c595b-8071-43c4-9bfc-3084c1b4bcaa` |

- The intro text of `/calculators` and `/finance` no longer starts invisible (`fin-settle` in `apps/web/components/finance/finance.css`). Main content on a simulated slow phone, live: `/calculators` 3.3 to 1.5 s, `/finance` 2.0 s (not measured live before).
- `robots.txt` closes exactly the private Deals pages. `/deals/desk` also closed `/deals/desktop-cat-cursor-e8c390`.
- `sitemap.xml` leaves out Tech categories with 20 products or fewer, which are `noindex`. That removes the empty `tech/smartwatches.xml`.
- Reused build `F54B7Vdj_5SvJtKt-ckOo`: one style file (`0eb3fe445f088ae1.css`) was uploaded with the Worker. `robots.txt` and `sitemap.xml` were replaced in the R2 page cache, so a Worker rollback does not restore them. The next full build contains all three from the source.
- Live checks: 54 sitemap files with 16,144 pages, none empty or blocked; main pages 200, `/watch` 404.
- Known failing browser tests, also without these changes: `tech.spec.ts:105` (fixed in the release above), and `phase10.spec.ts:24` at times.

## Production release (2026-12-27, authorized — cookie notice above the homepage blur)

The blur at the lower edge of the homepage hero covered the cookie notice. `.hm-top` now has `isolation: isolate` (`apps/web/components/home/hero-stage.css`), with a test in `e2e/web.spec.ts`.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `a92c595b-8071-43c4-9bfc-3084c1b4bcaa` | `38bbba05-fde3-4c50-b7c4-daedb1f4b8df` |

- Reused build `F54B7Vdj_5SvJtKt-ckOo`. The rule was added to its built style file `36c5d9abfb04e37c.css`, which only the homepage uses, so one file was uploaded. The next full build contains the rule from the source.
- Live checks: none of the six controls of the notice is covered on phone or desktop, analytics loads after "Accept all", no console errors.

## Production release (2026-12-27, authorized — title, phone speed, smaller sitemap)

New homepage title, faster first view on phones, a smaller sitemap and the shorter examples. Built from a clean copy without Watch. OpenNext build `F54B7Vdj_5SvJtKt-ckOo`.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `38bbba05-fde3-4c50-b7c4-daedb1f4b8df` | `e49f8c10-2fe8-4c49-9463-76554ac8ac98` |

- Sitemap: 65,789 pages before, 16,093 now. Tech lists products with a photo or a benchmark and the best 60 of each category (`sitemapRows` in `apps/web/lib/tech/links.ts`). Fonts, patterns and wallpapers list featured items only. Texture and mockup files, which answered 404, are gone.
- Main content on a simulated slow phone, live (one run before, median of three after): `/` 6.2 to 1.4 s, `/image` 4.4 to 2.2 s, `/deals` 10.4 to 2.3 s, `/calculators` 4.4 to 3.3 s, `/pdf` 2.9 to 1.3 s.
- Live checks: main pages and 80 random prebuilt pages are 200, `/watch` is 404, analytics loads only after consent, no console errors, crawler rules unchanged.
- Browser tests: 227 pass. Six tests fail on both screen sizes, and also without these changes: `design.spec.ts:39`, `tech.spec.ts:105`, `website-first.spec.ts:37`, `:170` and `:221`, `phase13.spec.ts:230`.
- The upload of 12,525 files (2.3 GB) took 10 minutes, with the temporary uploader described below.

## Production release (2026-12-27, authorized — less duplicate crawling)

Pages at the `workers.dev` address redirect to `https://zappykit.com`, Claude-SearchBot is limited to 20 requests a minute, and `robots.txt` disallows `/tech/compare/*?` (see [SECURITY.md](SECURITY.md)). Nothing else changed.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `e49f8c10-2fe8-4c49-9463-76554ac8ac98` | `c2dc5da1-3167-495b-90da-e3db6f1ac239` |

- Reused build `myYAC4TzZje__XmWkaXqN`. The stored `robots.txt` of that build was replaced in R2; a rollback of the Worker does not bring the old file back.
- Live checks: the second address answers 301 with the same path and query. Claude-SearchBot got 21 of 40 quick requests, then `429`. Googlebot, Bingbot, GoogleOther, OAI-SearchBot, Claude-User and a browser got 200, GPTBot and ClaudeBot `403` (names simulated). Main pages are 200 and `/watch` is 404.
- CPU time from live samples: about 47 to 50 ms each second before (70 seconds sampled), 19 after (282 seconds). A 96-second sample directly after the deploy still showed 44. Samples this short are only a rough guide.

## Production release (2026-12-27, authorized — training crawlers blocked)

AI training crawlers get `403` and are disallowed in `robots.txt` (see [SECURITY.md](SECURITY.md)). Search engines are not limited, and AI search and assistants keep their limit of 120 a minute. Nothing else changed.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `c2dc5da1-3167-495b-90da-e3db6f1ac239` | `210d6b78-742e-4030-9772-64aaa98fb75b` |

- Reused build `myYAC4TzZje__XmWkaXqN`, so no pages were uploaded. Only the stored `robots.txt` of that build was replaced in R2. A rollback of the Worker does not bring the old file back.
- Live checks: all 16 training crawlers got `403` and could read `robots.txt`. 200 GPTBot requests over many connections were all refused. Googlebot, Bingbot, the ChatGPT, Claude and Perplexity agents, link previews and a browser got 200. The names were simulated. Main pages are 200 and `/watch` is 404.

## Staging test (2026-12-27, authorized — Workers cache)

Build `myYAC4TzZje__XmWkaXqN` runs on `utilora-web-staging` as version `e1ce903b-79aa-4150-bec8-1c5cb44ee6c2` (before: `c8b07b19-1e54-4193-b208-70681ff5523f`), with `"cache": { "enabled": true }` and `noindex`. For this test it used the production variables, so staging reads the production page cache and calls the production API. The configuration was temporary and is not in `wrangler.json`. Production was not changed.

Recommendation: keep the Workers cache off in production.

- Safe: sign-in, member, search and error answers were never stored. Router data and HTML stayed separate. A stored deals page was renewed after its 60 seconds.
- Crawler limits get weaker. Stored pages never reach the limiter (80 of 80 answered). Pages that were not stored were limited late or not at all: the first `429` came at request 60 and 95 in two runs of 120, and never in a run of 80 and a run of 120. Production without the cache blocked at request 32 in the same test.
- Cost: static files become billed requests, and a page uses about 26 to 31 of them. Past the included 10 million requests, one saved page view pays for about 2.

## Production release (2026-12-26, authorized — Web Analytics)

Cloudflare Web Analytics loads after a visitor allows analytics (see [REVENUE_ANALYTICS.md](REVENUE_ANALYTICS.md)). Built from commit `52a5d486` plus the crawler limits and the analytics change, without Watch and `public/watch-ui`. OpenNext build `myYAC4TzZje__XmWkaXqN`, same routes and prebuilt pages as before.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `210d6b78-742e-4030-9772-64aaa98fb75b` | `e2f3d2fb-f533-49d9-8356-d533830a99ea` |

- The build needs `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN` and `NEXT_PUBLIC_ADSENSE_CLIENT` with the values from `apps/web/wrangler.json`, because the security policy is fixed at build time.
- Live checks: nothing loads before consent, page views are reported after it, no console errors. 60 random prebuilt pages answered 200 from the page cache. GPTBot got 31 of 90 pages, then `429`. `/watch` is 404.
- A deploy uploads every prebuilt page (12,521 pages, 2.7 GB). The first try stalled: several pages of 5 to 14 MB timed out after the 60 seconds OpenNext allows. It was finished from a temporary copy with a limit of 280 seconds, skipping pages already uploaded.
- Not live yet: examples now describe file contents instead of printing them (`apps/web/lib/example-text.ts`). A test build went from 2,720 MB to 2,363 MB, and from 106 pages over 1 MB to 13.

## Production release (2026-12-26, authorized — AI crawler limits)

The website Worker now limits AI agents by name (see [SECURITY.md](SECURITY.md)). Reused OpenNext build `A-2V5xcTk0BGiIGwxZZI1`; no asset files changed and Watch stays out.

| Worker                   | Version                                | Version before                         |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| `utilora-web-production` | `e2f3d2fb-f533-49d9-8356-d533830a99ea` | `5e7839ad-12b4-4378-b230-808976db5ebe` |

- `robots.txt` is a prebuilt page, so its one object for this build in `utilora-page-cache` was replaced by hand. A new build includes the change. Rolling back the Worker does not roll back that object.
- Live check, 200 requests over one connection each: GPTBot got its first `429` at request 23 and CCBot at request 32. A browser name got 200 of 200.
- Counts are approximate. Short bursts over many connections (90 as GPTBot, 200 as ChatGPT-User) were not stopped. The `429` for assistants was seen only in the local Worker runtime.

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

## Games Worker fix (2026-12-26, authorized)

After the move to `zappykit.com`, browsers blocked every game: `utilora-play-games` still only allowed the old `workers.dev` website address in `frame-ancestors`. It now allows `https://zappykit.com` and the old address. Only the header changed, no game files.

| Worker               | Version                                | Version before                         |
| -------------------- | -------------------------------------- | -------------------------------------- |
| `utilora-play-games` | `9893653d-5325-4f76-96a0-ff3cb64da18b` | `32bdf889-a3d8-4fbe-a39d-7394a785072d` |

- When the website address changes, update the list in `apps/play-games/scripts/headers.mjs`, run it, and redeploy this Worker.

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
