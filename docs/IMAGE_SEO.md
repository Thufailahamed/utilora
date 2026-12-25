# Image Toolkit SEO and Structured Data

## 1. Route and content architecture

- Dedicated category homepage at **`/image`** (`apps/web/app/image/page.tsx`) with unique title/description/canonical/Open Graph fields, 80 real tools grouped into 8 task groups, search, local recent/favorite tools, 8 FAQs, privacy/honest limits, honest capability-limits explanation, developer links and inert ad slots (unless explicitly configured/consented).
- Canonical tool routes follow `/image/<slug>` generated from the registry, e.g. `/image/convert`, `/image/compress`, `/image/resize`, `/image/crop`, `/image/metadata`. Legacy Phase 2 URLs 308-redirect in `apps/web/next.config.ts`:
  - `/image/image-converter` → `/image/convert`
  - `/image/image-compressor` → `/image/compress`
  - `/image/image-resizer` → `/image/resize`
  - `/image/image-cropper` → `/image/crop`
  - `/image/metadata-inspector` and `/image/image-inspector` → `/image/metadata`
- Nine published image subcategory routes (convert, compress, resize, crop, edit, creative, social, analyze, privacy) exist under `/topics/image/...`; subcategory pagination/metadata/canonical/breadcrumb/JSON-LD come from the canonical registry.
- Each of the 80 tool UI configs (`apps/web/lib/image-tool-ui*.ts`) provides unique how-to steps, limitations, privacy copy, FAQs, examples, option labels and related content rendered by shared templates. No thin doorway pages or fabricated popularity/history/ratings are shown.
- All 80 target image tools are published including `heic_to_jpg` and `heic_to_png`; out-of-scope capabilities (HEIC encoding, face recognition, generic generative editing) are excluded from registry/routes/sitemap and explained honestly on `/image`.

## 2. Metadata, structured data and crawlability

- Every published tool, category and populated subcategory page gets unique title/description/canonical/Open Graph metadata from `tool-registry`/page helpers.
- Structured data: `/image` emits BreadcrumbList + CollectionPage + FAQPage JSON-LD (E2E verified); tool pages use the shared tool-page structured-data template (breadcrumbs, software/tool, FAQs where configured); `/image` internal links connect groups to every tool page.
- `scripts/generate-page-inventory.mjs` lists every web route (603 total entries: 550 web, 16 mobile, 37 admin in final run; web build generated 600 static pages including all image tool pages and workflow runners).
- `docs/IMAGE_TOOL_CATALOG.md` and `docs/IMAGE_CAPABILITY_MATRIX.md` are generated from the registry with `node scripts/generate-image-docs.mjs`; tests assert counts/consistency.
- Admin SEO audit (`buildSeoAudit`) in final tests: **198 metadata entries** (144 tools + 9 categories + 37 populated subcategories + 8 collections), 0 errors, unique titles and descriptions; publication audit: **144/144 ready**, 9 live categories, 11 planned, 37 populated subcategory routes.

## 3. Indexing rules

- Published pages: `index, follow`, canonical self URL. Unpublished/empty category routes stay `noindex` and absent from sitemap; unknown routes return proper 404 semantics (`[category]` static params, `dynamicParams=false`).
- Sitemap and service-worker precache lists derive from the registry/page inventory generation; blocked tools cannot leak into sitemap/search.
- Image homepage search (`ImageToolSearch`) searches the canonical registry and announces no-match states honestly; it does not index external content.

## 4. Honest SEO boundaries

- No fabricated search volume, ranking, traffic, ad revenue, testimonials or popularity data is shown or claimed.
- Tool descriptions avoid unverifiable claims such as "AI background removal", "lossless compression" for JPEG or "official passport compliance". The passport tool labels presets as sourced formatting assistance (sources verified 2026-12-21), not authority approval.
- Marketing content readiness is separate: 80 deterministic "One Tool a Day" scenarios are prepared in code/docs but no posts were scheduled/published (see [IMAGE_MARKETING_DEMONSTRATIONS.md](IMAGE_MARKETING_DEMONSTRATIONS.md)).
- Search performance, Core Web Vitals/field data and post-deployment indexing cannot be measured locally; no deployment occurred.
