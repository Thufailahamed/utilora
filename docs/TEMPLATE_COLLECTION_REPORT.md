# Template collection report (Phase 15.1)

Generated from `packages/template-acquisition/data/collection-manifest.json` after the verified batch on **2026-12-24**.

## Final batch summary

| Measure                                                                                             | Count                          |
| --------------------------------------------------------------------------------------------------- | ------------------------------ |
| Sources discovered/researched                                                                       | 28                             |
| Approved sources                                                                                    | 8                              |
| Rejected sources                                                                                    | 13                             |
| Templates discovered/reviewed                                                                       | 789                            |
| Templates legally eligible for redistribution (allowlisted license + no conflict + verified author) | 137                            |
| Templates downloaded                                                                                | 309                            |
| Templates successfully imported/converted                                                           | 269                            |
| Fully editable templates published (imported + original)                                            | 90                             |
| Published imported templates                                                                        | 90                             |
| Original Utilora templates published                                                                | 0                              |
| Total published templates                                                                           | 90                             |
| Duplicates removed                                                                                  | 2                              |
| Quarantined templates                                                                               | 136                            |
| License-conflict records                                                                            | 52                             |
| Missing-author quarantines                                                                          | 84                             |
| Conversion failures                                                                                 | 40                             |
| Stored source files on disk                                                                         | 15396572 bytes (~14.68 MiB)    |
| Generated preview count / bytes                                                                     | 90 / 1330761 bytes (~1.27 MiB) |
| Total measured repository storage (source + previews)                                               | 16727333 bytes (~15.95 MiB)    |

**Batch 1 target (100 verified templates): reached at 127 on 2026-12-24; 90 remain published after the 37 Utilora originals were withdrawn.** The larger 500/1,000/2,500/5,000/10,000+ targets remain future work; no quotas were fabricated to inflate the count.

## Discovery breakdown

- **LibreOffice Extensions & Templates:** 718 listings discovered; 335 passed the initial CC-BY/CC0/MIT allowlist and supported-format filter and were downloaded/processed. 383 other listings were not imported (GPL/LGPL/AGPL/BSD-without-clause, missing license, unsupported database/other formats).
- **Typst official templates (typst/templates):** 8 official templates reviewed; 5 converted and published; 3 interactive games/puzzles rejected as outside document/design categories.
- **Typst Universe (typst/packages):** selected/reviewed preview package names (60 screened in the research window); 17 package entrypoints attempted; 15 published, 1 duplicate rejected, 1 had no extractable sample content.
- **GitHub permissive repositories:** 3 explicitly licensed files/LICENSES reviewed and published (Markdown CV, LaTeX CV, LaTeX CV style).
- **Sources approved but not harvested in batch 1:** Apache OpenOffice Templates, Openclipart, Public Domain Vectors, Wikimedia Commons (API busy during the window). Their policies are recorded in the source registry for future controlled batches.
- **Discovery total used by the manifest:** 718 + 8 + 60 + 3 = 789.

## Source outcomes (processed candidates)

| Source                  | Candidates | Published | Quarantined | Rejected |
| ----------------------- | ---------- | --------- | ----------- | -------- |
| libreoffice-extensions  | 335        | 67        | 136         | 83       |
| typst-templates         | 8          | 5         | 0           | 3        |
| typst-universe          | 17         | 15        | 0           | 2        |
| github-permissive-repos | 3          | 3         | 0           | 0        |

Published imports by source: libreoffice-extensions (67), typst-templates (5), typst-universe (15), github-permissive-repos (3).

## Published imported categories

| Category      | Imported published | Subcategories represented                                                                                          |
| ------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Career        | 18                 | Resume (17), Cover letter (1)                                                                                      |
| Business      | 18                 | Report (15), Project management (3), Proposal (1)                                                                  |
| Finance       | 17                 | Financial spreadsheet (13), Invoice (3), Quotation (1)                                                             |
| Planners      | 11                 | Calendar (4), Project management (3), Daily planner (3), Weekly planner (1), Travel planner (1), Habit tracker (1) |
| Presentations | 11                 | Presentation (11)                                                                                                  |
| Lifestyle     | 4                  | Printable (2), Recipe card (2)                                                                                     |
| Branding      | 4                  | Letterhead (4)                                                                                                     |
| Education     | 3                  | Worksheet (3)                                                                                                      |
| Certificates  | 3                  | Invitation (2), Wedding planner (1)                                                                                |
| Social        | 1                  | Marketing banner (1)                                                                                               |

## Original Utilora templates

None are published. The 37 designs authored for Utilora were taken off the site on 2026-12-25 at the owner's request. Their definitions remain in the repository as engine test fixtures.

## Published imported quality and license mix

- Quality scores: range **78.5–90.3**, average **85.5**; grades: A: 54, B: 36. Every published template has editable text layers on every page, within 20 pages and 80 layers per page, under 4 MB of project JSON, valid per the shared parser, no license conflicts, a verified author, and separately stored licensed source files.
- Published license mix: CC-BY-4.0 (58), MIT (12), MIT-0 (9), CC0-1.0 (7), Unlicense (3), Apache-2.0 (1).
- Published duplicates: 2 removed (lo-dark-gray — duplicate of lo-light-gray; typst-german-fx-invoice — duplicate of typst-classy-german-invoice). Minor color/format variants are grouped by normalized/layout/perceptual fingerprinting rather than counted as separate designs.

## Rejections and failures

### Top non-conversion rejection reasons

- **8×** Quality score 45.8 is below the publication threshold 68. Content usefulness is too low for a published starte
- **5×** Quality flag: page-without-text.
- **3×** Content usefulness is too low for a published starter. Quality flag: minimal-content.
- **3×** Editable layer ratio is too low for a high-quality template. Quality flag: page-without-text.
- **3×** Interactive Typst game/puzzle, not a document or design template in the target categories.
- **2×** Content usefulness is too low for a published starter. Editable layer ratio is too low for a high-quality temp
- **2×** Editable layer ratio is too low for a high-quality template.
- **2×** Quality flag: page-limit-truncated.
- **2×** Denylisted misleading, regulated or off-category subject.
- **1×** Quality score 49.6 is below the publication threshold 68. Content usefulness is too low for a published starte

### Conversion failures (40)

- **22×** ODF document contains executable event listeners or scripts.
- **11×** ODF macros are not accepted (Basic/Scripts folder found).
- **4×** content.xml: Entry exceeds the uncompressed size limit.
- **1×** Invalid or unsupported project
- **1×** Invalid ODF package: content.xml, styles.xml or manifest.xml is missing.
- **1×** Typst template does not contain extractable content in its sample entrypoint.

Macro/script-bearing ODF packages and DOCX/Office macro payloads are rejected by design; no macro was executed. Some ODF downloads returned 404/oversized responses and were recorded as failed downloads (49).

## Storage and infrastructure cost estimate

- **Measured repository storage for published templates:** 15396572 source/attribution bytes + 1330761 preview bytes = **16727333 bytes (~15.95 MiB)** across 90 preview files and 90 stored source trees.
- The converted registry TypeScript (including full editable definitions) is also in the repository but not counted as R2 asset storage; a production R2 layout would store source objects, definition JSON and previews separately.
- **Cost estimate:** no Cloudflare resources were provisioned, so actual cost is **$0 measured**. At this batch size, storage is far below common R2/D1 free tiers; Cloudflare Queues generally requires the Workers Paid plan (currently listed around $5/month, subject to current Cloudflare pricing) once queues/Workers are deployed. A real 10,000-template library would need a dedicated storage/egress estimate before provisioning. No paid service was created or activated.

## Remaining blockers / honest notes

- 136 candidates are quarantined (84 missing author verification, 52 license conflicts) and remain unpublished; resolving them requires direct author/license confirmation, not assumptions.
- 40 conversion failures include 33 macro/script-bearing files, 4 oversized content streams, malformed packages, 1 Typst entrypoint without extractable sample content and 1 invalid project. They were not published.
- Typst/LaTeX/HTML/Markdown conversions are **reconstructed editable content** rather than compiled TeX/Typst rendering; limitations are displayed on every affected template. LibreOffice ODF conversions preserve structure and page geometry but cannot reproduce macros, indices, animations, charts and all media; these limits are stored per template.
- No deployment, Cloudflare resource provisioning, ad/subscription activation or native mobile work was performed. 500/1,000/2,500/5,000/10,000 targets remain open.
