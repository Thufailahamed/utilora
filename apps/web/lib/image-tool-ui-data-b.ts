import type { ImageUiEntry } from "./image-tool-ui-shared";

export const imageUiEntriesB: Record<string, ImageUiEntry> = {
  image_brightness: {
    inputTitle: "Brightness adjustment",
    inputDescription:
      "Choose an image and move the brightness slider from -100 to +100 with live preview.",
    resultTitle: "Brightness-adjusted image",
    runLabel: "Apply brightness",
    howTo: [
      "Select an image; the preview updates live as you change brightness.",
      "Adjust brightness between -100 (darker) and +100 (brighter).",
      "Select Apply brightness to export at full resolution and compare the before/after.",
    ],
    limitations: [
      "Brightness pushes channels toward black/white; extreme values clip highlights and shadows.",
      "For photographic exposure changes prefer the Exposure Adjuster (stops) or Auto Enhance.",
    ],
    privacy: "Adjustments run locally and the preview never uploads the image.",
    faqs: [
      {
        q: "Is brightness the same as exposure?",
        a: "Brightness is a simple channel scale/offset; exposure uses stops (multiplicative gain). Exposure usually looks more natural for photos.",
      },
      {
        q: "Does it preserve transparency?",
        a: "Yes. Alpha is untouched while RGB channels are adjusted.",
      },
    ],
  },
  image_contrast: {
    inputTitle: "Contrast adjustment",
    inputDescription:
      "Control contrast from -100 (flat) to +100 (punchy) with live preview.",
    resultTitle: "Contrast-adjusted image",
    runLabel: "Apply contrast",
    howTo: [
      "Select an image and watch the preview update as you move the contrast control.",
      "Use negative values to soften harsh shadows or positive values to add punch.",
      "Select Apply contrast, review the result and download.",
    ],
    limitations: [
      "High contrast can clip highlights and crush shadow detail.",
      "The contrast formula pivots around mid-grey (128).",
    ],
    privacy: "Contrast changes run entirely in your browser.",
    faqs: [
      {
        q: "When should I use negative contrast?",
        a: "To reveal shadow/highlight detail in flat scans or recover a harshly lit photo before applying other adjustments.",
      },
      {
        q: "Can I combine with brightness?",
        a: "Run brightness first or use Auto Enhance, which balances levels from the image histogram.",
      },
    ],
  },
  image_saturation: {
    inputTitle: "Saturation adjustment",
    inputDescription:
      "Adjust color intensity from -100 (grayscale) to +100 (vivid) with live preview.",
    resultTitle: "Saturation-adjusted image",
    runLabel: "Apply saturation",
    howTo: [
      "Select an image and move the saturation control.",
      "Use negative values for muted tones or positive values to boost color.",
      "Select Apply saturation and download the result.",
    ],
    limitations: [
      "Heavy positive saturation can cause color banding and unnatural skin tones.",
      "-100 produces luminance-based grayscale; use the Grayscale tool for partial blends.",
    ],
    privacy: "Saturation processing is local; no upload.",
    faqs: [
      {
        q: "What is the difference between saturation and vibrance?",
        a: "Saturation scales all colors equally; Auto Enhance adds a mild vibrance-like boost during histogram enhancement.",
      },
      {
        q: "Does it preserve alpha?",
        a: "Yes, transparency is untouched.",
      },
    ],
  },
  image_exposure: {
    inputTitle: "Exposure adjustment",
    inputDescription:
      "Compensate exposure in EV stops from -3 to +3 with live preview.",
    resultTitle: "Exposure-adjusted image",
    runLabel: "Apply exposure",
    howTo: [
      "Select an image.",
      "Choose exposure compensation in stops (for example +0.5 EV brightens, -1 EV darkens by one stop).",
      "Select Apply exposure and compare the result before downloading.",
    ],
    limitations: [
      "Exposure multiplication clips channels at white/black; very dark images will show noise when brightened.",
      "It is a global adjustment, not a selective mask or HDR merge.",
    ],
    privacy: "Exposure processing runs locally in your browser.",
    faqs: [
      {
        q: "How much is +1 EV?",
        a: "One stop doubles linear light (×2). -1 EV halves it, so +/-3 EV covers 8× range.",
      },
      {
        q: "Can exposure recover RAW highlights?",
        a: "No. This tool processes standard PNG/JPEG/WebP pixels that are already clipped; RAW data is not parsed.",
      },
    ],
  },
  image_temperature: {
    inputTitle: "Color temperature and tint",
    inputDescription:
      "Warm or cool the image and fine-tune green–magenta tint with live preview.",
    resultTitle: "Color-balanced image",
    runLabel: "Apply color temperature",
    howTo: [
      "Select an image.",
      "Move temperature from cool (-100) to warm (+100) and optionally tint from green to magenta.",
      "Select Apply color temperature, review skin tones and whites, then download.",
    ],
    limitations: [
      "This is a global RGB shift, not a full white-balance model with RAW illuminant data.",
      "Extreme shifts can clip individual channels.",
    ],
    privacy: "Temperature/tint adjustments happen locally.",
    faqs: [
      {
        q: "How do I remove a yellow indoor cast?",
        a: "Move temperature toward the cool (negative) side until whites look neutral, then fine-tune tint if there is a green cast.",
      },
      {
        q: "Should I use Auto Enhance first?",
        a: "Auto Enhance performs a mild gray-world balance; temperature gives you direct creative control.",
      },
    ],
  },
  image_sharpen: {
    inputTitle: "Sharpen image",
    inputDescription:
      "Choose an image and tune unsharp-mask amount and radius.",
    resultTitle: "Sharpened image",
    runLabel: "Sharpen image",
    howTo: [
      "Select an image.",
      "Set amount (0–300) and radius (1–8 px); edges gain local contrast as amount rises.",
      "Select Sharpen image, inspect edges at 100% zoom and download.",
    ],
    limitations: [
      "Sharpening cannot recover detail that was never captured and exaggerates noise and JPEG artifacts.",
      "High amounts/radii create visible halos around high-contrast edges.",
    ],
    privacy: "Unsharp masking runs locally via pixel convolution.",
    faqs: [
      {
        q: "What amount should I use?",
        a: "Start around 80–120 with radius 1 for photos; use less for already sharp images or noisy photos.",
      },
      {
        q: "Does it work on transparent images?",
        a: "Yes, alpha edges are handled with premultiplied blur to avoid dark halos.",
      },
    ],
  },
  image_blur: {
    inputTitle: "Blur image",
    inputDescription:
      "Choose an image and a blur radius between 1 and 80 pixels.",
    resultTitle: "Blurred image",
    runLabel: "Blur image",
    howTo: [
      "Select an image.",
      "Choose a blur radius (three-pass box blur approximates Gaussian blur).",
      "Select Blur image and download the result.",
    ],
    limitations: [
      "Blur is applied to the whole image and is irreversible in the exported pixels.",
      "Blurring is not guaranteed anonymity for text or distinctive faces; use strong values or pixelation/redaction.",
    ],
    privacy: "Blur runs locally; the image is never uploaded.",
    faqs: [
      {
        q: "Why is blur not enough to hide a face?",
        a: "Mild blur can sometimes be reversed or still allow recognition. Use Face Blur with strong blur/pixelation and review the result before sharing.",
      },
      {
        q: "Can I blur only part of the image?",
        a: "Use Face Blur and Privacy Pixelation with selected regions for local blur; this tool blurs the whole image.",
      },
    ],
  },
  image_noise_reduction: {
    inputTitle: "Noise reduction",
    inputDescription:
      "Choose an image and set median-filter strength from 0 to 100.",
    resultTitle: "Noise-reduced image",
    runLabel: "Reduce noise",
    howTo: [
      "Select a noisy photo or scan.",
      "Set strength (0–100); 3×3 or 5×5 median filtering blends with the original.",
      "Select Reduce noise and compare fine textures before downloading.",
    ],
    limitations: [
      "Median filtering targets speckle/salt-and-pepper noise; high strength softens fine texture.",
      "For >4 MP images a 3×3 window is used to keep processing practical.",
    ],
    privacy: "Noise reduction runs locally with no upload.",
    faqs: [
      {
        q: "Will it remove JPEG blockiness?",
        a: "Only partially. It is a spatial median filter, not a learned denoiser.",
      },
      {
        q: "Which strength should I choose?",
        a: "Start at 30–50 for lightly noisy images; increase for heavy speckle but inspect detail at 100%.",
      },
    ],
  },
  image_grayscale: {
    inputTitle: "Grayscale conversion",
    inputDescription:
      "Convert an image to grayscale with adjustable intensity and live preview.",
    resultTitle: "Grayscale image",
    runLabel: "Convert to grayscale",
    howTo: [
      "Select an image.",
      "Set intensity (100 = full grayscale, lower values blend with color).",
      "Select Convert to grayscale and download.",
    ],
    limitations: [
      "Grayscale uses luminance weights (Rec.709), which can make some colors similarly gray.",
      "Use the Sepia tool for a warm monochrome look.",
    ],
    privacy: "Grayscale conversion is local.",
    faqs: [
      {
        q: "Does grayscale remove transparency?",
        a: "No, alpha is preserved.",
      },
      {
        q: "Can I convert only part of the image?",
        a: "Not in this tool; it applies to the whole image. Use a partial intensity for a muted color look.",
      },
    ],
  },
  image_sepia: {
    inputTitle: "Sepia tone",
    inputDescription:
      "Apply a warm sepia tone with adjustable intensity from 0% to 100%.",
    resultTitle: "Sepia image",
    runLabel: "Apply sepia",
    howTo: [
      "Select an image.",
      "Adjust sepia intensity between 0 and 100.",
      "Select Apply sepia and download the vintage-toned image.",
    ],
    limitations: [
      "The sepia matrix is a classic fixed tone, not a film-stock emulation with grain.",
      "It affects the whole image and preserves alpha.",
    ],
    privacy: "Sepia processing runs locally.",
    faqs: [
      {
        q: "Does it include film grain or scratches?",
        a: "No. It applies a color-matrix sepia tone only.",
      },
      {
        q: "Can I combine sepia with other effects?",
        a: "Use partial sepia intensity or apply additional brightness/contrast adjustments in a second pass.",
      },
    ],
  },
  image_invert: {
    inputTitle: "Invert colors",
    inputDescription: "Invert RGB channels to create a photographic negative.",
    resultTitle: "Inverted image",
    runLabel: "Invert colors",
    howTo: [
      "Select an image.",
      "Select Invert colors to map each RGB value to 255 − value.",
      "Download the inverted result; alpha transparency is unchanged.",
    ],
    limitations: [
      "Color negatives of scanned film need orange-mask correction, which is not part of basic inversion.",
      "Alpha is intentionally not inverted.",
    ],
    privacy: "Inversion runs locally on pixels.",
    faqs: [
      {
        q: "Does it invert transparency?",
        a: "No. Only RGB channels are inverted; alpha stays the same so transparent images remain usable.",
      },
      {
        q: "Can I invert back?",
        a: "Yes. Running the tool again on the result returns the original colors.",
      },
    ],
  },
  image_auto_enhance: {
    inputTitle: "Auto enhance",
    inputDescription:
      "Choose an image and set enhancement strength from 0 to 100.",
    resultTitle: "Enhanced image",
    runLabel: "Auto enhance",
    howTo: [
      "Select an image; the engine analyses its histogram and color balance.",
      "Choose strength (default 65) to control how much level stretching, gray-world balance and vibrance apply.",
      "Select Auto enhance, review the analysis readout and download.",
    ],
    limitations: [
      "Uses deterministic histogram/color analysis, not a generative or ML model; it cannot fix blur or severe color casts.",
      "Over-enhancement can amplify noise in dark images; lower strength if it looks harsh.",
    ],
    privacy: "Histogram analysis and enhancement run locally; no image upload.",
    faqs: [
      {
        q: "How does Auto Enhance work?",
        a: "It finds luminance percentiles (0.5% and 99.5%), stretches levels to use the full tonal range, balances channel means with gray-world gain and adds mild vibrance.",
      },
      {
        q: "Is this AI?",
        a: "No. It is a deterministic image-analysis algorithm. No AI model is downloaded or claimed.",
      },
    ],
  },
  image_remove_background: {
    inputTitle: "Remove image background",
    inputDescription:
      "Choose an image and processing method: local U²-Netp neural segmentation (default), classical color flood, or auto fallback.",
    resultTitle: "Transparent PNG",
    runLabel: "Remove background",
    howTo: [
      "Select an image. Auto mode runs the local U²-Netp neural segmentation model; no upload occurs.",
      "Choose AI, classical color-flood (with tolerance/feather/background controls) or auto.",
      "Select Remove background, inspect the transparent checkerboard preview and download PNG.",
    ],
    limitations: [
      "Neural mode uses the lightweight local U²-Netp salient-object model (u2netp.onnx, Apache-2.0, ~4.6 MB GPU-free ONNX/WASM). It is a real neural matte but not a perfect matting model: hair, low-contrast edges, cluttered backgrounds and tiny subjects may need review.",
      "Classical mode uses border-connected color flood and is best for solid or near-solid backgrounds. Auto falls back to classical with an explicit warning if the neural model/runtime cannot load; AI mode fails honestly instead of silently substituting.",
    ],
    privacy:
      "Segmentation runs locally in your browser with same-origin ONNX Runtime/model assets; images are never uploaded to a segmentation service.",
    optionLabels: {
      method: {
        auto: "Auto (neural U²-Netp, classical fallback)",
        ai: "AI — local U²-Netp neural model (strict)",
        classical: "Classical color flood (no neural model)",
      },
    },
    faqs: [
      {
        q: "How does neural background removal work here?",
        a: "The local ONNX Runtime Web loads U²-Netp (~4.6 MB, Apache-2.0) lazily from this site on first use, predicts a saliency matte in your browser and applies it as alpha. No image bytes leave your device.",
      },
      {
        q: "What happens if the neural model cannot load?",
        a: "In Auto mode the tool falls back to classical color-flood segmentation and adds a clear warning (fallback=true). AI mode fails explicitly with AI_MODEL_UNAVAILABLE instead of pretending classical output is neural.",
      },
      {
        q: "Can I change the background to white or a gradient?",
        a: "Yes. Change Image Background uses the same neural cutout (or classical fallback) and composites your chosen solid or gradient background.",
      },
    ],
  },
  image_change_background: {
    inputTitle: "Change image background",
    inputDescription:
      "Choose an image, solid or gradient colors and processing method (neural cutout default with classical fallback).",
    resultTitle: "Image with new background",
    runLabel: "Change background",
    howTo: [
      "Select an image.",
      "Choose solid or gradient, pick the colors/direction and keep Auto (neural) or select Classical.",
      "Select Change background, inspect edges and download the composited result.",
    ],
    limitations: [
      "Neural mode composites the local U²-Netp cutout (~4.6 MB, Apache-2.0). Review hair and edge fringes; it is a lightweight salient-object model, not a film-grade matte.",
      "Classical mode uses border-connected color flood (tolerance/feather) and can retain old color fringes on complex backgrounds. Gradient backgrounds support two colors and vertical/horizontal/diagonal directions.",
    ],
    privacy:
      "Neural segmentation, compositing and encoding run locally; no upload occurs.",
    optionLabels: {
      method: {
        auto: "Auto (neural U²-Netp, classical fallback)",
        ai: "AI — local U²-Netp neural model (strict)",
        classical: "Classical color flood (no neural model)",
      },
    },
    faqs: [
      {
        q: "Can I use a photo as the new background?",
        a: "This tool offers solid colors and gradients. For image backgrounds, remove the background here and composite in a creative editor.",
      },
      {
        q: "What tolerance should I use in classical mode?",
        a: "Start at 36 and increase until the old background disappears; too high may eat into the subject. Tolerance is ignored by the neural model.",
      },
    ],
  },
  image_make_transparent: {
    inputTitle: "Make image transparent",
    inputDescription:
      "Choose an image and remove a color globally with tolerance and softness.",
    resultTitle: "Transparent PNG",
    runLabel: "Make transparent",
    howTo: [
      "Select an image.",
      "Leave color as auto to sample the border background, or enter a specific hex color.",
      "Adjust tolerance/softness and select Make transparent; download the PNG.",
    ],
    limitations: [
      "Removes matching colors across the entire image, including inside the subject — it is chroma-key style transparency, not subject segmentation.",
      "Always inspect the preview for unintended holes.",
    ],
    privacy: "Color-to-alpha processing is local.",
    faqs: [
      {
        q: "What is the difference from Remove Background?",
        a: "Remove Background flood-fills only border-connected regions; Make Transparent removes the chosen color everywhere. Choose based on whether the same color appears inside the subject.",
      },
      {
        q: "How does softness work?",
        a: "Pixels just outside the tolerance range fade to transparent gradually, producing smoother edges instead of a hard cut.",
      },
    ],
  },
  image_upscale: {
    inputTitle: "Upscale image",
    inputDescription:
      "Choose an image, upscale factor, processing method and optional post-upscale sharpening.",
    resultTitle: "Upscaled image",
    runLabel: "Upscale image",
    howTo: [
      "Select an image.",
      "Keep Auto (local Swin2SR 2× neural model) or choose Classical Lanczos3.",
      "Choose 2×, 3× or 4× scaling and optional sharpening, then select Upscale image.",
    ],
    limitations: [
      "Neural mode uses the lightweight Swin2SR 2× model (~7.1 MB, Apache-2.0) in overlapping 64×64 tiles via local ONNX Runtime Web. It can sharpen texture but does not know true hidden detail; review faces/text. Neural inference supports up to 100 tiles (roughly ≤576 px source); larger images need Classical or cropping.",
      "For 3×/4×, neural 2× is followed by Lanczos3 resampling for the remaining factor with an explicit two-stage warning. Classical mode uses Lanczos3 + optional unsharp mask only. Output is capped at 12,000 px per side and 16 MP.",
    ],
    privacy:
      "Neural model/runtime assets and image processing stay local in the browser; no upload and no cloud AI service.",
    optionLabels: {
      method: {
        auto: "Auto (neural Swin2SR 2×, classical fallback)",
        ai: "AI — local Swin2SR 2× neural model (strict)",
        classical: "Classical Lanczos3 + unsharp",
      },
    },
    faqs: [
      {
        q: "Is this real AI upscaling?",
        a: "Auto/AI modes run a real local neural super-resolution model (Swin2SR lightweight x2, Apache-2.0) in your browser. It is a 2× tiled model, not a generative face-restoration system; classical Lanczos3 remains available and fallback is reported explicitly.",
      },
      {
        q: "What happens at 3× or 4×?",
        a: "Auto/AI run neural 2× first and a Lanczos3 remainder for the remaining factor, with a two-stage warning. Classical mode uses Lanczos3 only.",
      },
    ],
  },
  image_remove_object: {
    inputTitle: "Remove object from image",
    inputDescription:
      "Choose an image, draw regions over unwanted objects and choose Auto neural inpainting (MI-GAN) or Classical diffusion inpainting.",
    resultTitle: "Object-removed image",
    runLabel: "Remove selected objects",
    howTo: [
      "Select an image and drag rectangles over the objects or blemishes to remove.",
      "Keep Auto (local MI-GAN neural inpainting) or choose Classical diffusion for direct pixel relaxation.",
      "Select Remove selected objects, inspect the filled area carefully and download.",
    ],
    limitations: [
      "Neural mode uses the lightweight local MI-GAN model (~28 MB, MIT) via ONNX Runtime Web. It produces real neural fills and works best on small/simple regions; complex structures, faces and large objects may still look smeared — it is not a generative text-to-image model.",
      "Pixels outside your regions are preserved exactly. Images longer than 1024 px are downscaled for neural inference and the inpainted regions are scaled back (warned). Classical diffusion inpainting is available and used as explicit Auto fallback if neural assets fail.",
    ],
    privacy:
      "Inpainting runs locally; the ONNX model/runtime load from same-origin assets and images are never uploaded or sent to an external generative service.",
    optionLabels: {
      method: {
        auto: "Auto (neural MI-GAN, classical fallback)",
        ai: "AI — local MI-GAN neural inpainting (strict)",
        classical: "Classical diffusion/Laplace inpainting",
      },
    },
    faqs: [
      {
        q: "Can it remove large people or complex objects?",
        a: "It can attempt any selected region with the local MI-GAN model, but large/complex objects on detailed backgrounds often show artifacts. Small objects on simple or repetitive backgrounds work best.",
      },
      {
        q: "How do I draw a mask?",
        a: "Use the visual editor on the image preview (drag to add a rectangle, click a region to remove it) or edit the regions JSON field.",
      },
      {
        q: "What does Auto do if the neural model cannot load?",
        a: "It falls back to classical diffusion inpainting and adds an explicit warning (fallback=true). AI mode fails with AI_MODEL_UNAVAILABLE rather than silently switching.",
      },
    ],
  },
  image_pixelate: {
    inputTitle: "Pixelate image",
    inputDescription:
      "Choose an image, block size and optional regions; empty regions pixelates the whole image.",
    resultTitle: "Pixelated image",
    runLabel: "Pixelate image",
    howTo: [
      "Select an image.",
      "Set block size (2–200 px). Leave regions empty for the whole image or draw privacy regions.",
      "Select Pixelate image and review the exported pixels before sharing.",
    ],
    limitations: [
      "Pixelation averages blocks; very small block sizes may still reveal recognizable details.",
      "It modifies image pixels only inside selected regions; no overlay is added.",
    ],
    privacy: "Pixelation runs locally with Canvas-free pixel math.",
    faqs: [
      {
        q: "Is pixelation reversible?",
        a: "Large blocks lose a lot of information but pixelation is not mathematically guaranteed anonymity, especially with low block sizes or known source images.",
      },
      {
        q: "Can I pixelate only a logo or face?",
        a: "Yes. Use the visual region editor to drag rectangles over the areas to hide.",
      },
    ],
  },
  image_blur_face: {
    inputTitle: "Blur faces and private areas",
    inputDescription:
      "Choose an image, draw privacy regions, pick blur or pixelation and optionally try browser face detection.",
    resultTitle: "Privacy-protected image",
    runLabel: "Apply privacy blur",
    howTo: [
      "Select a photo and drag rectangles over every face, license plate or document area.",
      "Choose blur or pixelate and set strength. Optionally enable auto-detection if your browser supports FaceDetector, then review.",
      "Select Apply privacy blur; inspect the exported image before sharing.",
    ],
    limitations: [
      "Automatic face detection is only used if the browser exposes the Shape Detection FaceDetector; it is not available in most browsers and can miss faces. Manual regions are always honored.",
      "Moderate blur can remain reversible; strong blur/pixelation is safer, and no tool can guarantee complete anonymity. No face recognition or identification is implemented.",
    ],
    privacy:
      "Privacy processing is applied to exported pixels locally. No biometric template is created, stored or uploaded.",
    faqs: [
      {
        q: "Does auto-detect find every face?",
        a: "No. Even where FaceDetector exists, angles, occlusions, small faces or cartoons can be missed. Always inspect the result and add manual regions for every sensitive area.",
      },
      {
        q: "Is the blur just a removable overlay?",
        a: "No. The exported image pixels themselves are blurred/pixelated; there is no hidden original underneath.",
      },
    ],
  },
  image_ocr: {
    inputTitle: "Image text extractor (OCR)",
    inputDescription:
      "Choose an image containing text, pick an installed language, preprocessing mode and optional orientation detection.",
    resultTitle: "Extracted text",
    runLabel: "Extract text",
    howTo: [
      "Select a clear image containing printed text.",
      "Pick the text language, preprocessing mode and keep orientation detection enabled for sideways or upside-down photos.",
      "Select Extract text; review the extracted text, language/OSD details, confidence, copy it or download TXT.",
    ],
    limitations: [
      "Twelve tessdata_fast models are installed (English, Spanish, French, German, Italian, Portuguese, Russian, Arabic, Hindi, Simplified Chinese, Japanese, Korean). Accuracy varies with resolution, contrast, fonts and script.",
      "OSD (orientation/script detection) is best-effort on clear text and can misidentify script or fail on sparse pages; OCR then continues with an explicit warning. Always proofread output. No handwriting-specific model is bundled.",
    ],
    privacy:
      "Tesseract WASM, worker, selected language/OSD models load lazily from same-origin /ocr assets; images never leave your device.",
    optionLabels: {
      language: {
        eng: "English (English) · eng",
        spa: "Spanish (Español) · spa",
        fra: "French (Français) · fra",
        deu: "German (Deutsch) · deu",
        ita: "Italian (Italiano) · ita",
        por: "Portuguese (Português) · por",
        rus: "Russian (Русский) · rus",
        ara: "Arabic (العربية) · ara",
        hin: "Hindi (हिन्दी) · hin",
        chi_sim: "Chinese Simplified (简体中文) · chi_sim",
        jpn: "Japanese (日本語) · jpn",
        kor: "Korean (한국어) · kor",
      },
      preprocess: {
        grayscale: "Grayscale (recommended)",
        "high-contrast": "High contrast (scans)",
        none: "None (color/original)",
      },
    },
    hints: {
      detectOrientation:
        "Runs local OSD and rotates the image upright before recognition when needed. Turn off to skip OSD.",
    },
    faqs: [
      {
        q: "Which languages are supported?",
        a: "Twelve installed tessdata_fast models: English, Spanish, French, German, Italian, Portuguese, Russian, Arabic, Hindi, Simplified Chinese, Japanese and Korean. Only installed and tested models are listed, and the selected model loads lazily.",
      },
      {
        q: "What does orientation detection (OSD) do?",
        a: "Before OCR, the local OSD model estimates page orientation (and a best-effort script hint); a sideways/upside-down image is rotated upright when detected. Sparse or ambiguous images may fail detection and continue with a warning, so check the result.",
      },
      {
        q: "How can I improve accuracy?",
        a: "Use a sharp, well-lit, upright crop of the text, choose the correct language, try high-contrast preprocessing for scans, and increase source resolution before OCR.",
      },
    ],
  },
  photo_collage: {
    inputTitle: "Photo collage maker",
    inputDescription:
      "Add 1–9 photos, choose a layout, canvas size, spacing and background.",
    resultTitle: "Photo collage",
    runLabel: "Create collage",
    howTo: [
      "Add up to 9 photos and reorder them in the list.",
      "Pick a layout (grid, featured or auto), canvas size, gap, margin, corner radius and background.",
      "Select Create collage; review the composed preview and download the exported image.",
    ],
    limitations: [
      "Layouts are fixed original grid compositions; photos are cropped to fill cells (cover) or fitted with background (contain/ stretch).",
      "Template assets are generated by code — no copyrighted stock templates are included.",
    ],
    privacy: "Photos are composed locally on Canvas and never uploaded.",
    faqs: [
      {
        q: "How do I avoid cropping faces?",
        a: "Use fewer photos, a larger canvas, or contain fit with a similar background color; keep faces near the center of each cell.",
      },
      {
        q: "Can I reorder photos?",
        a: "Yes. Use the reorder arrows in the file list; the order maps to cells left-to-right, top-to-bottom.",
      },
    ],
  },
  image_watermark: {
    inputTitle: "Watermark image",
    inputDescription:
      "Enter watermark text and choose position, opacity, size, color, rotation or tiling.",
    resultTitle: "Watermarked image",
    runLabel: "Add watermark",
    howTo: [
      "Select the image to protect.",
      "Enter watermark text and choose single position or tile pattern, opacity, font size, color, rotation and optional outline/shadow.",
      "Select Add watermark and inspect the result before downloading.",
    ],
    limitations: [
      "Text watermarks are rendered text; they can be cropped or partially removed from images. They are a visible deterrent, not DRM.",
      "Font size is a percentage of image height so it scales proportionally across different image dimensions.",
    ],
    privacy: "Watermark rendering happens locally in your browser.",
    faqs: [
      {
        q: "How do I tile a watermark across the whole image?",
        a: "Enable the tile option and adjust opacity/rotation. Tiling repeats the watermark in a rotated pattern across the canvas.",
      },
      {
        q: "Can I use a logo image as a watermark?",
        a: "The visual tool supports text watermarks. Image/logo compositing exists in the engine API (watermarkImageWithLogo) but is not exposed as an upload field in this tool yet.",
      },
    ],
  },
  image_add_text: {
    inputTitle: "Add text to image",
    inputDescription:
      "Enter text and position, size, font, color, outline, shadow, background box and wrapping.",
    resultTitle: "Image with text",
    runLabel: "Add text",
    howTo: [
      "Select an image and type your text.",
      "Position with X/Y percentages, pick font size, weight, alignment, color and optional outline/shadow/background.",
      "Select Add text; check wrapping and download the result.",
    ],
    limitations: [
      "Only system font families (sans-serif, serif, monospace) are available; glyph metrics vary slightly across operating systems.",
      "Text is rasterized into the image; it is not editable in the downloaded file.",
    ],
    privacy: "Text rendering runs locally; neither image nor text is uploaded.",
    faqs: [
      {
        q: "How does text wrapping work?",
        a: "Words wrap to the Max width percentage; explicit line breaks in the text field are preserved. Font size scales with image height.",
      },
      {
        q: "Can I rotate text?",
        a: "Yes. Use the rotation field in degrees; negative values rotate counter-clockwise.",
      },
    ],
  },
  image_add_border: {
    inputTitle: "Add border",
    inputDescription:
      "Choose border thickness, color and inside/outside style.",
    resultTitle: "Bordered image",
    runLabel: "Add border",
    howTo: [
      "Select an image.",
      "Choose border width (1–500 px), color and whether the border is drawn inside or around the image.",
      "Select Add border and download.",
    ],
    limitations: [
      "Borders are solid rectangles; rounded shapes require Rounded Corners or the Profile Picture Maker.",
      "Outside borders enlarge dimensions by twice the border width.",
    ],
    privacy: "Border drawing happens locally.",
    faqs: [
      {
        q: "What is the difference between inside and outside?",
        a: "Inside draws over the edge pixels without changing dimensions; outside adds a frame around the image, enlarging the canvas.",
      },
      {
        q: "Can I use transparency inside the border?",
        a: "Inside mode blends semi-transparent colors over existing pixels; for a transparent frame use Add Padding with a transparent background.",
      },
    ],
  },
  image_rounded_corners: {
    inputTitle: "Rounded corners",
    inputDescription:
      "Choose an image and corner radius in pixels; output PNG or WebP.",
    resultTitle: "Image with rounded corners",
    runLabel: "Apply rounded corners",
    howTo: [
      "Select an image.",
      "Set corner radius in pixels; preview the shape in the workspace.",
      "Select Apply rounded corners and download the PNG or WebP with transparent corners.",
    ],
    limitations: [
      "Only PNG and WebP store transparent corners; JPEG output is intentionally not offered here.",
      "Radius larger than half the shorter side is clamped to a pill shape.",
    ],
    privacy: "Masking runs locally and never uploads the image.",
    faqs: [
      {
        q: "Why is my output PNG?",
        a: "Rounded corners make the corner pixels transparent; PNG/WebP preserve that alpha channel.",
      },
      {
        q: "Are edges jagged?",
        a: "No. Coverage is computed analytically with 4×4 supersampling per pixel for smooth anti-aliased corners.",
      },
    ],
  },
  image_combine: {
    inputTitle: "Combine images",
    inputDescription:
      "Add 2–9 images, choose horizontal, vertical or grid arrangement, spacing and alignment.",
    resultTitle: "Combined image",
    runLabel: "Combine images",
    howTo: [
      "Add at least two images in the desired order.",
      "Choose horizontal, vertical or grid; set gap, columns, background and whether to match cross-axis size.",
      "Select Combine images and download the composed result.",
    ],
    limitations: [
      "Images are not blended; they are placed side by side with gaps and optional background.",
      "Very wide/tall results are capped at 12,000 px per side and 16 MP.",
    ],
    privacy: "Combining runs locally on Canvas; files are not uploaded.",
    faqs: [
      {
        q: "How do I make all images the same height?",
        a: "Keep Match cross-axis size enabled for horizontal combining; images are scaled down to the target thickness without upscaling then aligned.",
      },
      {
        q: "Can I add labels between images?",
        a: "Not in this tool. Combine images and then use Add Text, or build a collage with spacing/background.",
      },
    ],
  },
  image_split_grid: {
    inputTitle: "Split image into grid",
    inputDescription:
      "Choose an image, columns, rows, optional trim/overlap and tile format.",
    resultTitle: "Tiles ZIP",
    runLabel: "Split image",
    howTo: [
      "Select an image to slice.",
      "Set columns and rows (1–12 each), optional border trim and overlap for seamless stitching.",
      "Select Split image and download the ZIP of numbered tile files.",
    ],
    limitations: [
      "Tiles are truncated to whole pixels; if dimensions are not divisible, the last row/column may be slightly narrower or wider.",
      "Overlap duplicates edge pixels by design for stitched prints; set overlap 0 for exact partitions.",
    ],
    privacy: "Splitting runs locally; no image data leaves the browser.",
    faqs: [
      {
        q: "How are tiles named?",
        a: "Each file is named tile-r{row}-c{column} with row/column numbers starting at 1.",
      },
      {
        q: "What is overlap for?",
        a: "A small overlap (e.g. 8–16 px) gives neighboring tiles shared pixels so printed or CSS mosaics can be stitched without hairline seams.",
      },
    ],
  },
  meme_generator: {
    inputTitle: "Meme generator",
    inputDescription:
      "Choose an image, enter top/bottom captions and style the text.",
    resultTitle: "Meme image",
    runLabel: "Create meme",
    howTo: [
      "Select a background image.",
      "Enter top and bottom text; choose font size, colors, outline width and uppercase.",
      "Select Create meme; captions auto-fit the image width and export as JPEG, PNG or WebP.",
    ],
    limitations: [
      "Uses a bold system sans-serif font rather than the Impact typeface, which may not be installed across platforms.",
      "Single-line top/bottom captions shrink to fit; long captions become small rather than wrapping.",
    ],
    privacy: "Meme rendering is entirely local.",
    faqs: [
      {
        q: "Can I make a multi-line meme caption?",
        a: "The Meme Generator fits single top/bottom lines. Use Add Text to Image for wrapping multi-line captions.",
      },
      {
        q: "Why is my text smaller than expected?",
        a: "Single-line fitting automatically shrinks long text to keep it inside the image width. Use shorter captions for larger text.",
      },
    ],
  },
  passport_photo: {
    inputTitle: "Passport photo maker",
    inputDescription:
      "Choose a portrait, a country/document preset, framing and optional print sheet.",
    resultTitle: "Passport photo",
    runLabel: "Create passport photo",
    howTo: [
      "Select a clear, front-facing portrait photo.",
      "Pick a country/document preset (or custom mm), DPI, zoom/offset, background fill and output mode (photo or print sheet).",
      "Select Create passport photo; review the guide metadata and download the photo or printable sheet.",
    ],
    limitations: [
      "Formatting assistance only — not official compliance verification and no guarantee of acceptance. Requirements can change; verify with the issuing authority (sources and verified dates are included in the result).",
      "No facial alteration is performed. Background removal (optional) is classical color segmentation with known limits for complex backgrounds.",
    ],
    privacy:
      "Portrait processing is local; images and face crops are never uploaded.",
    faqs: [
      {
        q: "Which countries are included?",
        a: "United States, United Kingdom, Canada, Australia, India, Sri Lanka, United Arab Emirates, Schengen visa and custom dimensions. Each preset lists official source URLs and verifiedAt=2026-12-21 in docs/PASSPORT_PHOTO_REQUIREMENTS.md.",
      },
      {
        q: "What does the print sheet do?",
        a: "It duplicates the correctly sized photo onto a 4×6, 5×7, A4 or A5 sheet with optional cut lines and writes DPI metadata. Print at 100% scale and measure the output before submitting.",
      },
    ],
  },
  social_media_resizer: {
    inputTitle: "Social media image resizer",
    inputDescription:
      "Add one or more images, pick a platform preset, fit mode and output format.",
    resultTitle: "Social-ready images",
    runLabel: "Resize for social media",
    howTo: [
      "Add images (up to 20).",
      "Choose a platform preset (Instagram, Facebook, YouTube, TikTok, LinkedIn, Pinterest, X, WhatsApp, Open Graph or custom) and fit mode.",
      "Select Resize for social media; a single image downloads directly, multiple images export as ZIP.",
    ],
    limitations: [
      "Presets come from the versioned registry checked against platform pages on 2026-12-21; platforms change dimensions and crops — verify before publishing.",
      "Cover crops overflow, contain pads with background, stretch may distort. Safe-area guides are informational, not a guarantee of visible placement.",
    ],
    privacy:
      "All resizing runs locally; no uploads or scheduling integrations.",
    faqs: [
      {
        q: "Which YouTube thumbnail size is right?",
        a: "YouTube recommends up to 3840×2160 (16:9); 1280×720 is widely accepted. Both presets are included and the YouTube Thumbnail Maker exports 1280×720.",
      },
      {
        q: "How do I avoid cropping faces in cover mode?",
        a: "Use contain with a matching background or first crop manually to the preset aspect ratio. The result summary shows final dimensions.",
      },
    ],
  },
  youtube_thumbnail: {
    inputTitle: "YouTube thumbnail maker",
    inputDescription:
      "Choose a background image and enter headline, subtitle, badge and layout options.",
    resultTitle: "YouTube thumbnail",
    runLabel: "Create thumbnail",
    howTo: [
      "Select a background photo or illustration.",
      "Enter headline/subtitle/badge text and pick layout (left, center, banner), accent color, overlay and size.",
      "Select Create thumbnail and download the 1280×720 JPG/PNG.",
    ],
    limitations: [
      "Exports 1280×720 (16:9); 3840×2160 export can be done with the Social Media Resizer preset or by editing the template later.",
      "Text uses system fonts and auto-wraps; very long headlines may need shortening for mobile readability.",
    ],
    privacy:
      "Thumbnail rendering is local on Canvas; no upload or brand asset fetch.",
    faqs: [
      {
        q: "Are the thumbnail templates copyrighted?",
        a: "No. The left/center/banner layouts are original ZappyKit compositions drawn by code, using system fonts and no third-party brand assets.",
      },
      {
        q: "How do I keep text readable on small screens?",
        a: "Use 4–6 words in the headline at 11%+ height, high-contrast text/outline and keep the subject on one side.",
      },
    ],
  },
  instagram_grid: {
    inputTitle: "Instagram grid maker",
    inputDescription:
      "Choose an image, grid layout and tile size; export square tiles in a ZIP.",
    resultTitle: "Instagram grid ZIP",
    runLabel: "Create grid tiles",
    howTo: [
      "Select a single high-resolution image.",
      "Choose a layout (3×3, 3×1, 3×2, 3×4, 2×1, 2×2 or 4×4) and square tile size.",
      "Select Create grid tiles; download the ZIP and post tiles in row-major order.",
    ],
    limitations: [
      "The source is center-cropped to the grid aspect ratio first; outer edges may be cropped.",
      "Each tile is exported with the same pixel size; Instagram's profile grid crops square center previews.",
    ],
    privacy: "Grid slicing runs locally; no Instagram connection or upload.",
    faqs: [
      {
        q: "What order should I post tiles?",
        a: "Files are named row-column; post row 1 left-to-right, then row 2, etc. Newest Instagram posts appear first in the grid, so many creators post in reverse order — check current behavior in your app.",
      },
      {
        q: "Why is my image cropped?",
        a: "The grid has a fixed overall aspect ratio (columns:rows). The tool center-crops the source to that ratio before slicing.",
      },
    ],
  },
  profile_picture: {
    inputTitle: "Profile picture maker",
    inputDescription:
      "Choose a photo and tune shape, zoom, background, border and export size.",
    resultTitle: "Profile picture",
    runLabel: "Create profile picture",
    howTo: [
      "Select a portrait or avatar image.",
      "Pick output size, circle/rounded/square shape, zoom/offset, background color and optional border ring.",
      "Select Create profile picture and download; use PNG/WebP for transparency.",
    ],
    limitations: [
      "JPEG cannot store transparent backgrounds/corners and flattens them to the background color.",
      "Zoom/offset are applied to a square crop around the photo center or your shifted center.",
    ],
    privacy: "Cropping, masking and export run locally.",
    faqs: [
      {
        q: "Which size should I choose?",
        a: "400–512 px suits most social profiles; 1024 px is useful for retina displays and covers. Platforms crop to circles themselves.",
      },
      {
        q: "How do I center my face?",
        a: "Increase zoom slightly and adjust horizontal/vertical offset until the face sits in the middle of the circle.",
      },
    ],
  },
  favicon_generator: {
    inputTitle: "Favicon generator",
    inputDescription:
      "Choose a square logo/image, optional inner padding and background, then download the full package.",
    resultTitle: "Favicon package ZIP",
    runLabel: "Generate favicons",
    howTo: [
      "Select a square logo or image (non-square images are center-cropped).",
      "Optionally add inner padding and a background color for small-size legibility.",
      "Select Generate favicons; download the ZIP with favicon.ico, PNG icons, WebP, manifest and HTML snippet.",
    ],
    limitations: [
      "Included sizes: 16, 32, 48, 64, 180 (Apple), 192, 256, 512 px PNG plus a 512 px WebP and a real multi-size ICO (16/32/48/64).",
      "The ICO is valid where it contains PNG-compressed entries; very old browsers may expect BMP entries, modern browsers support PNG-in-ICO.",
    ],
    privacy: "All icon rendering and ICO packing happen locally.",
    faqs: [
      {
        q: "Are the ICO and manifest real files?",
        a: "Yes. favicon.ico is a binary ICO container with directory offsets to PNG entries; site.webmanifest lists the generated icons; favicon-html.txt contains ready-to-paste link tags.",
      },
      {
        q: "Where do I put the files?",
        a: "Copy them to your site's public root (for example /public) so /favicon.ico and /site.webmanifest resolve, then paste the HTML link tags into <head>.",
      },
    ],
  },
  image_inspector: {
    inputTitle: "Inspect image metadata",
    inputDescription:
      "Choose an image to read its real metadata, EXIF/GPS fields, color info and format details.",
    resultTitle: "Metadata report",
    runLabel: "Inspect image",
    howTo: [
      "Select PNG, JPG, WebP, TIFF, GIF, BMP, AVIF, SVG or ICO image.",
      "Select Inspect image to parse dimensions, DPI, EXIF/GPS, ICC/XMP/IPTC and text chunks from the file.",
      "Review fields actually present; copy or download the JSON report if needed.",
    ],
    limitations: [
      "Only metadata genuinely present is shown; missing fields stay null. AVIF/HEIC metadata boxes and compressed XMP/iTXt text may be reported as presence only.",
      "Header inspection does not execute embedded content or extract thumbnail bytes.",
    ],
    privacy:
      "Metadata is parsed locally; GPS and camera details never leave your browser.",
    faqs: [
      {
        q: "Why do I see GPS coordinates?",
        a: "Phones often embed GPS in EXIF. They are displayed so you can remove them with Remove Image Metadata before sharing.",
      },
      {
        q: "How do I remove the metadata?",
        a: "Open Remove Image Metadata; it strips EXIF/GPS/XMP/IPTC/comments/thumbnails while preserving visual orientation.",
      },
    ],
  },
  image_remove_metadata: {
    inputTitle: "Remove image metadata",
    inputDescription:
      "Choose a JPEG, PNG, WebP, AVIF or GIF and decide whether to keep the ICC color profile.",
    resultTitle: "Metadata-free image",
    runLabel: "Remove metadata",
    howTo: [
      "Select an image with metadata (EXIF, GPS, XMP, IPTC, comments, text chunks, thumbnails).",
      "Choose whether to keep ICC color profile, force re-encoding and quality if re-encoding is used.",
      "Select Remove metadata; review the remaining-metadata summary and download the cleaned file.",
    ],
    limitations: [
      "Lossless container stripping keeps pixels byte-identical when EXIF orientation is 1. When orientation must be baked, or AVIF/GIF is used, the file is re-encoded (lossy for AVIF; GIF preserves animation).",
      "Removing metadata does not anonymize visible content, reflections, watermarks or identifying background details.",
    ],
    privacy:
      "Metadata parsing and stripping run locally; files are never uploaded. Verify the result summary before sharing.",
    faqs: [
      {
        q: "Does removing metadata reduce quality?",
        a: "For JPEG/PNG/WebP with orientation 1, no pixels are recompressed — metadata segments/chunks are removed at container level, so image data stays identical. Otherwise pixels are decoded, oriented and re-encoded.",
      },
      {
        q: "What happens to GPS and EXIF orientation?",
        a: "GPS, camera and other EXIF tags are removed. If orientation was rotated, the rotation is baked into pixels before the orientation tag is removed so the image still displays upright.",
      },
    ],
  },
  image_palette: {
    inputTitle: "Extract color palette",
    inputDescription:
      "Choose an image, palette size and transparency handling.",
    resultTitle: "Color palette",
    runLabel: "Extract palette",
    howTo: [
      "Select an image.",
      "Choose 2–12 colors and whether to ignore transparent pixels.",
      "Select Extract palette; copy individual HEX values, the full CSS variables block or download JSON.",
    ],
    limitations: [
      "Colors are deterministic k-means clusters weighted by pixel area in RGB space; they are not hand-curated brand palettes.",
      "Large images are sampled (~80,000 pixels) for speed; very small accent colors may not appear.",
    ],
    privacy: "Palette extraction runs locally on decoded pixels.",
    faqs: [
      {
        q: "How do I copy one color?",
        a: "Use the copy button next to any swatch, or copy the CSS/JSON output for all colors with percentages, RGB and HSL values.",
      },
      {
        q: "Why does transparency matter?",
        a: "Fully transparent pixels have meaningless RGB; ignoring them prevents transparent backgrounds from skewing the palette.",
      },
    ],
  },
  image_compare: {
    inputTitle: "Compare two images",
    inputDescription:
      "Add two images (A then B) and choose the pixel difference sensitivity threshold.",
    resultTitle: "Image comparison",
    runLabel: "Compare images",
    howTo: [
      "Add the original image first and the revised image second.",
      "Set the difference threshold (0–255); lower values flag subtler pixel changes.",
      "Select Compare images; inspect side-by-side previews, pixel metrics and the downloadable difference heatmap.",
    ],
    limitations: [
      "exactPixelMatch tests byte-identical RGBA pixels; similarityPercent is derived from mean absolute pixel error and does not mean semantic equivalence.",
      "Images with different dimensions are compared on a union canvas; extra areas count as changed.",
    ],
    privacy:
      "Both images are decoded and compared locally; nothing is uploaded.",
    faqs: [
      {
        q: "What do the colors in the heatmap mean?",
        a: "Dim gray = pixels within threshold (unchanged), red/magenta = pixels changed beyond threshold, hot pink = area present in only one image.",
      },
      {
        q: "Why do two visually identical photos not match exactly?",
        a: "Re-encoding (JPEG/WebP) changes pixel values slightly. Raise the threshold to ignore compression noise, or compare lossless PNG outputs for exact checks.",
      },
    ],
  },
};
