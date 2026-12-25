# Representative local performance

Measured on the current development machine using Node 24.16.0. No cloud CPU, billing, Lighthouse or production Web Vitals measurements are claimed; no paid resources have been provisioned.

## 1. Shared engine benchmark (Phase 0 baseline)

Ten successful executions per operation; upper median and maximum wall-clock latency include runtime validation and execution.

| Operation       | Input               | Median (ms) | Maximum (ms) |
| --------------- | ------------------- | ----------: | -----------: |
| Word count      | 130,000 characters  |       2.430 |        6.191 |
| SHA-256         | 100,000 ASCII bytes |       0.482 |        3.390 |
| JSON formatting | 1,000 small objects |       0.129 |        0.783 |

## 2. Website-first bundle optimization (2026-12-21)

**Change:** `packages/tool-registry/index.ts` no longer statically imports `qrcode/lib/browser.js`, `papaparse` or `diff`; each tool dynamically imports its library inside `execute()` only when that tool runs. This keeps QR encoding, CSV parsing and diffing out of the shared client bundle on every route, including tool pages where a different tool is open. No tool contract, output schema or UI behavior changed.

**Method (deterministic):** `next build --webpack` production output, fetch each route's SSR HTML, collect every `/_next/static/chunks/*.js` script referenced by the HTML, read the built file, and compute raw size + Node `zlib.gzipSync` size. Measured with the same script on a reconstructed pre-change baseline build (temporary static imports) and the website-first build. Route JS chunk sizes can vary slightly with chunk hashing/prefetch layout; differences below are consistent to 0.1 KB across all measured routes.

| Route                     | Initial JS before (raw) | Initial JS after (raw) | Change raw | Initial JS before (gzip) | Initial JS after (gzip) |      Change gzip |
| ------------------------- | ----------------------: | ---------------------: | ---------: | -----------------------: | ----------------------: | ---------------: |
| `/`                       |                824.9 KB |               780.4 KB |   -44.5 KB |                 261.3 KB |                244.9 KB | -16.4 KB (-6.3%) |
| `/tools`                  |                831.3 KB |               786.9 KB |   -44.4 KB |                 263.0 KB |                246.6 KB |         -16.4 KB |
| `/calculators/percentage` |                866.8 KB |               822.4 KB |   -44.4 KB |                 273.4 KB |                257.0 KB |         -16.4 KB |
| `/developers`             |                831.8 KB |               787.3 KB |   -44.5 KB |                 264.1 KB |                247.7 KB |         -16.4 KB |
| `/agents`                 |                831.8 KB |               787.3 KB |   -44.5 KB |                 264.1 KB |                247.7 KB |         -16.4 KB |
| `/workspace`              |                852.5 KB |               808.1 KB |   -44.4 KB |                 270.5 KB |                254.2 KB |         -16.3 KB |
| `/roadmap`                |                825.2 KB |               780.7 KB |   -44.5 KB |                 261.5 KB |                245.1 KB |         -16.4 KB |
| `/explore`                |                818.0 KB |               773.6 KB |   -44.4 KB |                 258.7 KB |                242.3 KB |         -16.4 KB |
| `/collections`            |                837.7 KB |               793.3 KB |   -44.4 KB |                 265.7 KB |                249.3 KB |         -16.4 KB |
| `/text/word-counter`      |                866.8 KB |               822.4 KB |   -44.4 KB |                 273.4 KB |                257.0 KB |         -16.4 KB |

The removed libraries now live in on-demand chunks: Papaparse ~18.8 KB, QRCode ~23.5 KB and diff ~3.5 KB raw (≈45.8 KB raw combined). They are fetched only when the corresponding tool executes. Note: the website-first update also added the small consent/ad client components and manifest; the net saving above is after those additions.

**Browser transfer measurements (single-run local, same method as Phase 1):** fresh browser context per route, system Chrome, 1440×1000, `networkidle`, local `next start`. These include route/prefetch timing variance; deterministic HTML sizes above are the primary comparison.

| Route                     | JS transfer before (same-session baseline) | JS transfer after (single run) | Total transfer after |
| ------------------------- | -----------------------------------------: | -----------------------------: | -------------------: |
| `/`                       |                                   225.8 KB |                       210.6 KB |             396.4 KB |
| `/tools`                  |                                   224.7 KB |                       212.7 KB |             366.3 KB |
| `/calculators/percentage` |                                   234.5 KB |                       231.7 KB |             326.2 KB |
| `/developers`             |                                   218.4 KB |                       213.9 KB |             317.7 KB |
| `/agents`                 |                                   218.4 KB |                       213.9 KB |             316.1 KB |
| `/workspace`              |                                   224.9 KB |                       220.4 KB |             326.8 KB |

After single-run local browser values: TTFB 5–196 ms, FCP 96–472 ms on a warm local server; earlier Phase 1 baseline TTFB 2–8 ms/FCP 32–188 ms was measured at a different time with less local load, so absolute latency comparison is not statistically meaningful. These are local observations, not Lighthouse scores or field Core Web Vitals. LCP/INP/CLS targets remain release goals to measure with Lighthouse/WebPageTest in a controlled environment.

**Admin audits:** `/seo` reports 43 indexable registry routes with 0 metadata errors and 12 short-description suggestions (optional copy improvements); `/publication` reports 12/12 ready tools. See [PHASE_1_TEST_REPORT.md](PHASE_1_TEST_REPORT.md).

## 3. Future optimization opportunities

- PDF/image/video/audio engines are not published; when added, load them via dynamic import or isolated native/remote adapters and never globally.
- Search index generation could move to a static file if the catalog grows to thousands of tools.
- Measure Lighthouse budgets and INP/CLS in CI or on a staging domain after authorized deployment.
- Remaining shared JS includes Zod schemas and all 12 tool definitions because tool discovery/search/contracts need metadata; consider splitting contract execution modules from metadata if the catalog grows substantially.

## 4. Illustrative Cloudflare cost model

The local tool benchmark was under 7 ms maximum for the three measured operations. Actual Worker CPU includes extra validation and transport. For planning only, assume 1,000,000 remote REST executions per month at 10 ms Worker CPU each, plus 1,000,000 dynamic web requests at 5 ms each and 10 D1 written rows per remote execution including index updates. This gives about two million Worker invocations, 15 million CPU-ms and ten million D1 row writes. If reads and storage remain within included allowances, the current Workers Paid plan would be approximately $5/month before any additional services. Remote MCP can add gateway invocations, so measure MCP separately. Local web and native tools need no execution Worker invocation. These are illustrative assumptions rather than measured Worker billing values.

Pricing references (checked December 2026): [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/). The free Worker CPU allowance is 10 ms per invocation; heavy processing requires separate constraints and compute placement. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/).
