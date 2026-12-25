# Image Workflows

**Engine:** `@utilora/workflow-engine` (`IMAGE_WORKFLOWS`, `ALL_WORKFLOWS`) \
Six image workflows are validated DAGs with typed input bindings, step permissions, budgets and intermediate temp-file cleanup. They execute locally through `runWorkflow` and are covered by `tests/phase4-workflows.test.ts`.

## 1. Published workflows

| Workflow ID                  | Name                               | Steps                                                                                        | Purpose                                                                        |
| ---------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `image-website-optimization` | Website image optimization         | `image_resizer` → `image_converter` → `image_compressor` → `image_remove_metadata`           | Resize, convert to WebP, compress and strip metadata for web delivery          |
| `image-ecommerce-product`    | E-commerce product images          | `image_remove_background` → `image_change_background` → `image_resizer` → `image_compressor` | Cut out product, set clean background, export square catalog size and compress |
| `image-social-preparation`   | Social media image preparation     | `image_aspect_ratio` → `image_resizer` → `image_add_text` → `image_compressor`               | Prepare a social-size image with optional caption overlay                      |
| `image-document-preparation` | Scanned document image preparation | `image_cropper` → `image_contrast` → `image_remove_metadata` → `pdf_jpg_to_pdf`              | Crop/clean a scan, strip metadata and convert to PDF (cross-toolkit transfer)  |
| `image-privacy-protection`   | Privacy protection                 | `image_blur_face` (pixelate/blur mode) → `image_remove_metadata`                             | Redact selected regions and strip metadata before sharing                      |
| `image-bulk-web-conversion`  | Bulk image conversion for the web  | `optimize_images_for_web`                                                                    | Multi-image resize + WebP conversion + compression + metadata stripping → ZIP  |

(An older `image-optimize` reference workflow also remains in the workflow engine alongside Phase 2/3 workflows; the six above are the Phase 4 domain workflows.)

## 2. Inputs and budgets

- Workflows accept structured temp `fileId` inputs (and region JSON for privacy), validate required inputs and bind `fileId` outputs between steps via `fromStep` → tool input fields.
- Step permissions and budgets (max steps/credits/time) are enforced by the shared workflow engine; unknown tools/cycles/invalid bindings fail validation.
- Intermediate temp files are owned and cleaned up after execution; final outputs are stored as temp references in tests or local runtimes.
- Cross-toolkit step `pdf_jpg_to_pdf` demonstrates image → PDF handoff inside a workflow without uploading either file.

## 3. Evidence

`tests/phase4-workflows.test.ts` (8 tests): validates registration/validation of all six workflows with budgets/permissions, then runs each workflow end-to-end with real image inputs and asserts output format/dimensions/metadata/ZIP cleanup. The privacy test pixelates regions then strips metadata and verifies both pixel change and no EXIF in output.

## 4. Website runner

- **Route:** `/workflows/run/<workflowId>` (statically generated for all six image workflows; unknown IDs return 404). Templates are listed on `/workflows/templates` with real **Run workflow** links; no fake controls are shown for PDF workflows.
- **UI:** `apps/web/components/workflows/image-workflow-runner.tsx` + metadata in `apps/web/lib/image-workflow-ui.ts`. Users pick an image (or up to 20 images for bulk conversion), adjust typed options, press **Run workflow**, see per-step progress/states, cancel, and download the real output. The privacy workflow prefills a center region and the document workflow prefills crop dimensions from the uploaded image; both remain editable.
- **Execution:** uploads are validated locally with `@utilora/file-core` (signature + 16 MB + image formats), seeded into owner-scoped browser temp storage via `webFiles`, and executed by `runWorkflow` imported lazily on Run with `webFiles.executionFilesWithCleanup()`. Intermediate temp files are deleted by the engine; the final output is resolved and previewed (image/PDF/ZIP download). Only run metadata (workflow, state, duration) is recorded via `recordWorkflowRun`; input bytes and output bytes are not stored in history.
- **Limits:** PDF workflow templates remain engine/CLI-only (no website runner yet); there is no visual graph editor, branching, remote execution or fake success state. Website runs are local-only; file bytes are never uploaded and only workflow/duration metadata is saved to local history.

## 5. Verification

`tests/phase4-workflows.test.ts` validates all six workflows with budgets/permissions, runs every workflow end-to-end, and asserts complete runner UI metadata (every workflow has fields matching its declared inputs). `e2e/phase4-workflows.spec.ts` covers the six runnable template links, invalid upload rejection, website-optimization run/download (WebP bytes verified), document-preparation auto-crop/PDF result, mobile overflow and axe checks.
