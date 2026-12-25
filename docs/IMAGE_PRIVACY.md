# Image Privacy and Local-First Processing

Utilora's image toolkit is designed so ordinary image processing never uploads a file. This document distinguishes verified local behavior from optional/browser-dependent features and future paid infrastructure.

## 1. Privacy model

- **Local by default:** all 80 published image tools execute in the browser (or local Node/CLI/MCP) through `@utilora/tool-runtime`. Decoding, filtering, metadata parsing, OCR and encoding happen in memory on the device. No API keys, analytics events or network calls are required.
- **No silent uploads:** local failures never trigger automatic remote processing. Seven Worker-feasible tools are listed for API/remote MCP, but remote execution requires a user/developer to explicitly call the authorized API with an API key and configured R2 for uploads/jobs.
- **Explicit temporary storage:** local results can be stored as owner-scoped temporary references for transfer/export; they expire and can be cleared in Settings (`TemporaryFilesSetting`). File bytes are never sent to analytics or logs.
- **No fabricated privacy claims:** background removal, inpainting, upscaling, OCR, privacy blur and metadata removal all run locally; neural models run on-device from same-origin assets with explicit classical fallbacks and never upload images when the model is unavailable.

## 2. Privacy tools

| Tool                                               | What it does                                                                                          | Honest boundary                                                                                                                                                      |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `image_blur_face` (`/image/blur-face`)             | Blurs or pixelates manually drawn regions; optional browser face detection when `FaceDetector` exists | Works for any private region (faces, documents, plates). Automatic detection is browser-dependent; manual regions are always applied. No face recognition/biometrics |
| `image_remove_metadata` (`/image/remove-metadata`) | Strips EXIF/GPS/XMP/IPTC/ICC/PNG text/comments/embedded thumbnails; verifies remaining metadata       | Uses lossless container stripping when possible; re-encodes and bakes orientation when needed. See [IMAGE_METADATA.md](IMAGE_METADATA.md)                            |
| `image_inspector` (`/image/metadata`)              | Shows metadata actually present (including GPS warning)                                               | Read-only report; does not edit files                                                                                                                                |
| `image_make_transparent`                           | Chroma-key color removal                                                                              | Affects similarly colored pixels inside subject too                                                                                                                  |

The `image-privacy-protection` workflow runs region pixelation/blur through `image_blur_face` and then `image_remove_metadata`, returning a safer image.

## 3. Sensitive data handling

- Passwords/API keys/signatures are not part of image tool inputs; OCR text, metadata and file bytes are never logged.
- Examples and fixtures contain synthetic metadata (`Utilora`, `Test Camera`, synthetic GPS 51.5/…) and synthetic OCR text (`UTILORA OCR`), never real user secrets.
- Object URLs are revoked after use; crop/region data stays in component state/hidden fields and is not persisted to localStorage unless the user's local workspace saves explicit content.
- Content Security Policy allows same-origin WASM (`'wasm-unsafe-eval'`) for codecs/OCR without production `'unsafe-eval'`; workers are restricted to same-origin.

## 4. Privacy limitations to communicate

- Metadata removal from GIF re-encodes all frames and drops comments/application extensions; ICC profile cannot be preserved in every re-encode path.
- Removing metadata does not remove visible content in pixels (e.g., text in the image, faces, reflections). Use blur/pixelate/crop tools and inspect output.
- Pixelation/blur strength is user-controlled; weak settings may be reversible. Verify before sharing.
- Browser extensions, compromised devices or OS-level clipboard/screenshot tools are outside Utilora's control.
- OCR runs locally with the 12 installed models + OSD; recognized text is not sent anywhere. HEIC decoding and local ONNX neural inference also run on-device from same-origin/model-directory assets with no upload fallback.

## 5. Verification

- `tests/phase4-image-tools.test.ts` includes a test that representative local image tools make no network requests.
- `tests/phase4-image-engine.test.ts` verifies lossless metadata strip, EXIF orientation baking, pixel-identical DPI edits and verification reports.
- Playwright `e2e/phase4.spec.ts` covers privacy region drawing, metadata viewer/remover and OCR local status.
- Remote API privacy boundaries for uploads/jobs are tested with fake R2 in `apps/api/api.test.ts`; no production R2/D1 was configured or deployed.
