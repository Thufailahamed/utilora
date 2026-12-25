# Object Removal

**Tool:** `image_remove_object` (`/image/remove-object`). Default Auto runs local **MI-GAN** inpainting; `classical` runs diffusion/Laplace. Full algorithm details, mask conventions, working-size caps and limits are in [IMAGE_INPAINTING.md](IMAGE_INPAINTING.md).

## Workflow

1. Load a photo into `/image/remove-object` (example or local file; 16 MB limit).
2. Select **Auto**, **AI (local MI-GAN)** or **Classical**. Draw one or more rectangles over the object(s) in the shared Image Workspace; rectangles are stored as natural-pixel `{x, y, width, height}` regions JSON (editable in the textarea for keyboard users).
3. Run **Remove selected objects**. Auto runs MI-GAN locally from same-origin lazy assets (`migan_pipeline_v2.onnx` 28 MB, ORT WASM); if unavailable in Auto, it falls back to classical diffusion with an explicit warning. AI mode fails with `AI_MODEL_UNAVAILABLE` instead of falling back.
4. Pixels outside regions remain byte-identical; pixels inside are filled by the model. Result (`object-removed.png` default) shows method/model/warnings in the panel.

## Realistic expectations

- MI-GAN works best on small-to-medium objects on simple or repetitive backgrounds. Complex scenes, faces, text or large holes can show artifacts; it is not a generative text-to-image system.
- Classic mode provides a deterministic fallback for small blemishes/simple backgrounds. There is no automatic object detection: you draw regions manually.
- Output caps 16 MP/12,000 px; neural working side ≤1024 px; timeout 180 s; local-only (not in remote API/MCP).

## Evidence

Engine/tool tests cover real MI-GAN inference, exact outside-region preservation, bounds errors, method/fallback labels and `AI_MODEL_UNAVAILABLE`; Chrome E2E draws a region by pointer and asserts `neural-migan`/MI-GAN output.
