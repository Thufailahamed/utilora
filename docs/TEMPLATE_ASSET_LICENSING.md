# Template asset and licensing review (Phase 15.1)

**Verified:** 2026-12-24. See [TEMPLATE_LICENSING_REPORT.md](TEMPLATE_LICENSING_REPORT.md) for the detailed per-license evidence and conflict analysis, and [TEMPLATE_SOURCE_REGISTRY.md](TEMPLATE_SOURCE_REGISTRY.md) for source policy decisions.

## What is in the published library

- **90 published editable templates**, all licensed imports.
- **Imported license mix:** 58 CC-BY-4.0, 7 CC0-1.0, 12 MIT, 9 MIT-0, 3 Unlicense, 1 Apache-2.0.
- **Imported sources actually harvested:** LibreOffice Extensions & Templates (67 published), Typst official templates (5), Typst Universe packages (15), and three explicitly MIT GitHub files (3). Other approved sources (Apache OpenOffice Templates, Openclipart, Public Domain Vectors, Wikimedia Commons) yielded no batch-1 files; rejected platforms yielded none.
- **Original designs:** authored with the shared text-engine primitives (rectangles, ellipses, editable text, page backgrounds) and the existing neutral-ink/lime design system. No third-party template was reproduced as an original.

## Stored assets and provenance

For every published imported design the pipeline stores under `templates/acquired/<design-id>/`:

- `source/…` — the original licensed source file(s): ODF/OOXML file, or selected Typst/LaTeX/Markdown source files and license/README files.
- `ATTRIBUTION.md` — original title, author, author evidence, source URL, original file URL, exact license identifier and URL, verification date, source license field/value, required attribution, conversion limitations and stored file list.
- The generated preview lives at `apps/web/public/templates-previews/<id>.svg` (copied for the admin preview route as well). The preview is rendered from the converted Utilora definition, not from a remote screenshot.

Original source files are maintained separately from converted definitions for license compliance and inspection. Converted definitions live in `packages/tool-registry/templates-acquired.ts` (imported) or the original template TS modules. The public page displays author/license/source/attribution and conversion limitations.

## Fonts, images and embedded assets

- **Fonts:** No third-party font binary is redistributed. The editor supports three system font names (Arial, Georgia, Courier New); imported template fonts are mapped to the closest supported face and exact-font loss is noted in conversion limitations.
- **Images:** Embedded images are extracted locally under archive safety limits, decoded/downscaled locally and re-encoded to bounded PNG data URLs. Linked/external images are never fetched. Unsupported media are omitted and counted in conversion limitations.
- **ODF/OOXML embedded scripts/macros:** Macro-bearing packages and ODF event-listener/StarBasic content are rejected. No Office macro, script, ActiveX or OLE object is executed or retained in published converted definitions.
- **Brand/trademark risk:** Some source templates contain generic sample company names or decorative backgrounds. Public pages clearly label imported designs as converted/licensed sources and retain author attribution. Rights-holder takedowns are supported via the admin/API lifecycle and the repository takedown script; no lawyer reviewed the collection.

## Rejected / quarantined rights cases

- 52 source/embedded license conflicts were quarantined (for example LibreOffice source pages labeled CC-BY-4.0 whose ODF metadata contained a CC BY-SA or CC0 license notice).
- 84 candidates lacked verifiable author attribution and were quarantined rather than guessing an author.
- Share-alike (CC-BY-SA), GPL/LGPL/AGPL, MPL, proprietary, missing-license and ambiguous “BSD” declarations were not published.
- Platforms with redistribution/competing-library bans (SlidesCarnival, Slidesgo, PresentationGO, Microsoft Create, Canva, Adobe Express, Template.net, Vertex42, SVG Repo, and freemium design platforms) were rejected at source; no files were copied from them.
- Research-only sources (Overleaf, Figma Community, GitLab repos, JSON Resume theme repos, open-source design engines, government design systems, OASIS samples) added links/policy notes only; no files were copied.

## Distribution caveats

The generated Utilora template definition is an adaptation of the original source and carries the original license/attribution metadata. CC-BY, MIT, Apache, ISC and similar notices must be preserved when redistributing the template. CC0/MIT-0/Unlicense templates keep provenance even though attribution is optional. This review is an engineering record, not a legal opinion, and should be refreshed if source terms change or the library is commercialized at larger scale.
