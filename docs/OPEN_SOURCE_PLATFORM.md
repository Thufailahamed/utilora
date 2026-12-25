# Utilora Open Source

## Snapshot and acquisition

The website, public REST operations and both MCP transports share the same versioned discovery snapshot. Discovery and guides require no subscription. GitHub is the upstream data source. Utilora Trending is independent. See [queries and observation times](opensource-sources.json), [GitHub search](https://docs.github.com/en/rest/search/search), [repository REST endpoints](https://docs.github.com/en/rest/repos/repos) and [API best practices](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api). No GraphQL credentials were needed.

Run `node scripts/import-opensource.mjs /private/cache/run-id` from the repository root for a new snapshot. Use an empty directory for new observations. Retry with the same directory to resume. The offline flag only processes existing cached responses. It can produce an incomplete replacement, so use a complete cache and review the diff before publishing. The initial sample used custom queries recorded in the source manifest. Subsequent imports use the checked-in rotation. A search page is a sample, not an exhaustive topic inventory. Commands use a private directory outside the site. Remove transient upstream responses according to local retention policy.

Public records pass a strict GitHub field parser and SPDX allowlist. These are license signals, not a license audit. The catalog contains short project descriptions supplied by their owners. Do not redistribute repository files or full documentation. No user files, local project code or credentials go to GitHub. The import does not clone or execute repositories. REST discovery uses the public API, separate request pacing, retry budgets and rate reset headers. The Worker rotates topic, age and popularity bands, holds a page cursor and reuses the template acquisition queue. Only the Worker paginates beyond the first search page. Results merge by numeric GitHub ID. Bookmarks use that ID. A rename can change a route and historical redirects are not implemented.

## Schema and evidence

The model is in `packages/tool-registry/opensource/model.ts`. A name contains owner and repository. Stars come from stargazers. The optional subscriber count only comes from subscribers_count. Open items combine issues and pull requests. Never infer separate counts from that field. A push is distinct from a commit. The original fully enriched rows record a commit, language bytes, root entries, selected direct dependencies, a contributor sample, tags and up to six captured releases. Activity, release cadence and popularity do not establish security. Review linked advisories independently. No issue response, CPU or GPU claims are inferred from topic tags.

Guides use a strict schema in `guides.ts` with additional editorial content in `python-guides.json`. A guide is withheld when its commit differs from the catalog. The 93 release-based entries store a documentation commit and README filename. They do not claim a latest commit date or a complete activity record. Search refreshes reuse [captured release refs](opensource-release-refs.json) and fetch direct repository metadata when one of those entries is missing from the search sample. A push change flags a D1 row for review and the export suppresses its detail record. Review changes before accepting a new pin.

For release updates, resolve the public GitHub tag matching the exact package version with `git ls-remote`. Check both the plain version and its v-prefixed form, using the peeled commit for annotated tags. Record the observed ref and commit in the ref manifest. The initial capture matched 86 tags. For the seven other projects, the verifier requires the selected startup line in both the GitHub snapshot and the publisher’s release description. The independent snapshot does not imply a matching tag. The verifier validates the recorded mapping offline. It cannot detect a tag moving upstream without a fresh ref capture.

Run `node scripts/verify-opensource-guides.mjs /private/cache/docs` after importing. Append `--check` to compare evidence without rewriting the ledger. Use a new private cache for fresh verification. The script reads inert source documents, checks publisher links, version, selected requirements, extras and availability of an unyanked file. LlamaFactory’s old GitHub spelling redirects to its current repository. The Nerfstudio and vit-pytorch records cite GitHub in their publisher descriptions. Project examples must match a line or inline code span after stripping prompts and trailing comments. The script records hashes and source line numbers in [the verification ledger](opensource-guide-evidence.json) and regenerates compact browser anchors. PyPI files can change, so inspect hash differences before accepting an update. Rebuild after regenerating the page inventory and run `node scripts/check-opensource-build.mjs` against the web output.

The two pip steps per new guide use [pip install](https://pip.pypa.io/en/stable/cli/pip_install/) and [pip show](https://pip.pypa.io/en/stable/cli/pip_show/) syntax with publisher values from the [PyPI release API](https://docs.pypi.org/api/json/). The top-level version is pinned. Transitive dependencies, optional backends and wheel availability on a specific device are not guaranteed. See the [packaging tutorial](https://packaging.python.org/en/latest/tutorials/installing-packages/) for virtual environments. Other commands are project examples. Packages installed without an explicit version can change after the cited commit. Documentation evidence does not qualify as a human review or execution. Reserve “Reviewed by Utilora” for signed editorial review and “Successfully tested in an isolated environment” for a disposable environment with dated evidence. Treat mismatches as stale. No installation runner is connected. All current guides are documented only. The flow diagrams and learning assessments are editorial. Python comparisons check one minimum version. Hardware, platform support, environment variables, cloud cost and production settings stay unspecified unless sourced.

## Captured setup commands

`scripts/capture-opensource-setup.mjs` gives projects without an editorial guide a cited starting point. It resolves the default branch commit with `git ls-remote`, reads that commit's README and one language manifest from raw.githubusercontent.com, and writes `packages/tool-registry/opensource/setup.json`. Run `node scripts/capture-opensource-setup.mjs /private/cache/setup` after importing a snapshot. The same cache resumes a run and `--offline` only parses cached files.

The file stores single command lines, their line numbers, second-level README headings and declared runtime versions. It does not store README text. A command is kept only when it sits in a shell block under a setup heading and starts with a known tool. Pipes, redirects, substitutions, command separators, inline secrets and lines over 160 characters are rejected. A `partial` flag marks blocks with rejected lines, and the page links to the full block. Nothing is executed. Pages say that Utilora has not run the commands. Commands listed together can be alternatives.

Projects with no usable commands show how to get the source and typical first commands for the language, labelled as not taken from the project. `setup.ts` is server only. Do not import it from a client component.

## Project logos and covers

`scripts/capture-opensource-images.mjs <image cache> <setup cache>` saves small WebP copies in `apps/web/public/opensource/logo` and `cover`. Pages never load pictures from GitHub.

- Logo: a roughly square project logo from the README, else the repository owner's GitHub avatar. For a project owned by a person, that avatar can be a photo of them.
- Cover: the custom social preview the owner set on GitHub, else a wide README picture. Badges, sponsor sections and files outside the owner's GitHub account are skipped. GitHub's automatic preview cards are not used.
- Projects with no suitable picture show a title card in their logo colour.

`images.json` holds the display data and `docs/opensource-image-sources.json` records the source URL of every picture. Names, logos and pictures belong to their owners, and each project page says so. To honour a removal request, delete the files and the entries for that project, and exclude it before the next capture.

## Website presentation

The hub is `apps/web/app/opensource/showcase.tsx` plus the searchable list in `library.tsx`. Project pages are server components in `detail.tsx`, so they do not ship the catalog to the browser. Cover art in `art.tsx` is drawn from the project ID. Its colour comes from the language. No owner logos or remote images load.

"Rising fast" is not Utilora Trending. It lists unarchived original projects created within 180 days with at least 500 stars, ordered by total stars divided by age in days. It needs one snapshot. It measures attention and cannot detect purchased stars.

## Ranking

The last observation must be at most 36 hours old. For 1, 7 or 30 days, choose the latest observation at or before the target time within 12 hours. Deltas are signed differences in actual counts. Trending requires at least 25 baseline stars, five additional stars, a push within 90 days and an unarchived non-fork. The score is the product of

- Natural log of one plus the star gain capped at 5,000.
- One plus the lesser of one and star gain divided by baseline stars plus 100.
- One plus nonnegative fork gain divided by star gain, with this bonus capped at 25%.
- A 1.1 multiplier for repositories created within 180 days and 1.2 for a push within seven days.

Fastest growth orders eligible records by star gain. Emerging restricts ranking to under 1,000 current stars. Total stars, creation time and last push are separate sorts. Caps reduce the influence of spikes but cannot detect purchased stars or coordinated manipulation. An empty baseline displays an explicit limitation. The bundled site uses observations in its build. No live history is implied.

## Cloudflare and security

Migration 0008 defines indexed D1 tables for metadata, topics, daily snapshots, jobs, guides and curated searches. Generate a reviewable, insert-only seed with `node scripts/opensource-database.mjs /tmp/new-seed.sql`. It validates the SQL using in-memory SQLite. It never connects to Cloudflare. Do not apply to remote environments without approval.

The existing 15-minute cron can enqueue discovery and up to six due refreshes per tick. The API requires OS_ENABLED set to 1 and the existing template queue binding. The default is off. Populate D1 and configure bindings in the intended environment first. Schedule targets are 12 hours for projects with at least 1,000 stars and three days for smaller projects. Queue capacity may delay refreshes. Daily snapshot inserts keep the first observation per UTC day with a 400-day retention window. Delayed retries honor Retry-After and rate reset headers. Refresh jobs use ETags and numeric repository endpoints. Manual requests start in review. The operator can publish or hide D1 rows. The protected export at /api/v1/admin/repositories/export?after=0 uses a numeric cursor and 50-row pages. A static rebuild is required to change the site or MCP snapshot. Export-to-build promotion remains manual.

Optional OS_CACHE stores candidate IDs for 15 minutes for the three unfiltered trending windows. The Worker rechecks publication on reads and reranks up to 500 candidates ordered by absolute growth. OS_ARTIFACTS can store versioned Utilora guide JSON during single-record refresh. No raw README mirror. GITHUB_TOKEN, if used, belongs in Worker secrets. Use a public-read-only credential with no private repository access. No production credentials or new services are configured.

Only exact HTTPS github.com owner/name URLs are accepted by the operator form. The API reconstructs requests against a fixed host, disables redirect following and does not request submitted homepages. React renders upstream text escaped. No raw Markdown, remote scripts, model tools or generated commands run. Treat MCP descriptions and results from upstream authors as untrusted data. Search uses bounded lexical matching and curated aliases. Related items use shared topics, category and primary language. There is no semantic model, paid inference, arbitrary agent execution or hidden upload fallback.

## Integration

Use POST /api/v1/repositories/ followed by the exact operation name. The same names are registered in local and authenticated remote MCP.

| Operation                    | Input                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| search_repositories          | query, language, category, license, stars, active, gain, method, difficulty, os, days, sort and page are optional        |
| get_trending_repositories    | days of 1, 7 or 30. When enabled, the unfiltered first page reads D1. Filtered queries and MCP use the bundled snapshot. |
| get_repository_details       | name in owner/name form                                                                                                  |
| get_repository_setup_guide   | name, returns a null guide where absent                                                                                  |
| find_repository_alternatives | name                                                                                                                     |
| compare_repositories         | names array of two to four unique projects                                                                               |
| get_repository_releases      | name, returns null when unavailable                                                                                      |

The website stores only local numeric selections, named lists and recent projects under the existing Utilora storage namespace. The recent tools preference also governs repository recording. No accounts or notification delivery are required for the captured release feed. Ads use the existing consent-controlled directory placement.

## Preparing the editorial queue

Run `node scripts/opensource-review.mjs /private/cache/reviews.json` after source verification. This produces a local review file with up to 20 next candidates prioritized by eligible growth and total stars. The default adapter packages author-written summaries and assessments for review. It does not synthesize instructions. The revision covers repository identity, source hashes, guide content and provider version. An identical revision is reused. Citation, source, step order and version mismatches are rejected. Only zero-cost outputs are accepted. No network model adapter is included or authorized. Reviewed candidates never auto-publish. The private review cache and the D1 operator dashboard are separate.
