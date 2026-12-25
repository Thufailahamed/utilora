# Image Tools in the REST API and SDKs

**API Worker:** `apps/api/index.ts` (Hono on Cloudflare Workers + D1; optional R2 `FILES` binding) \
**Discovery:** `GET /api/v1/tools` returns **58 API-listed tools**, including **7 image tools**. \
**SDK sources:** `packages/sdk-typescript`, `sdks/python` (generated canonical contracts).

## 1. Remote-image exposure (Worker-feasible only)

| Tool               | Endpoint                                     | Notes                                                                                                      |
| ------------------ | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `image_inspector`  | `POST /api/v1/tools/image_inspector/execute` | Header-only pure JS metadata report                                                                        |
| `image_resizer`    | `/execute`                                   | Pure JS PNG/JPEG path in Workers; WebP/other codecs need Canvas and return explicit errors                 |
| `image_compressor` | `/execute`                                   | Pure JS PNG/JPEG core path                                                                                 |
| `image_converter`  | `/execute`                                   | PNG/JPEG source/target core path; WebP/AVIF/BMP/GIF/TIFF/SVG depend on Canvas and are unavailable remotely |
| `image_cropper`    | `/execute`                                   | Pure JS PNG/JPEG crop                                                                                      |
| `image_rotate`     | `/execute`                                   | Pure JS PNG/JPEG 90/180/270 rotation                                                                       |
| `image_flip`       | `/execute`                                   | Pure JS PNG/JPEG horizontal/vertical flip                                                                  |

All other **73 image tools are local-only** (`web`, `local-mcp`, `cli`, `sdk` platforms; `browser`/`node` environments) because they need Canvas/Skia, WASM codecs, OCR assets/models or multi-file/browser UI flows. They are absent from `/api/v1/tools`, remote MCP and remote API execution (404/NOT_FOUND). They must never be described as cloud-executable.

**Important Worker limitation:** `@napi-rs/canvas` is not available in Workers; image-engine uses pure JS PNG/JPEG codecs there. Formats requiring Canvas/WebP/AVIF/GIF decode/encode fail with explicit messages. Real-Worker tests for the 7 tools were not run against Cloudflare (only local Worker-compatible code and fake D1/R2 tests); deployment is not authorized.

## 2. API limits and auth

- Same API gateway/auth as other tools: scoped API keys, `tools:execute` scope, atomic credit/rate-limit reservation, `Idempotency-Key` support on `/jobs`.
- **Inline execute request body limit:** 4,000,000 bytes (Hono `bodyLimit`) for `/api/v1/*` except files; inline bytes are a small fallback. Input/output caps per tool otherwise follow registry schema; image schema caps 16 MB local / smaller practical inline limits.
- **Uploads & jobs:** `POST /api/v1/files` (scope `files:write`, raw binary body with `Content-Type` and `?name=` / `x-file-name`) with body limit 16.5 MB, signature validation via `@utilora/file-core`, allowed formats include PNG/JPEG/WebP/GIF/BMP/TIFF/AVIF, R2 required (`STORAGE_NOT_CONFIGURED` when absent), 30-minute temp TTL, owner checks. Jobs (`POST /api/v1/jobs`) require `jobs:write` + `tools:execute`, configured R2, max job payload 1 MB, reject heavy/non-worker-compatible tools with `UNSUPPORTED_JOB`, reserve credits atomically, expire after 1 hour; job result file references are owner-scoped.
- **No automatic upload:** browser tools never call the API silently; remote API execution is an explicit developer action.

## 3. SDKs and typed contracts

- Canonical Zod input/output schemas are shared. The TypeScript SDK types include all 144 tool IDs (`ToolInput`/`ToolOutput`); only tools declaring `api` can be executed through the REST client. Local-only image tools are executed via local MCP, CLI or Node runtime.
- Python and TypeScript REST SDKs call `/api/v1/tools/:id/execute`; they do not bundle local image engines. Remote file upload/job helpers follow the scoped `/files` + `/jobs` flow.
- No paid infrastructure or live credentials were provisioned; API tests run with fake R2/D1 test harnesses.

## 4. Verified build and tests

- `pnpm --filter @utilora/api build` (Wrangler dry-run): **8,057.85 KiB raw / 1,682.42 KiB gzip** total Worker bundle; under Cloudflare's 3 MiB gzip limit but bundle growth is tracked as technical debt.
- `apps/api/api.test.ts` asserts `/api/v1/tools` returns 58 tools, auth/scopes/rate limits, uploads/jobs/ownership boundaries with fake R2, and no remote exposure for local-only tools.
- Remote API execution of the 7 image tools against real Workers/R2 was **not verified** in Phase 4; see [IMAGE_TEST_REPORT.md](IMAGE_TEST_REPORT.md).
