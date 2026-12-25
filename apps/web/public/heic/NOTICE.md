# HEIC/HEIF Decoder Assets — Notices

This directory contains the WebAssembly decoder used by Utilora HEIC image tools (HEIC to JPG / HEIC to PNG).

- `heic-decoder.wasm` is copied from **@keeratita/heic-converter 0.8.0** (MIT-licensed wrapper). See `LICENSE-heic-converter-MIT.txt`.
- The WebAssembly binary bundles **libheif 1.23.7** (https://github.com/strukturag/libheif) and **libde265 1.1.3** (https://github.com/strukturag/libde265), both licensed under **GNU LGPL v3.0** (see `LICENSE-LGPL-3.0.txt`). Corresponding source is available from those upstream repositories and the pinned wrapper build at https://github.com/keeratita/heic-converter.
- HEVC decoding may be subject to HEVC patent pool licensing in some commercial distributions; this notice is not legal advice and does not grant patent rights. Review with counsel before commercial distribution.
- The decoder runs locally in the browser or Node/local CLI/MCP. No image bytes are uploaded by Utilora; no HEVC/HDR encoder is included.
