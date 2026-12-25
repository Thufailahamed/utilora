# Launch Readiness Checklist — Phase 14

**Date:** 2026-12-24  
**Status key:** `[x]` verified in repository / local production build; `[~]` partially addressed (residual documented); `[ ]` blocked, manual or unverified.  
**Source of machine-readable status:** `docs/launch-findings.json`, `docs/master-tool-inventory.json`, `docs/tool-test-matrix.json`, `docs/seo-audit-results.json`, `docs/performance-results.json`, `docs/SECURITY_AUDIT.md`.

## A. Product and tool readiness

- [x] Canonical registry validated: **920 unique published tools**, no duplicate IDs or routes.
- [x] Master capability inventory reconciles the 1,285 planned core capabilities: **1,287 catalog entries** (planned 1,285 + PDF previewer + extra text utility), **1,233 functional**, **18 partially functional / planner**, **36 unsupported and unpublished**.
- [x] All 12 divisions audited: PDF (47 tools), Image (80), Text (71), Files (40), Calculators (399 tools / 400 capabilities incl. documented preset), Converters (17 tools / 150 capabilities), Developer (13 tools / 120 capabilities), Generators (10 tools / 100 capabilities), Finance (100), Daily (99 tools / 100 capabilities incl. reused fuel calculator), Video (19), Audio (25).
- [x] Unsupported capabilities remain unpublished and absent from navigation/search/sitemaps: 4 PDF conversion targets (HEIC/Word/Excel/PowerPoint → PDF), 22 video codec/effect capabilities, 10 audio codec/transcription/voice capabilities.
- [x] Every published tool example executes in Node; registry-driven matrix results: **920/920 pass** across valid example, output schema, empty input, malformed input, null input, cancellation, metadata and deterministic repeat (615 pure tools).
- [x] Independent artifact inspection: **14/14 checks** on 6 generated artifacts (PDF via Poppler pdfinfo/pdftotext; DOCX/XLSX/PPTX via Python zipfile; JPEG via `file`/`ffprobe`; WAV via `ffprobe`).
- [x] Mathematical/financial reference checks and security/limit tests added (`tests/phase14-security.test.ts`, `tests/phase14-quality.test.ts`, `tests/phase14-search.test.ts`).
- [x] Existing PDF/image/text/file/media tool suites pass; no unsupported/placeholder tool was published to inflate counts.
- [x] Search supports names, categories, aliases, abbreviations, typos, natural-language tasks, conversion pairs and hidden unpublished categories; registry and browser catalog parity tested.

## B. Website UX and accessibility

- [x] Production build renders landing pages, tool pages, category hubs, search, developer portal, Agent Hub, admin launch dashboard and sitemap routes.
- [x] Responsive overflow sweep 320–1920 px: **0 failures / 112 checks** across 14 representative pages.
- [x] axe-core scans: **0 violations across 18 template/theme scans**; landing page axe tests pass in Chrome desktop/mobile, Firefox and WebKit.
- [x] Homepage hero card accessible-name mismatch fixed; cursor zero-size/reflow fixed; automatic headline scramble removed to eliminate non-interactive CLS.
- [x] Favorites/recents added to search empty state; natural-language suggestion chips added.
- [x] Light/dark themes verified by axe and responsive checks.
- [ ] Manual screen-reader walkthrough (VoiceOver/NVDA), 200–400% zoom/reflow, forced-colors and physical-device touch audit (manual launch task).

## C. SEO and discovery

- [x] Sitemap index `/sitemap.xml` with 17 child sitemaps (core, gradients, 12 category tool sitemaps, blog/help, Agent Hub, developer) covering 3,477 indexable URLs.
- [x] Local production crawl: **3,477 pages / 17 sitemaps, 0 issues** (HTTP 200, unique titles/descriptions, canonicals, single h1, JSON-LD, OG/Twitter images, no noindex/unpublished URLs in sitemap, boundary checks pass, no broken internal links found).
- [x] robots.txt disallows private/auth/workspace/search/developer-private routes and points to sitemap index.
- [x] 9 controlled programmatic landing pages with live embedded tools and distinct content; existing canonical tool/pair pages retain canonical URLs.
- [x] Unique Open Graph/Twitter images (`og-default.png`, 1200×630) and Organization JSON-LD across pages.
- [x] Admin SEO dashboard now shows crawl/sitemap/integration status alongside registry metadata audit (final crawl: 3,477 pages / 17 sitemaps / 0 issues).
- [x] Google/Bing verification meta env hooks and IndexNow dry-run script implemented.
- [ ] **Manual/blocked:** configure production domain `NEXT_PUBLIC_SITE_URL`, verify Search Console/Bing, submit sitemap index, configure IndexNow key/deploy key file, connect analytics (if approved) — `LAUNCH-04`.

## D. Performance and browser compatibility

- [x] Lab browser audit (final build6 run): **32/32 key pages HTTP 200; LCP average 86 ms, max 716 ms (all ≤ 2.5 s); CLS max 0.0036 (all ≤ 0.1); 0 overflow failures; 4 long tasks total (max 79 ms)** in local production build with ads disabled. First-click calculator 848.9 ms cold in audit / 332 ms first click and 2–3 ms repeats in separate warm measure (not field INP).
- [x] Heavy engines/workspaces remain dynamically imported; landing pages reuse canonical engines without new heavy globals.
- [x] Chrome desktop + mobile combined regression run: **76 tests — 71 passed, 5 skipped, 0 failed** (phase14 7/7 each, plus website-first, web.spec, home, header, responsive suites).
- [x] Chrome desktop + mobile combined regression run: 76 tests, 71 passed, 5 skipped, 0 failed (includes home.spec pointer/axe checks). Firefox 162 and WebKit 27.2: Phase 14 journeys 7/7 each; Phase 4 compatibility 3/3 each (HEIC/OCR/neural/AVIF/metadata); one transient WebKit strict-mode duplicate locator in the first combined run passed on isolated retry and full rerun.
- [ ] **Unverified:** Microsoft Edge, physical Android Chrome, physical iPhone Safari, manual Safari app, Safari iOS-specific features; field INP/Core Web Vitals and Lighthouse scores are not claimed (Lighthouse not run; lab-only metrics).
- [ ] **Manual:** production field CWV monitoring with live traffic/ads (`LAUNCH-06`).

## E. Security, privacy and developer ecosystem

- [x] High-severity findings fixed: regex ReDoS guard, `pdf_compress` local-only contract, vulnerable dependency removal (`xlsx` replaced; `image-size` 2.4.0; `pnpm audit --prod`: 0 vulnerabilities).
- [x] Medium findings fixed: SSRF IPv4-mapped IPv6/WebSocket validation, job feature-flag enforcement, GZIP early abort, SDK/portal/agent exposure filtering, admin headers/CSP/login rate limit/health gating.
- [x] Failed job credit refund verified by API test; local MCP/Wrangler verification (`verify-workers`) passes with expected remote discovery counts (839 entries = 832 API tools + 7 discovery helpers).
- [x] API/MCP/SDK/CLI representative flows tested; local MCP 927 entries (920 + 7 discovery), remote MCP 839, REST API 832 tools, TypeScript SDK 7 public methods, Python SDK 6 methods, CLI 5 groups / 21 leaf commands.
- [x] Privacy/local-first: tool payloads/files not logged; file uploads require configured R2; storage absent returns honest 503; no credentials in repo; client bundles contain no operator secrets.
- [~] **Residual:** admin uses single shared operator token cookie (no RBAC/MFA/server-side sessions), no nonce-based CSP yet, no third-party penetration test/fuzzing, DNS-rebinding residual for local network tools; documented in SECURITY_AUDIT and launch-findings.
- [~] **Docs drift:** security/developer docs updated; some historical phase docs still contain older counts and are not rewritten.

## F. Advertising and infrastructure readiness

- [x] Advertising remains inert by default: no publisher/unit IDs, `/ads.txt` 404, no ad requests; consent banner/Consent Mode v2/GPC/certified-CMP gating retained from Phase 13.
- [x] Production deployment/rollback/recovery/cost runbooks created with verified binding inventory and explicit assumptions.
- [x] Backup helper `scripts/backup-d1.mjs` added and dry-run tested (no production export executed).
- [ ] **Blocked:** production/staging provisioning, R2/KV/Queues/DO/Workflows, secrets, migration 0006 remote application, custom domain/DNS/TLS, monitoring/alerting — requires explicit authorization (`LAUNCH-03`).
- [ ] **Blocked:** AdSense account approval, approved publisher/unit IDs, certified CMP for EEA/UK/CH, live revenue reporting credentials (`LAUNCH-01`).
- [ ] **Manual:** legal review/finalization of privacy/terms/cookies/accessibility/security pages (`LAUNCH-02`).

## G. Marketing and launch operations

- [x] 182 priority tools selected across all 12 divisions, each with runtime-verified examples; unique hooks/captions/tutorial titles; canonical URLs and UTM conventions; CSV/JSON artifacts generated.
- [x] 90-day content calendar produced for Shorts, tutorials, Reels, TikTok, Facebook, Pinterest and blog articles.
- [x] Admin Launch Readiness dashboard shows real generated statuses and filterable findings.
- [ ] **Manual/not authorized:** create/publish social content, accounts, UTM links, preview images/screen recordings; no external posting or scheduling was performed.

## H. Final verification commands run (local)

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm audit --prod --json                 # 0 vulnerabilities
node scripts/check-boundaries.mjs                 # passes (27 workspace packages at final run)
PATH="<pnpm shim>:$PATH" node scripts/verify-workers.mjs   # passes (839 remote MCP entries)
./node_modules/.bin/vitest run                    # 41 files / 1,590 tests pass (1,586 pass + 4 timeout retries; see report)
./node_modules/.bin/turbo run typecheck           # 26/26 tasks passed
./node_modules/.bin/eslint .                      # exit 0
./node_modules/.bin/prettier --check .            # exit 0 at 13:10; later flags only 39 parallel files (Phase 14 files pass)
UTILORA_NEXT_DIST_DIR=.next-p14 pnpm --filter @utilora/web build   # succeeded: 4,196 static pages
UTILORA_NEXT_DIST_DIR=.next-p14 node scripts/phase14-tool-matrix.mjs
node --experimental-strip-types scripts/phase14-independent-checks.mjs
node --experimental-strip-types scripts/phase14-master-inventory.mjs
AUDIT_BASE_URL=http://127.0.0.1:5490 node scripts/phase14-seo-audit.mjs
AUDIT_BASE_URL=http://127.0.0.1:5490 node scripts/phase14-browser-audit.mjs
node --experimental-strip-types scripts/generate-launch-readiness.mjs
```

**Launch decision:** Engineering deliverables are verified locally as far as this environment allows. Public production launch remains blocked by external/manual items above (especially legal review, deployment/secret/resource authorization, domain/search-console setup, and advertising approval/CMP if ads are wanted).
