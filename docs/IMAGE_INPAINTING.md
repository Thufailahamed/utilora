# Object Removal and Inpainting (MI-GAN + Classical Diffusion)

**Tool:** `image_remove_object` (`/image/remove-object`) \
**Engine:** `inpaintRegionsNeural` (`packages/image-engine/ai.ts`, MI-GAN) and classical `inpaintRegions` (`processing.ts`).

## 1. Methods

`method: "auto" | "ai" | "classical"` (default `auto`).

- **Auto/AI — local MI-GAN:** `migan_pipeline_v2.onnx` (28.1 MB, MIT, Picsart AI Research) via lazy `onnxruntime-web` from `/image-models/`, stored as `.part1`/`.part2` binary parts under the 25 MiB Workers asset cap and joined in memory before session creation. Dynamic input resolution padded to a multiple of 8; image input uint8 RGB planar `[1,3,H,W]`; mask uint8 `[1,1,H,W]` where **255 = known** and **0 = inpaint**; output uint8 RGB `[1,3,H,W]`. Working longest side is capped at 1024 px (larger images are downscaled with Lanczos3 for inference, then inpainted regions are scaled back; warned).
- **Preservation:** pixels outside all selected regions are copied byte-identically from the original image; alpha channel stays original. Regions are validated finite, positive and inside image bounds (`INVALID_REGIONS`).
- **Classical mode:** bounded diffusion/Laplace relaxation inpainting (`iterations` 10–120) in pure TypeScript (`method: "diffusion-relaxation-inpaint"`).
- **Auto fallback:** if the MI-GAN model/runtime/assets fail in `auto`, falls back to classical diffusion with explicit warning (`fallback: true`, `aiUsed: false`). `ai` returns `AI_MODEL_UNAVAILABLE` rather than silently substituting.
- Output format PNG/JPEG/WebP; timeout 180 s; progress/abort checked.

## 2. Best cases and failure modes

| Scenario                                                         | MI-GAN neural                                                                     | Classical diffusion         |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------- |
| Small object on simple/repetitive background (wall, sky, studio) | Usually plausible local fill                                                      | Smooth blur/smear blend     |
| Medium object on textured/semi-complex background                | Can synthesize plausible texture; may repeat/invent patterns                      | Visible smudge/banding      |
| Large object, face, architecture, text                           | Artifacts, structure errors likely; not a generative text-to-image model          | Obvious smearing            |
| Image >1024 px longest side                                      | Working copy downscaled then regions scaled back; fine detail may soften (warned) | Runs at original resolution |

MI-GAN is a genuine neural inpainting model, not a diffusion/SD model and not a "remove anything perfectly" claim. Review results before sharing; the UI, warnings and docs state limits.

## 3. Verification

`tests/phase4-image-engine.test.ts`: MI-GAN changes pixels inside selected region, preserves outside pixels exactly, rejects out-of-bounds regions. `tests/phase4-image-tools.test.ts`: auto/AI produce `neural-migan` + MI-GAN model text, classical stays diffusion, missing-assets auto fallback warns, `ai` fails `AI_MODEL_UNAVAILABLE`. Chrome E2E draws a region on `/image/remove-object` via pointer and asserts `neural-migan`/MI-GAN output. Classic details also in [IMAGE_OBJECT_REMOVAL.md](IMAGE_OBJECT_REMOVAL.md).
