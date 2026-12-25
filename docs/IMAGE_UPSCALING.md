# Image Upscaling (Local Swin2SR 2× + Classical Lanczos3)

**Tool:** `image_upscale` (`/image/upscale`) \
**Engine:** `upscaleNeural2x` in `packages/image-engine/ai.ts`; classical `resizeHighQuality`/`sharpenImage`.

## 1. Methods

`method: "auto" | "ai" | "classical"` (default `auto`); `scale` stays `2 | 3 | 4`.

- **Neural model:** Swin2SR lightweight x2 quantized (`swin2sr_lightweight_x2.onnx`, 7.08 MB, Apache-2.0 derived from `caidas/swin2SR-lightweight-x2-64`), via lazy `onnxruntime-web` from `/image-models/`.
- **Tiling:** 64×64 input tiles → 128×128 output, 8 px overlap, uniform blending; edge tiles padded with edge pixels. Max 100 tiles per run (about ≤576 px source side with overlap). Exceeding tile/output caps returns a clear error suggesting Classical or cropping.
- **2×:** auto/ai run neural 2× (`method: "neural-swin2sr"`, `aiUsed: true`); optional post-upscale unsharp still applies when `sharpen > 0`.
- **3×/4×:** auto/ai run neural 2× first, then Lanczos3 resampling for the remaining factor (`method: "neural-swin2sr+lanczos3-remainder"`) with an explicit two-stage warning about compounding artifacts. `classical` uses Lanczos3 only for any scale.
- **Classical:** Lanczos3 high-quality interpolation + optional unsharp mask (`method: "lanczos3 + unsharp mask"`, `aiUsed: false`, `model: "None (classical Lanczos3 interpolation)"`).
- **Auto fallback:** if the neural model/runtime/assets fail in `auto`, falls back to Lanczos3 with explicit warning (`fallback: true`). `ai` returns `AI_MODEL_UNAVAILABLE` rather than silently falling back.
- **Caps:** output limited to 16,000,000 pixels and 12,000 px per side; neural tile cap 100; timeout 180 s; progress/abort checked between tiles.

## 2. Honest expectations

- Swin2SR is a lightweight quantized 2× super-resolution model; it can make edges/texture look crisper but **cannot know true hidden detail** and may hallucinate plausible texture. Review faces, text and forensic-sensitive content.
- It is not a generative face restoration, denoise-plus-face-enhance pipeline, or arbitrary ×4 neural model. 3×/4× AI results are hybrid two-stage upscales.
- Alpha is preserved by upscaling the alpha channel with Lanczos3 when source has transparency; RGB goes through the neural tiles.
- Classical Lanczos3 remains available for any supported image within caps and larger tile counts.

## 3. Verification

`tests/phase4-image-engine.test.ts` runs Swin2SR on a 64×48 input → 128×96 real output (method/model/tiles/warnings); `tests/phase4-image-tools.test.ts` covers AI 2×, 3× two-stage hybrid, classical Lanczos3 and fallback behavior; Chrome E2E runs `/image/upscale` on the example fixture and asserts `neural-swin2sr`, Swin2SR model text and exact 4×4 output.
