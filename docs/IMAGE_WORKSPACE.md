# Image Workspace (Shared Visual UI)

**Component:** `apps/web/components/processing/image-workspace.tsx` (+ `ImageCompareResultView`) \
**Styles:** Phase 4 section of `apps/web/app/globals.css` \
**Used by:** all 80 published image tools via `visual: "image-workspace"` in tool UI config. The workspace module and result renderer are lazy-loaded client chunks (`next/dynamic`, ssr: false) with accessible loading placeholders.

## 1. Purpose

Every image tool page shares one local preview/input workspace instead of a per-tool uploader or editor. It shows the validated source image on a checkerboard stage, previews the selected settings, and displays the real output after execution.

## 2. Capabilities

| Capability              | Behavior                                                                                                                                                                 | Limits / honesty                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Preview stage           | Renders the local source image with transparency checkerboard; tiny fixture images are enlarged with pixelated rendering so crop handles and regions remain usable       | Preview scaling is display-only; it never changes export dimensions                                            |
| Zoom / Fit              | Decrease/increase zoom and return to Fit; readout shows percentage                                                                                                       | Buttons have accessible labels; fullscreen uses the existing dialog focus trap                                 |
| Before/After comparison | When a result exists, switch between Original, Result and Before / After split; a range slider moves the split divider                                                   | The result is the real exported raster, not a simulated preview                                                |
| Live adjustment preview | Adjustment tools apply an approximate CSS filter to the preview while settings change                                                                                    | Clearly approximate CSS preview; the exported pixels come from the real image-engine filters at full precision |
| Crop overlay            | In crop tools, drag the crop box or its edge/corner handles on the image; numeric `x/y/width/height` fields update in natural pixels and stay in sync when fields change | Cropping discards pixels outside the rectangle; the result renderer reports real output dimensions             |
| Region overlay          | In region-based tools, draw rectangles directly on the preview and remove them; the list is stored in the hidden `regions` JSON field                                    | Regions are expressed in natural image pixels and validated by the tool schema                                 |
| Settings inputs         | Shared workbench renders numeric, select, text, textarea and boolean controls with hints and accessible labels                                                           | Boolean fields render as checkbox toggles                                                                      |
| Result rendering        | `ImageResult` shows file summary, actual size change, dimensions, measured metadata, structured reports, ZIP/file lists, before/after previews and dedicated widgets     | Warnings are visible, never color-only                                                                         |

## 3. Dedicated result widgets

- **Metadata report:** EXIF/GPS/camera/size fields, remaining-metadata verification and JSON report download (`image-metadata-report.json`).
- **Palette:** swatches with hex/RGB values and copyable `--palette-N` CSS variables.
- **OCR:** extracted text, confidence, actual language (code + native name), preprocessing mode, OSD orientation/script status and TXT copy/download.
- **Base64:** text preview with copy/download and data URL.
- **Image comparison:** metric cards plus Before / After slider, Difference heatmap and Side by side modes; source previews come from the validated inputs.
- **Generic image/ZIP results:** result files, archive entry tables, measured method/model/decoder/fallback metadata, warnings and transfer targets.

## 4. Input → result lifecycle

1. The server page passes a serializable tool descriptor (id, name, slug, category, fields, example, processing hints, timeout, version) plus the UI config to the client `ToolWorkbench`, so the full registry and `tool-ui` content stay out of the initial client bundle. The workbench loads initial state from `example`, validates a chosen file through `@utilora/file-core` policy (signature, 16 MB cap, multi-file rules) and stores it in memory/temp references.
2. `ImageWorkspace` reads `inputs` and reports `onChange` updates back to the workbench; crop/region registration is reset when a new source loads, and crop regions reset to full source.
3. **Run** calls `@utilora/tool-runtime.execute(tool.id, inputs, { environment: "browser" })`.
4. The generic image tool executor decodes, runs the shared engine and encodes the output; if `preferReferences` is used the result holds a temp file reference.
5. `ImageResult` resolves the reference, renders metrics/preview and exposes Download, copy, JSON/text export and local transfer options.
6. Reset clears inputs/results; temp object URLs are revoked; temp references expire or can be cleared in Settings.

## 5. Batch and transfers

- Simple single-image tools expose the existing `BatchProcessingPanel` when eligible (excluded: crop/region/privacy/metadata/OCR/creative multi-file/multi-output/non-file-output tools and sensitive tools).
- Dedicated bulk tools (`bulk_image_compressor`, `bulk_image_resizer`, `optimize_images_for_web`) accept up to 20 images and export a ZIP with a per-file report.
- Result transfers show compatible image/PDF targets; image→PDF targets are listed first. **Apply to this tool** requires explicit confirmation and never uploads bytes.

## 6. Responsive and accessibility

- Layout stacks single-column on narrow screens; Playwright mobile checks `/image`, `/image/compress`, `/image/crop`, `/image/passport-photo`, `/image/compare`, `/image/color-palette` and a result state for horizontal overflow and axe violations (0 in the final run).
- Controls keep visible focus styles, accessible names, native inputs/selects and status text. Reduced-motion CSS disables smooth scrolling and workspace transitions.
- Unverified: manual screen-reader walkthrough and 400% zoom audit were not performed; automated axe is not a substitute.

## 7. Performance notes

- AVIF/MozJPEG/OxiPNG/libheif/ONNX Runtime model/Tesseract WASM are fetched only when the specific operation executes, not on initial tool-page load. The shared workspace adds no codec dependency to the initial bundle; the result renderer and `ImageWorkspace` are lazy chunks.
- After bundle splitting, tool-page initial JS is ~971 KB raw / ~282 KB gzip and `/image` is ~816 KB raw / ~232 KB gzip (see [IMAGE_BENCHMARKS.md](IMAGE_BENCHMARKS.md)); the full registry (with Zod schemas) loads as a lazy chunk on first execution, and the commands palette/header use the generated lightweight catalog.
