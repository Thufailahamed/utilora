# PDF Workflows (Phase 3)

Five PDF workflows are implemented in `packages/workflow-engine/index.ts` and exported through `PDF_WORKFLOWS` / `REFERENCE_WORKFLOWS`. They use the existing DAG runner: typed bindings (`literal`, `fromInput`, `fromStep`), validation of cycles/unknown tools/input-output paths/budgets/permissions, cancellation, partial results and cleanup of intermediate temporary files.

## Workflow 1 — `pdf-document-optimization` (Document optimization)

**Steps:** `pdf_merge` → `pdf_compress` → export final file reference.  
**Inputs:** `files` (array of `{ name, fileId }`, at least two), `preset` (default `balanced`).  
**Outputs:** final `fileId`, `filename`, `pageCount`, `originalSize` (merge total), `resultSize` (compress).  
**Budget/permissions:** 2 steps, 60 s, allowed tools `pdf_merge`, `pdf_compress`, environments browser/node/worker.  
**Test:** merges two 2-page PDFs → 4 pages, compresses, exports `compressed.pdf`, intermediate merged file cleaned from temp store.

## Workflow 2 — `pdf-document-preparation` (Document preparation)

**Steps:** `pdf_organize` (page plan) → `pdf_add_page_numbers` (`number-of-total`, bottom center) → `pdf_add_watermark` (text, diagonal, opacity 0.18) → export.  
**Inputs:** `fileId`, `plan` JSON (e.g. reorder/rotate), `watermarkText` default `CONFIDENTIAL`.  
**Outputs:** final `fileId/filename/pageCount`, `numberedPages`.  
**Test:** reorders/rotates pages, verifies rotation 90 on page 1, extracted text contains `CONFIDENTIAL` and `1 of 2`, `2 of 2`, both intermediate refs cleaned.

## Workflow 3 — `pdf-image-document` (Image document creation)

**Steps:** `pdf_images_to_pdf` (A4, contain, 1 per page) → `pdf_resize` (A4 portrait scale) → `pdf_compress` (balanced) → export.  
**Inputs:** `files` array of image entries `{ name, fileId }`.  
**Outputs:** final `fileId/filename/pageCount/resultSize`.  
**Test:** two PNG images → 2-page A4 PDF (595.28×841.89 pt), compressed file, both intermediate files cleaned.  
**Platforms:** browser/node only (image-to-PDF/compress can use canvas decoders for non-JPEG/PNG).

## Workflow 4 — `pdf-scanned-document` (Scanned document processing)

**Steps:** `pdf_ocr` (searchable-pdf, eng, 200 DPI, grayscale) → `pdf_to_text` (all pages, markers) → export.  
**Inputs:** `fileId`, `pages` default `1`.  
**Outputs:** searchable PDF `fileId/filename`, extracted `text`, `pageCount`, `ocrConfidence`.  
**Test:** OCR on example PDF page 1 creates searchable PDF; text extraction contains "page"; output format PDF.  
**Budget:** 120 s; local browser/node (OCR not remote/Worker). Runs ~0.8 s in Node tests with cached model.

## Workflow 5 — `pdf-secure-preparation` (Secure document preparation)

**Steps:** `pdf_redact` (regions JSON, 120 DPI PNG) → `pdf_edit_metadata` (`removeAll=yes`) → `pdf_protect` (AES-256, user+owner passwords, copying/modifying/annotating disabled) → export.  
**Inputs:** `fileId`, `regions`, `userPassword`, `ownerPassword`.  
**Outputs:** protected `fileId/filename`, `algorithm`, `redactedPages`.  
**Test:** validates encrypted output rejects plain processing, unlocks with user password, confirms empty text extraction, cleared title and two cleaned intermediate files (redacted + metadata-cleared copies).  
**Budget:** 120 s; local browser/node.

## Website availability (honest)

- The public `/workflows/templates` page displays the 5 engine-tested PDF templates read-only with their steps and explains they run through the workflow engine/API/SDK/CLI.
- The website workflow runner currently executes only the built-in JSON checksum template; it does **not** show fake Run buttons for PDF workflows. Exposing general PDF workflow execution in the website runner remains future work.
- `/pdf` lists five step-by-step PDF workflows with links to real tools and explains local temporary transfers; each step works today in the browser.

## Engine usage

```ts
import {
  runWorkflow,
  pdfDocumentOptimizationWorkflow,
} from "@utilora/workflow-engine";
const result = await runWorkflow(pdfDocumentOptimizationWorkflow, {
  environment: "node", // browser in web runner
  randomUUID,
  inputs: {
    files: [
      { name: "a.pdf", fileId },
      { name: "b.pdf", fileId },
    ],
    preset: "balanced",
  },
  files: fileStoreApi, // { readFile, writeFile, preferReferences: true, cleanupExecutionFiles }
});
```

## Not implemented

- Visual workflow editor / general runner UI for PDF workflows.
- Queue/Workflow remote orchestration for Office conversion or OCR offload.
- Credit metering beyond the existing workflow budget settings (each PDF tool declares 1 credit; remote API reservation uses existing quota triggers).
