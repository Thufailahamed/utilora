# Design library: test report

Run on 2026-12-24 on one macOS machine, against a local production build. Nothing was deployed.

| Check                                                                | Result                                                                      |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Design unit and HTTP tests                                           | 28 of 28 passed                                                             |
| Design journeys, Chrome desktop and mobile                           | 44 of 44 passed                                                             |
| Design journeys, Firefox and WebKit                                  | 44 of 44 passed                                                             |
| Gradient gallery regression, Chrome desktop and mobile               | 16 of 16 passed                                                             |
| Types: registry, web, admin (in its build), API, MCP server, mobile  | Passed                                                                      |
| ESLint and Prettier on the design files                              | Passed                                                                      |
| Workspace boundaries                                                 | Passed, 27 packages                                                         |
| Web and admin production builds                                      | Passed                                                                      |
| API and MCP Worker bundles (`wrangler deploy --dry-run`)             | Passed, about 5.3 MB each after compression                                 |
| Full unit suite, first run, before the tool registry changed         | 1,638 of 1,639 passed; the one failure fixed                                |
| Full unit suite, last run, while the tool registry was being changed | 1,645 of 1,663 passed, see below                                            |
| Site-wide navigation and responsive checks, Chrome                   | Passed except one outdated test, see below                                  |
| Tool layout sweep, 211 tools in 7 of 12 categories                   | Every tool passed in at least one viewport; no clean run in both, see below |

The browser journeys cover search, filters, recolouring, copying, downloads, favorites, font tester, mockup insertion, template editor insertion, redirects, unknown addresses, sitemaps, axe accessibility checks and horizontal overflow.

## The 18 failures in the last full run

Sixteen are count or catalogue checks. Other work in the same folder was adding "Home" calculators during the run, which moved the registry from 920 to 931 tools before its generated catalogue and test counts were updated. Two were timeouts on a heavily loaded machine. They failed again when rerun under the same load, and passed in the first full run.

## Other open results

- `e2e/phase1.spec.ts` expects `/audio` to be unpublished. It has 25 published tools, so the expectation is out of date. It was not changed here.
- The layout sweep stops at the first failure. In every run one viewport finished and the other stopped at a different page, because the test saw two identical headings. The built HTML holds one. The second appears for a moment while Next.js swaps in streamed content. Repeat the sweep on an idle machine.
- Calculator, finance, daily, text and file tools were not swept.

## Defects found by these checks and fixed

- The template editor accepted only PNG while backdrops were sent as JPEG, so patterns and pictures could not be inserted.
- After changing the resource type in the template editor, old results stayed clickable and could insert the wrong item.
- Search did not rank exact names first.
- Font facts overflowed on small screens, and dimmed font previews failed the contrast check.

## Not verified

- Physical phones and tablets, and a manual screen-reader pass.
- Real Cloudflare hosting, caching and request volume.
- Links to originals after the import date. Publishers can move files.

## Second import: linked previews and more wallpapers (2026-12-24)

The library now links to previews at the publisher where that is allowed, and wallpapers grew to 10,140.

| Check                                                    | Result                                                                                                                              |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Design, HTTP and gradient unit tests                     | 48 of 48 passed                                                                                                                     |
| Design journeys, Chrome desktop and mobile               | 44 of 44 passed                                                                                                                     |
| Design journeys, Firefox and WebKit                      | 41 of 44 in the full run; the 3 failures were 5-second waits under heavy load, and both tests passed twice in each browser on rerun |
| Gradient gallery, Chrome desktop and mobile              | 16 of 16 passed                                                                                                                     |
| Types: registry, web, API, MCP server, mobile            | Passed                                                                                                                              |
| ESLint and Prettier on the design and gradient files     | Passed                                                                                                                              |
| Workspace boundaries                                     | Passed, 27 packages                                                                                                                 |
| Web production build                                     | Passed                                                                                                                              |
| Admin production build                                   | Passed                                                                                                                              |
| API and MCP Worker bundles (`wrangler deploy --dry-run`) | Passed, about 5.4 MiB each after compression                                                                                        |
| Full unit suite                                          | 1,691 of 1,696 passed, see below                                                                                                    |
| Linked wallpaper previews, 40 per publisher              | 200 of 200 answered with an image, for NASA, ESO, Hubble, Webb and Cleveland                                                        |
| Linked wallpaper previews, Wikimedia                     | 3 of 5 answered; 2 were refused because this machine had reached Wikimedia's request limit                                          |
| Mockup devices                                           | All 109 linked devices place a screenshot in the right position                                                                     |

Every wallpaper was looked at on contact sheets of small previews. Pictures of people, hardware and station interiors, near-black frames and frames with a caption strip were withdrawn. The withdrawn keys and reasons are in `scripts/design/review.json`.

The five failures in the full unit suite are not in design code:

- `tests/phase4-cli.test.ts` and `tests/phase4-image-tools.test.ts` timed out and passed on rerun. `tests/phase3-cli.test.ts` needs more than its 30-second limit while the machine is busy and passed with a longer one.
- `tests/phase14-quality.test.ts` expects 615 executed tools and found 626, because other work is adding tools.
- `tests/folders.test.ts` found folders without a rendered picture. Other work was still rendering them.

The linked previews were not tested against a publisher outage, and no visitor traffic has been measured.

## Effects library (2026-12-24)

573 effects at `/design/effects`: 77 written for Utilora and 496 from GL Transitions, all MIT. The web build was made from a copy of the source, because other work was changing `/folders` during the build.

| Check                                                  | Result                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------ |
| Full unit suite                                        | 1,712 of 1,712 passed                                              |
| Effects and design journeys, Chrome desktop and mobile | 66 of 66 passed                                                    |
| Effects journeys, Firefox and WebKit                   | 22 of 22 passed                                                    |
| Gradient gallery, Chrome desktop and mobile            | 16 of 16 passed                                                    |
| Types: registry, web, API, MCP server, mobile          | Passed                                                             |
| ESLint, whole project                                  | Passed before the last fixes; the changed files were checked again |
| Workspace boundaries                                   | Passed, 27 packages                                                |
| Web and admin production builds                        | Passed                                                             |

All 573 effects were looked at on contact sheets. Flashing was measured against the WCAG area definition: 10 transitions flash up to 3 times a second, which is within the limit. They never play by themselves.

Defects found by these checks and fixed:

- Pausing the previews made the gallery render without end, which blocked search and filters.
- Previews did not start in short windows.
- The settings sliders had no accessible name.
- The filter bar slid behind the site header while scrolling.

Not verified: physical phones, a manual screen-reader pass, and the response headers of a real deployment.

## UI components in the effects library (2026-12-24)

22 interface components were written for Utilora and added to `/design/effects` as the kind "UI components". The library now has 595 effects: 99 originals and 496 from GL Transitions.

| Check                                                         | Result                |
| ------------------------------------------------------------- | --------------------- |
| Full unit suite                                               | 1,729 of 1,729 passed |
| Effects and design journeys, Chrome desktop and mobile        | 74 of 74 passed       |
| Effects journeys, Firefox and WebKit                          | 30 of 30 passed       |
| axe on each component at 320 px, reduced motion, all browsers | No violations         |
| Types, ESLint, workspace boundaries                           | Passed                |
| Web production build                                          | Passed                |

The axe rule that asks for a main heading was turned off for single components, because they are not pages. Every component was also looked at on contact sheets at 1200 x 750 and 390 x 760.

Defects found and fixed: a component shared its name with a transition, the sidebar button had a label that differed from its text, the tab marker ran across the bar on load, and effect pages gave two sections the same React key.

Not verified: physical phones and a manual screen-reader pass.

## Collected effects (2026-12-24)

1,567 demos from eleven MIT projects were added to `/design/effects`. The library now has 2,162 effects: 99 originals, 496 from GL Transitions and 1,567 collected, of which 742 are React.

| Check                                                              | Result                                        |
| ------------------------------------------------------------------ | --------------------------------------------- |
| Full unit suite                                                    | 1,755 of 1,755 passed                         |
| Design and effects journeys, Chrome desktop and mobile             | 88 of 88 passed                               |
| Effects journeys, Firefox                                          | 22 of 22 passed                               |
| Effects journeys, WebKit                                           | 22 of 22 passed on a second run, see below    |
| Every page run in Chrome with its preview player                   | 1 console error (an invalid SVG filter value) |
| Every 13th collected page (121) opened in Firefox and WebKit       | No script errors                              |
| Flashing, every collected page, 2.6 seconds each                   | 17 pages wait for a click, the others pass    |
| Types (web, admin, mobile, tool registry), ESLint, workspace rules | Passed                                        |
| Web production build                                               | Passed                                        |

In the last parallel run, two WebKit download tests timed out while four browsers shared the computer. They then passed eight of eight alone, and the full WebKit set passed on its own.

Defects found and fixed: three pages missed their drawings, one page loaded a web font from Google, one linked to a private profile, the preview player broke drag demos, the source tables ran off small screens, and their links could not be told from text.

A demo counts as flashing when a quarter of a ten degree field changes more than three times in a second. AOS and other scrolling pages exceed that per point, because photographs move past, but no block of 75 px flashes. They play normally.

Claude, an AI model, chose the demos from contact sheets. No person has reviewed each demo or its code. The accessibility of collected demos was not tested: axe covers the gallery, the effect pages and the Utilora components only.

Not verified: physical phones, a manual screen-reader pass, the response headers of a real deployment, and an admin production build after this change (the admin app does not use the effects).

## Files moved to R2 (2026-12-25)

An OpenNext build ran in local `wrangler dev` with a remote binding to the real `utilora-design-library` bucket. Nothing was deployed.

| Check                                                                      | Result                                                |
| -------------------------------------------------------------------------- | ----------------------------------------------------- |
| Design and effects journeys against that Worker, Chrome desktop and mobile | 92 of 92 passed                                       |
| 120 random effect pages on that Worker                                     | All answered 200                                      |
| 67 random bucket files compared with the local files                       | All identical                                         |
| Static files in the Worker upload, design files left out                   | About 10,200, limit 20,000                            |
| Worker size, `wrangler deploy --dry-run`                                   | 71,885 KiB, above the 65,536 KiB limit: cannot deploy |
| Worker size with `--minify`                                                | 60,253 KiB, below the limit                           |

The size comes from site code and bundled data, not from the design files. Several page bundles each hold their own copy of the tool registry.

Both size rows describe the build before the next section, which brought the upload below the limit.

The first run found that every effect page failed on Cloudflare: the page read its source text from `scripts/effects`, which exists only during the build, and the current OpenNext setup has no page cache, so built pages are rendered again on request. The text is now in `effects/source` in the library.

Not checked: Firefox and WebKit against the Worker, compression and caching on Cloudflare's network, and real request counts.

## Smaller website Worker (2026-12-25)

Local builds, measured with `wrangler deploy --dry-run`. The limit is 65,536 KiB. Nothing was deployed.

| Build                                                  | Upload     | Compressed |
| ------------------------------------------------------ | ---------- | ---------- |
| Not minified                                           | 72,941 KiB | 12,541 KiB |
| `"minify": true` in `apps/web/wrangler.json`           | 61,173 KiB | 11,726 KiB |
| Also without the second copy of the full tool registry | 54,152 KiB | 9,844 KiB  |

The second copy came from client components that imported the registry directly or through `@utilora/workflow-engine`. They now load it on use, or use the light catalog. `tests/client-bundles.test.ts` fails if a client component imports it directly again. In the server build of client components, `import()` of an `@utilora/` package resolves to `apps/web/lib/browser-only.cjs`, which throws, because those imports run only in the browser.

Memory was still a risk after this step. The next section covers it.

Browser tests ran in desktop Chrome against the final upload in local `wrangler dev`:

- 281 of 296 tests passed in the first run. `deals.spec.ts` was left out because it needs the API server.
- The 931-tool layout sweep passed. It ran on `next start` with the same build, not on the Worker.
- Four failures passed when run again on their own. The Worker ran out of memory once in each of the two runs, and failed requests around those crashes explain them. One of the four, the playground test, also had a mistake in the test, now fixed.
- Eleven failures also occur in the unminified build on `next start`, so neither change caused them: `design:39`, `gradients:109`, `home-studio:3`, `home-studio:28`, `phase1:201`, `phase1:416` (`/deals` without the API), `phase2:141`, `phase4:513`, `phase4-workflows:22`, `tool-orbit:3` and `tool-orbit:40`. They are still open.

Not checked for this change: the mobile project, Firefox, WebKit and a real deployment.

## Lower memory use of the website Worker (2026-12-25)

Wrangler now runs `apps/web/workers/shrink.mjs` before each upload (`"build"` in `apps/web/wrangler.json`). It does two things and stops the upload if the OpenNext output has another shape than expected:

- It writes the 46 characters above U+00FF as escape codes. All of them were in regular expressions, which esbuild does not escape. One such character makes the engine store the whole script at two bytes per character.
- It stores the list of 11,661 prebuilt pages once per entry shape (67 shapes) and shares one copy between the router and the server. The step compares the unpacked list with the original on every build.

JavaScript heap in local `wrangler dev`, limit on Cloudflare 128 MB per isolate. The first row is an earlier build with slightly fewer pages:

| Build                  | Upload     | After one file | After the first page | After 12 more pages |
| ---------------------- | ---------- | -------------- | -------------------- | ------------------- |
| Before                 | 54,152 KiB | 115 MB         | 170 MB               | about 210 MB        |
| Escape codes           | 56,208 KiB | 64 MB          | 120 MB               | 163 MB              |
| Escape codes, one list | 45,146 KiB | 50 MB          | 95 MB                | 138 MB              |

**Open: memory grows with each rendered page.** After 521 requests for `/about`, 235 finished renders were still held and the heap was 168 MB. After about 430 requests for many different pages it was 450 MB. The held data belongs to React renders whose promises never settle. Earlier builds also ran out of memory in long test runs, so this step did not cause it. The page cache below avoids most renders.

Tests on the final upload, desktop Chrome, local `wrangler dev`:

- 328 of 343 browser tests passed in the first run, which had two out-of-memory crashes. Four failures passed twice when run again on a fresh Worker. The other 11 are the known failures listed above.
- The 931-tool layout sweep passed on `next start` with the same build.
- 25 addresses, 15 of them unknown, gave the same status code on the Worker and on `next start`.
- Dry runs with the staging and production settings ran the step and gave the same upload.

Not checked: the mobile project, Firefox, WebKit, `deals.spec.ts` and memory on Cloudflare itself.

## Page cache for prebuilt pages (2026-12-25)

The router now answers the 11,661 prebuilt pages from the private R2 bucket `utilora-page-cache` without rendering them (`apps/web/workers/page-cache.ts`). The tests in this section used a local copy. The staging results are in the next section.

JavaScript heap in local `wrangler dev`. The two builds ran similar page lists, but the request counts differ slightly:

| After                               | Without cache | With cache |
| ----------------------------------- | ------------- | ---------- |
| Start                               | 50 MB         | 50 MB      |
| First pages                         | 95 MB         | 51 MB      |
| 60 (without) or 100 (with) `/about` | 139 MB        | 113 MB     |
| 124 kinds of page                   | 281 MB        | 99 MB      |
| 120 catalog pages                   | 359 MB        | 256 MB     |
| The same 120 again                  | 452 MB        | 228 MB     |
| Idle afterwards                     | not measured  | 110 MB     |

- Memory now falls again when the site is idle. It can still pass 128 MB for a while: 328 MB right after the full browser run, 171 MB later. See the next section for Cloudflare's own figures.
- Pages that are not prebuilt still render on every request, for example `/tools?q=…`, `/search`, `/tech`, `/play` and `/deals`.
- Some prebuilt pages are very large. `/developers/api-reference` is 27 MB of HTML and 65 MB in the cache, and 29 entries are above 4 MB. The API reference loaded without a crash locally.
- `apps/web/lib/edge-cache.ts` no longer lets Cloudflare's shared cache store router data (`rsc` header or `_rsc`), because it has the same address as the page. `tests/page-cache.test.ts` failed before this fix.

Tests on the final upload, desktop Chrome:

- 332 of 343 browser tests passed in one run with no crash. The other 11 are the known failures listed above. The 931-tool layout sweep passed on the Worker at the same time.
- 20 addresses gave the same status and the same HTML as `next start`, except the empty redirect body of `/pdf/`. `/deals` gives 500 on both because no API server ran.
- `populateCache --env staging` wrote below `staging/<build id>/` in a local bucket.
- Unit tests: 1,929 of 1,930 in the full run. `phase3-cli.test.ts` timed out while the browser tests were running and passed when run alone.

Not checked: the mobile project, Firefox, WebKit and `deals.spec.ts`.

## Staging deployment with the page cache (2026-12-25)

Version `c8b07b19` replaced `ecf7df1b` on staging. It was built from a copy of the project without `/deals` and `/tech`: their pages, APIs, sitemaps, pictures and links were removed there, because both launches are on hold. All checked addresses of both sections return 404. The deploy uploaded 11,507 prebuilt pages.

Memory per request as reported by Cloudflare (`workersInvocationsAdaptive`), limit 128 MB. The versions had different traffic, so this is not an exact comparison:

| Version                   | Successful requests | Median | 90%    | 99%    | Out of memory |
| ------------------------- | ------------------- | ------ | ------ | ------ | ------------- |
| `ecf7df1b`, no page cache | 570                 | 174 MB | 208 MB | 216 MB | 1             |
| `c8b07b19`, page cache    | 566                 | 110 MB | 123 MB | 132 MB | 6             |

- 231 different prebuilt pages all came from the page cache with status 200, and 300 live searches also returned 200, six at a time.
- **Open: `/developers/api-reference`.** All six out-of-memory answers came during its test: 6 of 10 requests, two at a time and past Cloudflare's shared cache, returned 503. Before this version a single request failed. The page was 27 MB of HTML. The next section describes the fix, which is not deployed yet.
- `wrangler r2 bucket info` still showed 0 objects after the upload, although pages were served from the bucket. Its figures lag behind.

## Smaller API reference (2026-12-25)

`/developers/api-reference` contained the example request and response of all 843 API tools. They now load from `/developers/examples/<tool id>` when a reader opens a tool. These 843 files are prebuilt, so they are answered from the page cache too, and are marked `noindex`. Without JavaScript the examples remain available on each tool's contract page.

| Page                | Before  | After  |
| ------------------- | ------- | ------ |
| HTML                | 27.3 MB | 1.2 MB |
| Entry in page cache | 64.8 MB | 1.7 MB |

- 40 requests, four at a time, all returned 200 in local `wrangler dev`. The heap was 51 MB before and 52 MB after.
- `workers/shrink.mjs` now also leaves out the page's own path in cache tags. Without this the new files doubled the router from 0.8 to 1.6 MB.
- Desktop and mobile Chrome: `phase1.spec.ts`, `responsive.spec.ts` and `website-first.spec.ts` passed except the two known failures in `phase1.spec.ts`. A check with an opened tool found no axe violation, console error or overflow, and one request per opened tool. The error message and "Try again" are tested in `phase1.spec.ts`.
- Not checked: Firefox, WebKit and Cloudflare itself. The next largest cache entries are `/developers/tools/bulk_video_compressor` (14.5 MB) and `/video/bulk-video-compressor` (13.5 MB). Both load, but have not been tested under repeated load.
