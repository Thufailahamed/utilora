# Image Toolkit Deployment and Operations Notes

**No deployment, publishing, Cloudflare upload, package release or production credential configuration was performed in Phase 4.** This document lists what a future authorized deployment needs.

## 1. Static assets

| Asset                   | Location in web build                |             Size | Loading                                                                                                           |
| ----------------------- | ------------------------------------ | ---------------: | ----------------------------------------------------------------------------------------------------------------- |
| AVIF encoder WASM       | `/image-wasm/avif_enc.wasm`          |  3,485,872 bytes | Lazy when AVIF encode executes (`@jsquash/avif`)                                                                  |
| MozJPEG encoder WASM    | `/image-wasm/mozjpeg_enc.wasm`       |    251,524 bytes | Lazy for progressive JPEG (`@jsquash/jpeg`)                                                                       |
| OxiPNG WASM             | `/image-wasm/squoosh_oxipng_bg.wasm` |    236,042 bytes | Lazy for PNG optimization                                                                                         |
| HEIC decoder WASM       | `/heic/heic-decoder.wasm`            |     ~610 KB file | Lazy when HEIC decode runs (libheif/libde265)                                                                     |
| OCR worker/cores/models | `/ocr/*`                             | ~33 MB directory | 12 languages + OSD; lazy per language/run                                                                         |
| ONNX Runtime + models   | `/image-models/*`                    | ~52 MB directory | ORT WASM + U²-Netp/MI-GAN (two <25 MiB parts joined in memory for the Workers asset limit)/Swin2SR; lazy per tool |

WASM files must be served same-origin with correct `application/wasm` MIME, immutable caching/versioned filenames ideally, and compression enabled (Vite/Next static serving handles this). CSP must retain `'wasm-unsafe-eval'` in `script-src` and `worker-src 'self'`; no `'unsafe-eval'` in production. Node deployments need `@napi-rs/canvas` native binaries for the platform or accept pure PNG/JPEG-only fallback.

## 2. Build and runtime requirements

- Website: Node 22+ / Next.js 16.5.3 build (`pnpm --filter @utilora/web build`), produces 600 static pages in the verified build.
- Admin: `pnpm --filter @utilora/admin build`; `/processing` shows registry-derived Image toolkit monitoring (no fabricated telemetry).
- API Worker: `pnpm --filter @utilora/api build` (Wrangler dry-run) — 8,954.43 KiB raw / 1,876.16 KiB gzip overall bundle, under 3 MiB gzip. Image tools in real Workers support pure PNG/JPEG only; no Canvas/Skia/WASM/OCR. Configure real D1/R2 only after approval.
- Remote MCP Worker: `apps/mcp-server/remote.ts` forwards 61 tools (58 + 3 discovery) to the API; requires API_URL and auth.
- Local MCP/CLI/node consumers: install workspace dependencies including `@napi-rs/canvas`; asset paths `apps/web/public/ocr`, `apps/web/public/heic`, `apps/web/public/image-models` (overrides `UTILORA_OCR_ASSETS`, `UTILORA_HEIC_ASSETS`, `UTILORA_IMAGE_MODELS`).
- Mobile: existing Expo app preserved; `pnpm --filter @utilora/mobile typecheck` and `build` verified; no new native image UI.

## 3. Privacy/security configuration

- Local-first browser execution needs no image-processing backend or storage bucket. No image upload endpoint is called by standard UI.
- If remote API image execution is offered: require API keys/scopes (`files:write/read`, `jobs:write/read`, `tools:execute`), configure R2 and D1, enforce body limits (4 MB inline, 16.5 MB upload, 1 MB job JSON), TTL cleanup, rate limits and credits. Document real Worker format boundaries (PNG/JPEG only).
- Keep ad slots inert until configured, consented and explicitly approved. No analytics/telemetry was added for image processing.
- Do not enable service-worker caching for large WASM/OCR assets without cache-size/eviction design; initial offline coverage is pages/shared assets only.

## 4. Operational checks before launch (requires approval)

1. Deploy web/admin to approved hosting; verify same-origin `/image-wasm/`, `/ocr/`, `/heic/` and `/image-models/` MIME/cache headers (large lazy assets should not be pre-cached by the service worker blindly).
2. Re-run full smoke E2E against deployed URLs (Chrome), plus Firefox/Safari/Edge manual checks; check CSP console errors in production.
3. Verify API Worker real-Worker execution for the 7 API-listed image tools with real R2/D1; confirm unsupported codecs fail cleanly.
4. Monitor error reports/rate limits/log redaction; ensure no payload/file bytes in logs.
5. Measure real-user performance/field metrics; optimize tool-page bundle (initial JS grew with expanded registry/tool UI; see [IMAGE_BENCHMARKS.md](IMAGE_BENCHMARKS.md)).
6. Confirm legal/licensing review for LGPL libheif/libde265, HEVC patent questions, ONNX model weights and OCR model notices.

## 5. Rollback

Because tools are static pages plus local JS, rollback is a web build rollback; registry-driven routes/assets are versioned together. API Worker rollback is a separate Wrangler deployment (not performed). No database migrations were added for image tools.
