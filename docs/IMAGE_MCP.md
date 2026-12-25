# Image Tools in MCP (Local and Remote)

## 1. Local MCP (stdio)

- Server: `apps/mcp-server/index.ts`, registers every registry tool with `local-mcp` platform (all **144** tools, including all **80 image tools**) plus 3 discovery tools (`search_tools`, `list_categories`, `get_tool_details`) = **147 listed tools**.
- Each image tool runs locally in Node via `@utilora/tool-runtime` (`environment: "node"`). Heavy engines (`@utilora/image-engine`) load lazily inside tool execution; `@napi-rs/canvas`, `utif`, GIF codecs and WASM codecs work on the local machine.
- Tools accept their canonical schemas. Image file inputs accept inline `bytes` (subject to limits) or structured file references when the host supplies a resolver; local stdio MCP does not expose arbitrary filesystem paths as image inputs. Outputs follow the tool output schema (bytes or file references depending on host `files` API).
- OCR/HEIC/AI-model tools require local assets under `apps/web/public/ocr`, `apps/web/public/heic` and `apps/web/public/image-models` (or environment overrides `UTILORA_OCR_ASSETS`, `UTILORA_HEIC_ASSETS`, `UTILORA_IMAGE_MODELS`). If assets are absent, OCR returns an explicit error.

## 2. Remote MCP

- Server: `apps/mcp-server/remote.ts` (Cloudflare Worker fetch handler) registers only tools with `remote-mcp` platform: **58 tools**, including the same **7 Worker-feasible image tools** (`image_converter`, `image_compressor`, `image_resizer`, `image_cropper`, `image_rotate`, `image_flip`, `image_inspector`), plus 3 discovery tools = **61 remote MCP entries**.
- Calls are forwarded to `/api/v1/tools/:id/execute` with the caller's API key/token; scopes, quotas, idempotency and limits are enforced by the REST API. No remote MCP image tool bypasses API auth.
- Same Worker codec boundaries as the REST API: pure PNG/JPEG paths work; WebP/AVIF/GIF/TIFF/SVG/Canvas formats fail explicitly and are never silently uploaded or misreported.
- Discovery tools (`search_tools`, `list_categories`, `get_tool_details`) filter by platform so remote MCP only advertises remote-capable tools.

## 3. Transfers/workflows and privacy

- MCP returns tool results directly; it does not auto-chain transfers or workflows. Use engine workflows/CLI locally for multi-step tasks.
- Local MCP keeps files on the local machine. Remote MCP is explicitly remote and requires authorized API credentials; no local failure triggers remote fallback.
- API keys/secrets and file bytes are never logged by the tool runtime; error messages are bounded and payload-free.

## 4. Tests and verification gaps

- `apps/mcp-server/mcp.test.ts` asserts local stdio lists **147** tools and executes canonical tools including image tools; `remote.test.ts` asserts **61** remote entries and forwarding.
- Real external MCP client OAuth flows and remote image execution in deployed Cloudflare Workers with real R2 were **not** tested/deployed (requires authorization and infrastructure); documented as unverified.
