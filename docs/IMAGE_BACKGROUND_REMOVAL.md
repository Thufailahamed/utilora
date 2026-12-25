# Background Removal and Replacement

**Tools:** `image_remove_background` (`/image/remove-background`), `image_change_background` (`/image/change-background`), `image_make_transparent` (`/image/make-transparent`). All local; no cloud AI.

## 1. Processing methods

| Method           | Tool behavior                                                                                                                                                                                             | Output labels                                                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auto` (default) | Try local **U²-Netp** neural segmentation (Apache-2.0, ~4.6 MB ONNX via onnxruntime-web). If the model/runtime/assets fail, fall back to classical border-connected color flood with an explicit warning. | `aiUsed=true`, `method: "neural-u2netp"` (+ `+compositing` for change background) on success; `fallback=true`, `method: "classical-border-color-flood..."`, `aiUsed=false` on fallback |
| `ai`             | Require local U²-Netp neural segmentation; fail with `AI_MODEL_UNAVAILABLE` if it cannot run (never silently substitutes classical).                                                                      | `method: "neural-u2netp"`, `model: "U²-Netp (u2netp.onnx, Apache-2.0)"`                                                                                                                |
| `classical`      | Border-connected RGB color flood using `tolerance`/`feather`/`edgeConnected`/`backgroundColor` controls; no neural model load.                                                                            | `method: "classical-border-color-flood"`, `model: "None (classical border color flood)"`, `aiUsed=false`                                                                               |

`image_make_transparent` remains a global chroma-key color-to-alpha tool (can remove matching colors inside the subject) and does not use a neural model.

## 2. U²-Netp neural pipeline (`removeBackgroundNeural`)

1. Decode source image locally (16 MP/12,000 px caps); resize to 320×320 with Lanczos3.
2. Normalize RGB with ImageNet mean/std into float32 CHW `[1,3,320,320]`; run `u2netp.onnx` via `onnxruntime-web` (WASM single-thread, lazy assets from `/image-models/`).
3. Take the first saliency output, min–max normalize to 0–1, bilinearly resize the matte to source dimensions.
4. Apply matte as alpha while preserving source RGB (and multiplying any existing alpha). Output PNG (or configured format for background change).
5. `image_change_background` composites the cutout over a solid color or two-color gradient (vertical/horizontal/diagonal) with `replaceBackground`.

No image data leaves the device; model files/runtime are local same-origin assets. First use downloads U²-Netp (~4.6 MB) + ORT WASM (~14 MB); sessions are cached for the session.

## 3. Classical pipeline (`removeBackground`)

1. `estimateBackgroundColor` samples border pixels when `backgroundColor` is `auto`.
2. Flood inward from image borders through pixels within `tolerance` of that background color (border-connected), optionally feathering the alpha edge (`feather`).
3. `image_change_background` runs the same cutout then composites the chosen solid/gradient fill.
4. `image_make_transparent` converts a chosen/estimated color to alpha globally with tolerance/softness.

## 4. Strengths and documented limits

- **U²-Netp neural:** works well on clear single subjects, products and portraits; lightweight 320×320 matte means hair/fur, transparent/reflective objects, low-contrast edges, multiple overlapping subjects and cluttered backgrounds may need manual work. It is not a dedicated matting model.
- **Classical:** best on solid/near-solid studio backgrounds; can remove similarly colored foreground areas or miss gradient/textured backgrounds.
- **Background change:** supports solid colors and two-color gradients only; no photo background field in this tool.
- **Outputs:** transparent PNG/WebP, JPEG flattening warns; metadata not copied.

## 5. Tests

Engine tests run real U²-Netp inference in Node plus missing-asset errors; tool tests verify auto/AI/classical methods, explicit fallback warning/`AI_MODEL_UNAVAILABLE`, and all 80 examples. Chrome E2E asserts `neural-u2netp`/U²-Netp output and that switching to `classical` produces `classical-border-color-flood` output. Docs/UI/marketing copy lists model, license and limits.
