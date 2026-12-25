# Open source implementation report

Local development snapshot, 24 December 2026. See [the architecture, API, ranking and security notes](OPEN_SOURCE_PLATFORM.md) and [marketing drafts](../marketing/opensource/discovery.md). No deployment, publication, paid service, account creation or live advertising change.

## Collection and cost ledger

| Measure                                               |  Observed |
| ----------------------------------------------------- | --------: |
| Successful GitHub search pages                        |        30 |
| Raw search rows before filtering and deduplication    |     2,958 |
| Indexed unique GitHub IDs including direct enrichment |     2,060 |
| Under 500 stars                                       |       446 |
| Under 100 stars                                       |       184 |
| Local SQLite category associations                    |     3,343 |
| Same-day raw observations                             |     2,247 |
| Daily SQLite baselines                                |     2,060 |
| Projects with commit-pinned guides                    |       100 |
| GitHub source files checked                           |       120 |
| Versioned PyPI release records checked                |        93 |
| Steps matched to project examples                     |       113 |
| pip commands verified against release metadata        |       186 |
| Python constraints from manifests and PyPI            |        90 |
| Independent human approvals recorded                  |         0 |
| Successful isolated installs recorded                 |         0 |
| Captured release entries                              |        42 |
| Qualified historical windows                          |         0 |
| Catalog JSON bytes                                    | 1,456,995 |
| In-memory SQLite page allocation in bytes             | 2,764,800 |

The acquisition log includes 30 successful search responses, three recorded HTTP 403 search responses before retry, 49 successful REST detail responses for the first seven guides and two redirect responses from a moved project excluded from the guide set. A rate-limit probe and separate raw-file downloads were also made. These are observed counts, not a billing total. Follow-up request retries and provider-wide usage were not independently metered. See the [source manifest](opensource-sources.json) and [guide verification record](opensource-guide-evidence.json). Multiple observations of a project on the same date never qualify as a day of growth.

The additional acquisition pass considered 139 package candidates including rechecks. It captured 127 repository snapshots with readable project documentation and 127 version-specific release records. Only 93 new projects were selected. Discovery used public Git refs, raw GitHub files and PyPI, with no new GitHub search pages. The 213 hashed documents are the evidence retained for all 100 guides. The 299 checked steps include one version-pinned installation and one installed-package inspection per new guide. The other 113 steps are matched to published command or code lines. No project code was run. Release links and matching exceptions are described in [the verification method](OPEN_SOURCE_PLATFORM.md#schema-and-evidence).

No paid provider calls, hosted storage writes, deployment or provisioned resources. Incremental paid AI spend was zero. Hosted storage and compute bills were not measured. No projected prices, commercial rights or free-tier suitability are assumed. API dry-run bundle size was 5,332.85 KiB gzip. Confirm deployment limits before considering a release.

## Delivery and gaps

The 13 directory routes and dynamic owner/name pattern provide browsing, filtering, local favorites, personal lists, recent visits, follows, comparison and captured release timelines. The search page surfaces repository matches. All 100 guides include direct links to source lines, a setup workflow, configuration notes, an expected result and troubleshooting. The site root and guides are sitemap candidates. Metadata-only pages and filter views are excluded. Directory discovery has no paywall.

Batch 1 reaches both volume targets with 2,060 indexed projects and 100 source-backed guides. This expansion focuses on Python packages and command-line tools. Each guide covers one selected installation and first-use path. A library import is a setup check, with follow-on exercises described separately. Deployment, hardware, alternate operating systems and optional providers are covered only where sourced. Seven new examples have matching release descriptions but no matching Git tag in the captured refs. Nine releases have no Python constraint in their PyPI metadata. The original seven remain commit-specific and their unpinned commands can select newer packages. Later batches remain open. Metadata and descriptions have not all received manual quality or security review.

The discovery Worker and operator controls are opt-in. No live cron, KV, R2, D1, queue, production admin session or authenticated GitHub integration was exercised. Local D1-compatible tests use SQLite and mocked upstream responses. The bundled snapshot does not refresh itself. Live D1 rankings are limited to the unfiltered first REST page. Additional work includes automated publication reconciliation, broader historical collection, rename redirects, refined source refresh and pagination at scale, manipulation detection, verified hardware and model data, separate issue and PR response metrics, advisory ingestion, comprehensive deployment recipes, semantic search, a provider-independent content generation and review queue, link monitoring, cost and analytics dashboards and a signed review workflow. No AI backend, social publishing or arbitrary code execution was enabled.

## Verification

The migration and seed ran locally against in-memory SQLite. The editorial dry run prepared 100 review drafts, reused them on a second run and selected 20 further candidates. The evidence suite checks citation ownership, stale commits, matching package versions, unique configuration instructions and source anchors for every guide. No draft was marked as an independent editorial approval.

- A separate offline replay of all 30 GitHub search responses reproduced the catalog data and all 100 guide pins. The verifier passed in write and comparison modes. Negative checks rejected a missing code example, a modified publisher version and a document whose hash changed.
- Production web generation completed for 6,632 pages. The rendered-page audit checked the inclusion decision for every repository across sitemap shards, all 100 guide titles and article metadata, and all 113 direct source anchors. The production admin build generated 36 pages. The API dry run passed. Existing circular chunk and dynamic dependency warnings remain. No Cloudflare deployment was attempted.
- Chrome desktop and iPhone-size Chrome emulation passed six Playwright journeys spanning discovery, directory filters, save and follow actions, comparison, workspace lists, guide versioning, source links, runtime feedback, unknown routes, responsive width and scoped axe checks. No physical device, WebKit, Firefox or full-site accessibility result is implied. Inspect the [desktop guide](screenshots/opensource/os-desktop-rich.png) and [phone guide](screenshots/opensource/os-mobile-rich.png).
- Boundary validation passed for 27 packages. The mobile compatibility export produced iOS and Android bundles with no native implementation changes.
- All 26 workspace type checks passed. The serial workspace test run passed 1,642 tests in 45 files, including canonical registry validation, example execution, CLI, API and MCP coverage. Existing OCR diagnostics appeared during tests. No CLI timeout recurred. Workspace ESLint and Prettier passed on the final reruns.
- The generated design inputs were available for the production rebuild. No replacement fixtures were needed. The template report generator now formats its Markdown output. A transient lint error came from deleting a temporary Playwright config during an ESLint scan. Running the checks in sequence resolved it. Screenshot review prompted a fix for empty tag labels. A browser rerun briefly found duplicate headings during navigation. The regression now waits for exactly one heading and verifies visibility. The final build, static audit and all six journeys passed after these changes.

### Reproduction

Use the repository pnpm toolchain. Run `pnpm typecheck --concurrency=2`, `pnpm check:boundaries`, `pnpm lint`, `pnpm format:check` and `pnpm test --maxWorkers=1`. Run `pnpm --filter @utilora/web build`, `pnpm --filter @utilora/admin build`, `pnpm --filter @utilora/api build` (dry run) and `pnpm --filter @utilora/mobile build` (local export). Run `node scripts/check-opensource-build.mjs` and `pnpm exec playwright test e2e/opensource.spec.ts --workers=1`. For this run the web build, static audit and Chrome server used `UTILORA_NEXT_DIST_DIR=.next-os` to isolate concurrent builds. Chrome used the installed browser via `UTILORA_CHROME_PATH` and a temporary port override. No other Playwright suites were run in this Batch 1 verification.

## Hub and project page redesign (2026-12-24)

- The hub, section pages and project pages use the homepage type scale, buttons and card colours in light and dark themes.
- The setup capture read 2,018 of 2,060 READMEs. 1,002 have usable commands and 741 have declared runtime versions. The other projects show source download steps and typical commands for the language.
- Project pages show setup, project health, license summary, releases, details and similar projects.
- 1,959 projects show a logo: 250 from their README and the rest from the owner's GitHub avatar. 1,219 show a cover: 678 custom GitHub social previews and 541 README pictures. The others use their logo or name as the cover. The files total about 46 MB and are loaded lazily.
- Commands were not run. Star counts are as reported by GitHub.
- Firefox, WebKit, physical devices and a manual screen reader pass were not tested for this change.
