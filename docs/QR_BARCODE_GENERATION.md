# QR and Barcode Generation

## QR codes

QR encoding uses the maintained MIT-licensed `qrcode` package, imported lazily. Utilora builds the payload, then renders its own SVG (module runs as a path) and a real PNG raster through the engine's stored-deflate PNG encoder.

Supported payload presets: universal text/URL, website, Wi-Fi, email, SMS, WhatsApp, vCard, location, calendar event, plain text and bulk (one code per line, exported as individual SVGs plus a ZIP).

Customisation: size 96–2048 px (SVG), quiet-zone margin 0–16 modules, error correction L/M/Q/H, foreground/background colours that must differ, and an optional centre logo supplied as a base64 PNG/JPEG data URI. Logos cover modules, so error correction H is recommended and a warning is shown otherwise. The PNG artifact is capped at 512 px because stored-deflate PNGs are large; the SVG keeps the requested size.

Content is capped at 2,500 characters. Content that does not fit the chosen error-correction level fails with a readable error instead of emitting a broken code.

When **Also export PDF** is enabled, the generated SVG is embedded as vector graphics on an A4 page by the shared PDF engine. SVG and PNG remain the primary artifacts.

## Barcodes

| Symbology | Implementation                                                   | Check                            |
| --------- | ---------------------------------------------------------------- | -------------------------------- |
| Code 128B | Native symbol table, start A, checksum mod 103, stop pattern     | Built-in check symbol reported   |
| EAN-13    | Native L/G/R tables and parity pattern                           | Check digit computed or verified |
| UPC-A     | EAN-13 with a leading zero, 95 modules                           | Check digit computed or verified |
| Code 39   | Native patterns, start/stop, optional mod-43 reference character | No built-in check digit          |

All barcodes render as SVG and PNG with configurable height, module width, text label and colours. Invalid characters, invalid check digits and wrong digit lengths are rejected.

## Verification

- Registry and engine tests cover known EAN-13/UPC-A values, invalid check digits, Code 128 checksum bounds, Code 39 character rejection and QR PNG signatures.
- `scripts/verify-qr-codes.mjs` independently decodes generated QR PNGs with the system's OpenCV `QRCodeDetector` (verification only; OpenCV is not bundled).
- Barcode patterns are validated structurally and algorithmically. No hardware scanner test is claimed.

## Honest limits

EAN-13 and UPC-A patterns are not product registrations. Retail use requires a GS1 company prefix and correctly assigned product numbers. Always scan printed codes before publishing.
