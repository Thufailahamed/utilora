# GIF Support and Animated GIF Compression

**Engine modules:** `packages/image-engine/gif.ts` (decode/encode/compress) and `runtime.ts` (single-frame encode via Canvas). \
**Tool:** `compress_gif` (`/image/compress-gif`) is the only published tool that preserves animation across all frames; other static tools use the first frame.

## 1. Decoding

- Signature sniffing identifies `GIF87a`/`GIF89a`.
- `decodeGifFrames` uses `gifuct-js` (MIT, dynamic import) to parse logical screen descriptors, global/local color tables, Graphics Control Extensions and LZW image data.
- Frames are composited onto the logical canvas honoring disposal methods (keep/background/previous/restore), producing full-canvas RGBA frames plus per-frame delay and disposal metadata.
- Bounds: max frames capped (default 120, hard schema limits) and max pixels 16,000,000; total decoded pixel budget prevents animation bombs.

## 2. Encoding and compression

- `gifenc` (MIT, dynamic import) quantizes each frame to a palette of 2–256 colors and applies palette indices; the encoder writes real GIF89a bytes with delays and transparency index support.
- `compressGif` options: `colors` (2–256), `scale` (tool scale percent 10–200; engine clamps 0.05×–4×), `dropEvery` (keep every Nth frame, 1–10), optional fixed `delayMs` (0 = keep source delays). All selected frames are decoded and re-encoded; drops/scaling/quantization are lossy and reported.
- If re-encoding is not smaller and same-format keep-original is enabled, the original bytes are kept with a warning (honest compression).
- Static encoding writes a single-frame GIF; animation is only produced via `encodeGifAnimation`/`compressGif`.

## 3. Where GIF appears

| Tool                                   | Behavior                                                                                                             |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `image_converter` / `image_compressor` | First frame decoded to static output unless target format GIF (single frame)                                         |
| `compress_gif`                         | Full animation decode → optional scale/drop/delay/color quantization → re-encode GIF                                 |
| `image_inspector`                      | Reports frame count/animation flag from GIF control blocks                                                           |
| `gif_to_*` tools                       | Not published as separate routes; use Universal Converter (`image_converter`) with first-frame limitation documented |
| `removeImageMetadata`                  | GIF path decodes every frame and re-encodes (both frames kept), dropping comment/application extensions              |

## 4. Limitations

- GIF is limited to 256 colors/frame and 1-bit transparency; gradients/banding are expected. Truecolor sources converted to GIF may look worse than WebP/AVIF.
- No animated WebP/AVIF/APNG editing; those are treated as static/first-frame where supported.
- Delay granularity follows GIF centiseconds; fixed-delay option can equalize inconsistent source timing.
- Huge/long GIFs hit frame/pixel caps and return explicit errors.

## 5. Verification

`tests/phase4-image-engine.test.ts` decodes a multi-frame fixture, verifies composited frame differences, re-encodes/compresses with reduced dimensions/colors and decodes the output; `tests/phase4-image-tools.test.ts` covers `compress_gif` output; browser E2E covers the GIF fixture through inspector/converter flows and unit codec tests cover animation preservation.
