# Template acquisition pipeline (Phase 15.1)

## Purpose and architecture

The pipeline discovers legitimate template sources, verifies per-file licensing and authorship, downloads bounded files, validates untrusted archives/XML, converts editable structures into the shared Utilora template engine, scores quality, detects duplicates, stores provenance and previews, and holds every eligible design at **approved_for_publication** until an explicit operator approval. It never auto-publishes discovered files.

Core code lives in `packages/template-acquisition` (platform-neutral TypeScript):

- `types.ts` — source, candidate, license evidence, quality, fingerprints, lifecycle and collection types.
- `licenses.ts` — license normalization, permission matrix, embedded notice extraction, conflict detection and attribution text.
- `lifecycle.ts` — ordered states, allowed transitions, quarantine rules.
- `quality.ts` — scoring, publication gate, normalized/structure/perceptual fingerprints and duplicate matching.
- `preview.ts` — deterministic SVG preview renderer and 64-bit perceptual preview hash.
- `sources.ts` — source registry and verification dates.
- `adapters/` — format importers (`odf`, `ooxml`, `svg`, `html`, `markup`, `json`, `latex`, `typst`, `formats`).
- `data/collection-manifest.json` / `collection.generated.ts` — generated manifest of every source/candidate decision and published/owned design metadata.

Node-only orchestration scripts live in `scripts/template-acquisition/`:

| Script                      | Responsibility                                                                                                                                                                                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `import-libreoffice.mjs`    | Select license-allowlisted LibreOffice Extensions listings, download/cache, convert, verify license/author, quality-score, duplicate-check, stage                                                                                                                    |
| `import-typst.mjs`          | Official `typst/templates` repository packages; rejects interactive games; verifies `typst.toml`/LICENSE                                                                                                                                                             |
| `import-typst-universe.mjs` | Selected Typst Universe packages from recorded selection data; package-level `typst.toml` license and author checks                                                                                                                                                  |
| `import-github.mjs`         | Explicit MIT GitHub files (Markdown CV, LaTeX CVs) with LICENSE provenance                                                                                                                                                                                           |
| `publish.mjs`               | **Explicit operator approval gate.** Takes staged `approved_for_publication` designs, validates again, stores source/attribution files, generates previews, writes the canonical acquired registry and manifest. Requires `--approve-all-reviewed` (or remains dry). |
| `finalize-manifest.mjs`     | Re-measures stored source/preview storage and regenerates the compiled manifest TS                                                                                                                                                                                   |
| `generate-d1-seed.mjs`      | Generates `infrastructure/d1/template-acquisition-seed.sql` for source registry, published metadata and license/import events                                                                                                                                        |
| `generate-reports.mjs`      | Generates the source registry, licensing and collection reports from the manifest                                                                                                                                                                                    |
| `takedown.mjs`              | Removes a named imported template from generated outputs and records a takedown reason pending registry rebuild                                                                                                                                                      |
| `lib.mjs`                   | Cached polite fetches, hashing, slugs, local image normalization, zip asset extraction                                                                                                                                                                               |

## Lifecycle and gates

`Discovered → License Review → Approved for Import → Downloaded → Converted → Quality Review → Approved for Publication → Published`

Side states: `rejected` (failed quality/duplicate/conversion/source policy), `quarantined` (missing author, incomplete/conflicting license evidence or manual-review license), `takedown` (terminal removal).

1. **Source policy check** — only sources with status `approved` may be harvested; approved means per-file review is permitted, never blanket approval.
2. **Download validation** — capped bytes (4 MiB per source file in the CLI, 16 MiB in adapters), cached by key, no credentials/paywalls bypassed.
3. **Format/macro validation** — ZIP safety limits; reject macros/ActiveX/OLE payloads; reject event-listener/StarBasic ODF files; safe XML parsing with no DTD/ENTITY; bounded SVG/HTML.
4. **License verification** — declared license must normalize to an allowlisted permissive license; source field/value/URL/date recorded; embedded license notices scanned; conflicting notices quarantine the file; share-alike/copyleft/ambiguous/non-commercial licenses do not pass.
5. **Author verification** — embedded metadata author, package author, LICENSE copyright line or explicit source attribution required; otherwise quarantine. No fabricated attribution.
6. **Conversion** — platform-neutral adapter output validated with the shared `parseProject` parser and bill validation; project size/layers/pages/image limits enforced.
7. **Quality scoring** — weighted 0–100 score (visual 13%, typography 14%, layout 10%, images 5%, editability 16%, content usefulness 10%, export compatibility 10%, mobile/edit limits 8%, licensing completeness 14%). Publication threshold is **68** plus editability ≥55, content usefulness ≥45 and absence of critical flags (invalid project, no text, empty page, page without editable text, minimal content, flattened image only, misleading official document, license conflict, missing author).
8. **Duplicate detection** — SHA-256 file identity, normalized text hash, structure signature, color-independent layout signature, 64-bit perceptual preview hash; minor color/copy variants are grouped/rejected as duplicates.
9. **Explicit approval** — CLI stops at `approved_for_publication`; `publish.mjs --approve-all-reviewed` is a separate operator step that revalidates every design and generates the public registry + previews + stored source files.
10. **Admin control** — D1 records sources/candidates/jobs/license events; admin lifecycle actions enforce the transition graph; license metadata changes force `license_review`.

## Commands (local reproduction)

From the repository root, using Node 24 (or the workspace pnpm binary on `PATH`):

```bash
# Discovery snapshot used for LibreOffice (718 public listings, verified 2026-12-24)
# Fetch scripts cache downloads under the OS temp directory: utilora-template-cache-v1

node --experimental-strip-types scripts/template-acquisition/import-libreoffice.mjs --limit 335 --state /tmp/state-final.json
node --experimental-strip-types scripts/template-acquisition/import-typst.mjs --state /tmp/state-final.json
node --experimental-strip-types scripts/template-acquisition/import-typst-universe.mjs --state /tmp/state-final.json
node --experimental-strip-types scripts/template-acquisition/import-github.mjs --state /tmp/state-final.json

# Stage only (no publication):
node --experimental-strip-types scripts/template-acquisition/publish.mjs --state /tmp/state-final.json

# Explicit operator approval after review:
node --experimental-strip-types scripts/template-acquisition/publish.mjs --state /tmp/state-final.json --approve-all-reviewed

node --experimental-strip-types scripts/generate-template-previews.mjs
node --experimental-strip-types scripts/template-acquisition/finalize-manifest.mjs
node --experimental-strip-types scripts/template-catalog.mjs
node scripts/generate-page-inventory.mjs
node --experimental-strip-types scripts/template-acquisition/generate-d1-seed.mjs
node --experimental-strip-types scripts/template-acquisition/generate-reports.mjs

# Removal after a licensing/ownership issue (then regenerate previews/catalog and rebuild):
node --experimental-strip-types scripts/template-acquisition/takedown.mjs <design-id> "Reason for takedown"
```

`scripts/template-acquisition/data/libreoffice-discovery.json` is the captured public listing metadata snapshot; `data/typst-universe-selection.json` records the selected package versions, entrypoints, licenses and authors. Downloaded raw files are cached outside the repo; only published source files + attribution are committed under `templates/acquired/<id>/`.

## Cloudflare infrastructure

- **D1** (`apps/api/migrations/0007_template_acquisition.sql`): `template_sources`, `template_candidates`, `template_import_jobs`, `template_license_events`, `template_source_checks`. Admin API routes under `/api/v1/admin/templates/*` provide source sync/listing, candidate listing/record/transition/metadata/takedown, import jobs and storage status. All mutating routes require the operator bearer token, validate input with Zod, enforce lifecycle transitions and write audit/license events.
- **R2** binding `TEMPLATE_FILES` (configured in `apps/api/wrangler.toml`; optional at runtime, returns honest `STORAGE_NOT_CONFIGURED` when absent): intended for approved source files, template definitions and previews. Takedown deletes configured objects and reports that the static website requires a rebuild.
- **Queues** binding `TEMPLATE_IMPORT_QUEUE` (optional runtime): import job requests enqueue a message; the Worker queue consumer only orchestrates/marks jobs for the isolated local converter, because heavy Office/PDF/Typst conversion must not run inside a Worker. A `template_source_check` message performs a single bounded GET of an approved source's discovery page (from the D1 registry, not from arbitrary message URLs) and stores the result.
- **Cron trigger**: the existing 15-minute scheduled handler keeps cleanup jobs and additionally enqueues at most 10 daily source-health checks for approved sources with a `discovery_url` when the queue binding exists.
- **No provisioning/deployment:** the config contains placeholder bindings; no R2 bucket, Queue, D1 database, paid plan or deployment was created.

## Privacy and security controls

- No payloads, file bytes, credentials, OCR text, user documents or secrets are logged. Source downloads are unauthenticated public files only.
- Archives enforce input size, entry count, per-entry/total size and compression-ratio caps (`@utilora/archive-engine`); ODF/OOXML macro, script, ActiveX and OLE entries are rejected.
- XML uses `parseXmlSafe` (rejects DTD/ENTITY, bounded depth/nodes/size); SVG rejects scripts, event handlers, `foreignObject`, external URLs, unsafe CSS and non-PNG data links; HTML runs through the safe `htmlToMarkdown` sanitizer with no remote fetching.
- All adapters run locally/in-process on explicit local files; no remote conversion service or automatic upload fallback exists. Imported images are decoded locally, downscaled and re-encoded to PNG within editor limits; external references are never fetched.
- Published templates retain conversion limitations and license/attribution metadata on the page and in stored `ATTRIBUTION.md` files.

## Known limitations

- The CLI state file (`/tmp/state-final.json`) is temporary working state; the generated manifest under `packages/template-acquisition/data/` is the durable review record.
- The discovery snapshot is dated 2026-12-24; new listings require re-running discovery/manual review and re-verifying terms.
- ODF/OOXML/OOXML conversion is structural reconstruction, not a pixel-identical Office renderer; Typst/LaTeX/HTML/Markdown imports are editable reconstructions with explicit limitations.
- The Worker cannot perform heavy conversion; the queue consumer only orchestrates and performs lightweight health checks. The local isolated importer is the conversion executor.
- Cloudflare R2/Queues are not provisioned in this workspace; live storage/queue usage is shown as unconfigured until an operator provisions and binds them.
