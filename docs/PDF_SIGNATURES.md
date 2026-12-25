# PDF Signatures (Visual Electronic Signatures)

## What this is — and is not

`pdf_sign` / `signPdf` adds a **visual electronic signature** (drawn, typed or uploaded image) with optional date/caption and placement on selected pages.

- It is **not** a certificate-based cryptographic digital signature.
- It does **not** use a private key, X.509 certificate, CMS/PAdES container, trusted timestamp or signature verification.
- It does **not** claim universal legal validity; this wording appears in tool warnings, result metadata and UI callouts.
- Adding visual content to a PDF that already has a cryptographic signature can invalidate that signature. `countSignatureFields` detects AcroForm signature fields and the output warns with the count and an explicit invalidation notice.

## UI (`PdfSign`)

- Three creation tabs:
  - **Draw:** HTML canvas pad (600×190 logical), pointer/touch strokes, Clear pad, ink detection before accepting; exported as PNG data URL.
  - **Type:** text input (≤80 chars) with style choices Times Italic (script-like), Helvetica Italic, Times Bold, Helvetica Bold and live preview.
  - **Upload image:** local PNG/JPEG (≤3 MB) file input with preview.
- Signature material lives only in React state for the open tab; **never** written to localStorage/IndexedDB, uploaded, logged or persisted.
- Placements: "Place signature on page N" adds a normalized placement (default 30%×8.5% at x=0.62, y=0.80) with drag-to-move and rotation-aware resize handle (min 4%×2.5%).
- Selected placement properties: include date checkbox, date text (ISO default), optional caption label, remove.
- Page navigation, zoom, per-page placement count, explicit non-cryptographic callout.
- Emits `signature` JSON hidden from the generic form; output file is `signed.pdf`.

## Engine (`signPdf` / `parseSignaturePlacements`)

- Up to 30 placements; placement page/x/y/width/height validated inside page boundaries.
- **Typed:** standard italic/bold font variant, auto-fitted to width/height, date line in smaller Helvetica below when `includeDate`, optional caption at top-left.
- **Image:** PNG/JPEG data URL decoded, embedded via `pdf-lib`, aspect-fit centered in placement box, optional date/label.
- Rotated pages use `visualPointToPdf` + page rotation composition so placement and text/date orientation align on screen.
- Warnings always include the non-cryptographic notice; existing signature field count included in output (`existingSignatureFields`), `cryptographic: false`.

## Future cryptographic boundary (not implemented)

- Certificate-based signing requires PKI/key management, certificate selection, CMS/PAdES library review, trusted timestamp authority configuration, signature appearance/validation UI, revocation checking and clear legal disclosures. None is installed or published; no placeholder signature tool is exposed.

## Tests

- Engine: creates a PDF with a text field placeholder; signs with typed text + date + PNG image; asserts signatureCount=2, cryptographic=false, warning text; text extraction contains typed name and date; empty placements rejected; `countSignatureFields` warning path covered via form fixture.
- E2E: `/pdf/sign` type tab → place → include date → apply → result preview, crypto "No" and warning visible; screenshot `docs/screenshots/phase3/pdf-sign.png` and `pdf-sign-result.png`.
- UI signatures are never stored (no storage APIs used in signing code).
