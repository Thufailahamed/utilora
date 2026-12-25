# Utilora Discover

## Local release snapshot · 24 December 2026

The public directory at /discover has 254 listings across 19 resource categories and 28 editorial subjects. The first milestone is 1,000 verified resources. The brief's category targets sum to 20,500. Use 20,000 distinct resources as the long-term target and allow overlap through tags.

| Measure                                             | Result |
| --------------------------------------------------- | -----: |
| Editorial URLs checked                              |    269 |
| Published after HTTP and editorial review           |    254 |
| Original step-by-step guides                        |      8 |
| Awwwards Site of the Day references                 |      3 |
| Curated collections                                 |      4 |
| Additional unverified GitHub leads                  |  1,397 |
| Duplicate URLs removed from editorial batch         |      0 |
| Held for robots restrictions or robots fetch errors |      8 |
| HTTP 403                                            |      3 |
| Challenge pages                                     |      2 |
| Empty title                                         |      1 |
| Cross-domain redirect held                          |      1 |

The 15 held items are excluded from publication. A refused or inconclusive check cannot establish that the site has closed. HTTP verification records reachability and title at the time of the check. Prices, registration and tags are editorial classifications. Verify current terms on the linked site. Unknown values remain explicit. The recorded language is the landing page language where present. The gallery uses homepage screenshots and shows the site's domain when a capture is unavailable.

## Homepage thumbnails

The gallery ships 239 homepage thumbnails (960 × 720 WebP, about 10 MB in total, lazily loaded) in `apps/web/public/discover/sites`. They are original captures of the listed sites. No Awwwards images are used. `captures.json` in the Discover registry records the capture date and decides which listings have a preview. It also stores the mat color behind each screenshot. The thumbnail script derives that color from the leading hue at a fixed lightness, and the dark theme deepens it in CSS.

```sh
node scripts/discover/capture.mjs /tmp/discover-captures            # all listings
node scripts/discover/capture.mjs /tmp/discover-captures github nhs # selected slugs
node scripts/discover/thumbnails.mjs /tmp/discover-captures         # publish reviewed files
```

Review every image before running the second script. Some sites infer the operator's location from the network address, so OpenStreetMap, Stellarium and Radio Garden use a neutral view. Cookie notices are hidden for the screenshot and never accepted. The capture does not work around bot protection: 15 sites refused it (neal.fun, British Council LearnEnglish, Rome2Rio, ChatGPT, CodePen, Investopedia, Keepa, Serious Eats, Indeed, Budget Bytes, The Spruce, Houzz, FamilySearch, Pexels and camelcamelcamel). Those cards show the domain.

Screenshots contain third-party content and trademarks. The owner requested their use as directory thumbnails; no individual site permissions were obtained. Decide on that risk before deployment. Profiles state the capture date and ownership, carry the Wikimedia and OpenStreetMap credits, and link to the removal request form. To remove a thumbnail, delete its file and its `captures.json` entry.

`apps/web/discover-preview.mjs` and the private `apps/web/.discover-homepages` folder come from an earlier local review. The gallery no longer reads them. The three earlier project previews and the numbered illustrations in `apps/web/public/discover` are also unused by the gallery.

## Measured design details

Each profile with a homepage capture also shows its design theme: palette, fonts, main button, detected technology, page length, first-load size, a phone view and up to two views further down the page. `scripts/discover/inspect.mjs` measures these in Chrome from computed styles, rendered fonts and public page signals. `scripts/discover/design.mjs` writes `design.json` and the WebP views in `apps/web/public/discover/pages` (508 files, about 21 MB, lazily loaded except the phone view).

```sh
node scripts/discover/inspect.mjs /tmp/discover-design       # measure captured listings
node scripts/discover/design.mjs /tmp/discover-design        # publish reviewed results
prettier --write packages/tool-registry/discover/design.json
```

- A color read from the page styles is kept only when the thumbnail also shows it. Swatches labeled Imagery come from the thumbnail's pixels.
- Font names that are obfuscated or unreadable are omitted. The profile shows the name in Utilora's own typeface and does not load the site's font.
- Technology detection is a hint. It can miss libraries and is kept separate from the technology reported by the award listing.
- First-load size and request counts are one uncached visit on the capture date, including activity while the page settled.
- `design.mjs` lists views rejected in review for advertising, inferred locations, unloaded media or duplication. Review new output and extend that list before publishing.
- A stuck page is abandoned after 150 seconds, and three pages are open at a time. Sites with long opening sequences have a longer wait in `browser.mjs`.
- The 15 listings without a capture show no design section.

The screenshot rights note above also applies to these views. To remove a listing's images, delete its files in both folders and its entries in `captures.json` and `design.json`.

## Source registry and acquisition

- [Editorial seeds](../scripts/discover/sources.txt) list the primary URLs, original summaries, metadata and supplementary links. The approved scope is a bounded check of the listed landing pages. Further crawling or reuse needs separate source review.
- [Checks](../packages/tool-registry/discover/checks.json) retain the response state, timestamp, title, language, final URL and a hash of the first 192 KiB. The verifier uses HTTPS with public DNS checks and a pinned IP, TLS hostname verification, robots checks, per-request timeouts, limited retries and at most three same-site redirects. It parses HTML as data. It never follows links, executes scripts or fetches submitted URLs.
- [The Aviator](https://www.awwwards.com/sites/the-aviator), [Loopsii](https://www.awwwards.com/sites/loopsii) and [Baseline Studio](https://www.awwwards.com/sites/baseline-studio) were manually reviewed for the official destination, creator and award date. Technology tags are attributed to the gallery. Awwwards, One Page Love and other gallery listings provide discovery leads only. Reuse of gallery text, scores or images remains out of scope.
- On 24 December 2026 the owner asked for a much larger set of websites from Awwwards. Names and official addresses were read from category pages that its robots.txt allows. No paging URLs were used. From 597 leads, 289 were shortlisted, 252 passed the address check, 247 were captured and 180 were published after review. Awwwards images, scores and descriptions are not used: every summary, tag, screenshot and measurement was made from the official site. Each listing links its Awwwards page as a source. The [Awwwards terms](https://www.awwwards.com/terms/) restrict commercial use of its content, so ask for permission or confirm the position before deployment.
- Seven listings are fictional or self-initiated concept projects according to their own pages: ARTIS Concept, Café Troebel, False Saint, Geode, Loaf & Purr, Made Good and TYSHA. Their summaries say so and they carry the Concept tag.
- Rejected leads include parked or broken pages, AI model landing pages, investment and citizenship offers, thin marketing pages and sites that showed only a loader, an age gate or a popup.
- An optional last field in the seed file, `subjects=Fashion,Luxury`, assigns editorial subjects. `build.py` stores it with the listing, and the registry merges it with the hand-picked groups.
- Price and registration are marked Unknown for these 180 listings because they were not verified.
- GitHub candidates come from the existing open-source snapshot. A repository homepage field is a lead. APIs, public datasets and other directories need specific terms, rate-limit, attribution and provenance review before automation.
- Other sources named in the brief remain research candidates. No proprietary directory data or reviews are mirrored.

Run the following commands locally from the repository root.

```sh
python3 scripts/discover/candidates.py > /tmp/discover-leads.json
python3 scripts/discover/check.py
python3 scripts/discover/check.py --refresh --limit 50
python3 scripts/discover/build.py
node scripts/discover/seed.mjs > /tmp/discover-seed.sql
node scripts/generate-page-inventory.mjs
```

The checker resumes from its JSON cache. The refresh option selects records older than 30 days, or seven days for reviewed URLs passed to the popular option. Local SQLite records check history. Review changed hashes and redirect destinations before accepting a new snapshot. Apply the optional operator review export as the first argument to build.py to exclude held slugs. Review the diff, run the catalog tests and rebuild the web, API and MCP applications together. No scheduler is installed.

## Delivery and interaction

The shared Discover registry contains the reviewed catalog, search, guide content, awards and collections. Next.js generates the directory and site profiles. The sitemap includes curated landing pages and the eight guides. Other listings carry noindex. The directory uses 10-card increments and large grid, compact grid and list views. The large grid alternates rows of two and three. Searchable filter menus cover category, style, price and awards. More adds tag, technology, resource type, language, registration, platform and preview. The homepage spotlight shows the most recent Awwwards Site of the Day in the catalog. Category uses overlapping editorial subjects; resource type retains the original catalog taxonomy. The categories page shows both as thumbnail tiles, linked with the subject and category query parameters. Results sort by name or check date. Universal search links to matching resources. Browser-local workspace state includes favorites, collections, comparisons and up to 50 recently viewed profiles. Resetting local workspace data clears these keys.

The daily pick rotates through editorial selections by UTC date. Weekly collections rotate every seven days. Hidden gems are editorial selections. Personalization prioritizes categories from locally saved and recently viewed sites. Trending uses the last 1, 7 or 30 UTC dates with two points per save and one per outbound link click. The client sends events only when first-party analytics and consent are active. Counts reflect reported interactions, including repeat actions. The system has no independent verification of visits, global traffic estimates or bot-resistant ranking.

## API and operations

- GET /api/v1/discover accepts q, category, subject, tag, award (Awwwards), preview (published), price, account, kind, platform, language, technology, style, offset and limit. Maximum page size is 50. GET /api/v1/discover/site/:slug retrieves the listing. POST /api/v1/discover/compare accepts two to four unique slugs.
- The local and remote MCP servers register search_websites, get_website and compare_websites. The same validated catalog serves each surface.
- The optional Cloudflare D1 migration is apps/api/migrations/0009_discover.sql. The offline seed mirrors categories, collection data and site metadata with guides and awards. Public search currently reads the packaged snapshot. Submit and engagement require D1 and a public rate-limit binding. Configure the existing public API URL and CORS origin for the website.
- The operator dashboard at /discover uses the existing protected admin API. It handles requests for additions, ownership, corrections, removal and safety review. Acceptance means editorial review. Ownership verification remains manual. Publication controls need a review export and rebuild. No community reviews are enabled.
- Additional work includes persistent acquisition queues, scheduled Worker monitoring, KV ranking cache, authorized R2 previews, source-specific adapters, better pricing evidence, automated abuse controls and enrichment for the remaining listings. The current implementation does not use paid enrichment, browser farms or hosted screenshot generation.

No hosted writes, paid services or deployment were performed. Infrastructure bills were not measured. The local API build reported 5,484.05 KiB compressed for the entire Worker at dry run. Confirm the deployment plan's bundle allowance before release.

[Verification results](PHASE_1_TEST_REPORT.md#discover-verification--24-december-2026)
