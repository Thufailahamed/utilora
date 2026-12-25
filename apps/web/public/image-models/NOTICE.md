# Local Neural Image Model Assets — Notices

Utilora loads these files lazily from same-origin `/image-models/` only when a neural image tool runs. No image bytes leave the device.

| File                                                                | Model / project                                              | License    | Source                                                                                          |
| ------------------------------------------------------------------- | ------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------------------------- |
| `u2netp.onnx`                                                       | U²-Netp salient object detection (Xuebin Qin et al.)         | Apache-2.0 | https://huggingface.co/Heliosoph/u2net-onnx (official rembg ONNX checkpoint)                    |
| `migan_pipeline_v2.onnx`                                            | MI-GAN image inpainting pipeline v2 (Picsart AI Research)    | MIT        | https://huggingface.co/andraniksargsyan/migan                                                   |
| `swin2sr_lightweight_x2.onnx` (quantized)                           | Swin2SR lightweight x2 (Conde et al., ONNX quantized export) | Apache-2.0 | https://huggingface.co/Xenova/swin2SR-lightweight-x2-64 (base caidas/swin2SR-lightweight-x2-64) |
| `ort/ort-wasm-simd-threaded.mjs`, `ort/ort-wasm-simd-threaded.wasm` | ONNX Runtime Web 1.31.1                                      | MIT        | https://github.com/microsoft/onnxruntime                                                        |

Full license texts are in `licenses/`. These notices are not legal advice; review licenses and model limitations before commercial redistribution.
