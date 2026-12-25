# Template project v1

A project contains `version` equal to 1, a matching registry `id`, width and height from 100 through 4096 units, and 1–20 pages. Each page has a six-digit hex or transparent background and up to 80 ordered layers. Last layer paints on top. Coordinates are measured from the top left. Rotation in degrees uses the layer origin. Text starts one font size below that origin and advances 1.3 em per explicit line.

Layers carry kind, label, x, y, w, h, angle, color, size, font, bold and value. Supported kinds are text, bill, rect, ellipse and image. Bill values use a three-letter currency code, discount percent and tax percent on separate lines, followed by up to eight description|quantity|unit price rows. The generator rounds line amounts, percentage discount and tax to two decimals. Currency labels do not convert prices. Verify applicable rates and rounding before issuing a document.

The parser rejects unrecognized keys, external image sources, unsupported fonts, out-of-range numbers and excessive inputs. Text is limited to 40 lines and 1,500 UTF-16 units per layer. JSON is bounded to 4 MB. Imported image layers require PNG data with bounded header dimensions and a combined 16 MP limit. Header validation alone does not establish full image integrity. No raw SVG, HTML, scripts or font files are accepted. React renders user text as text nodes. Keep registry IDs stable and add explicit migrations before changing version.

## Registry metadata extension (Phase 15.1)

The editable project schema remains **version 1 unchanged**. Imported registry `Design` entries add optional provenance metadata outside the project payload: `subcategory`, `collections`, `language`, `sourceName`, `sourceUrl`, `author`, `licenseUrl`, `attribution`, `attributionRequirement`, `editableFeatures`, `conversionLimitations`, `verifiedAt`, `qualityScore`, `sourceFormat`, `sourceId`. The collected manifest and stored source/attribution files live under `packages/template-acquisition/data/` and `templates/acquired/<id>/`. All 129 published definitions are validated by the shared v1 parser before build/publish; no external image or script URLs are allowed in a project.
