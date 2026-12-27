import type { ImageUiEntry } from "./image-tool-ui-shared";

export const imageUiEntriesA: Record<string, ImageUiEntry> = {
  image_converter: {
    inputTitle: "Convert an image",
    inputDescription:
      "Choose an image, pick the output format and tune quality or background handling.",
    resultTitle: "Converted image",
    runLabel: "Convert image",
    howTo: [
      "Drop an image or choose a file (PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO or sanitized SVG).",
      "Pick PNG, JPG, WebP, AVIF, BMP or GIF and adjust quality; choose a background color for formats without transparency.",
      "Select Convert image, inspect the before/after preview and download the real re-encoded file.",
    ],
    limitations: [
      "Animated GIF/WebP and multi-page TIFF inputs use only the first frame/page; animation is not silently preserved.",
      "Metadata is not copied to the converted file. WebP/AVIF encoding needs Canvas or the lazy WASM encoder.",
    ],
    privacy:
      "All decoding and encoding happens locally in your browser. Your image is not uploaded.",
    faqs: [
      {
        q: "Is converting a file just a rename?",
        a: "No. The image is decoded to pixels and encoded with the selected format's real encoder, including quality settings and background flattening.",
      },
      {
        q: "Why did my transparent PNG turn white in JPG?",
        a: "JPEG has no alpha channel. Transparent pixels are flattened against the background color you choose (white by default).",
      },
    ],
  },
  jpg_to_png: {
    inputTitle: "JPG to PNG",
    inputDescription: "Choose a JPG/JPEG photo to convert to lossless PNG.",
    resultTitle: "PNG image",
    runLabel: "Convert JPG to PNG",
    howTo: [
      "Select a JPG image; EXIF orientation is applied to the pixels.",
      "Select Convert JPG to PNG to encode a lossless PNG.",
      "Compare the preview and download the PNG.",
    ],
    limitations: [
      "JPEG compression artifacts already present in the source are preserved; PNG cannot restore lost detail.",
      "EXIF camera and GPS metadata are not copied into the PNG.",
    ],
    privacy: "The JPG is decoded locally in your browser and never uploaded.",
    guide: {
      title: "What changes when JPG becomes PNG",
      details: [
        "The PNG keeps every pixel of the JPG and adds no new loss. It cannot bring back detail the JPG had already lost.",
        "A PNG of a photo is usually much larger than the JPG. Keep the JPG or compress it when you need a small file.",
        "The background stays as it is, because a JPG has no see-through areas. Use the background remover for that.",
      ],
      uses: [
        {
          title: "Editing a photo many times",
          body: "Saving a JPG again and again can lower its quality a little each time. A PNG stays the same however often you save it.",
        },
        {
          title: "Websites and apps that only take PNG",
          body: "Some upload forms and icon makers ask for PNG even when your picture is a JPG.",
        },
        {
          title: "Screenshots, logos and diagrams",
          body: "Text and flat colors do not get worse when you edit and save a PNG again.",
        },
      ],
    },
    faqs: [
      {
        q: "Does converting JPG to PNG improve the quality?",
        a: "No. The PNG looks like the JPG. It only stops further loss when you edit and save the picture again.",
      },
      {
        q: "Why is the PNG bigger than the JPG?",
        a: "PNG stores every pixel without loss, which takes more space for photos. Use JPG or WebP when you need a small file.",
      },
      {
        q: "Will the PNG have a transparent background?",
        a: "No. A JPG has no see-through areas, so the background stays. Use the image background remover for that.",
      },
      {
        q: "What happens to rotated phone photos?",
        a: "The photo is turned the right way up, so the PNG looks upright in every viewer.",
      },
      {
        q: "Can I convert PNG back to JPG?",
        a: "Yes, with the PNG to JPG converter. It fills see-through areas with a color you choose and usually makes photos smaller.",
      },
    ],
  },
  png_to_jpg: {
    inputTitle: "PNG to JPG",
    inputDescription:
      "Choose a PNG, set JPG quality and pick the background color for transparency.",
    resultTitle: "JPG image",
    runLabel: "Convert PNG to JPG",
    howTo: [
      "Select a PNG file.",
      "Adjust quality (1–100) and the background color used where the PNG is transparent.",
      "Select Convert PNG to JPG and download the result.",
    ],
    limitations: [
      "Transparency is flattened against the chosen background; JPEG cannot store alpha.",
      "Lossy JPEG compression may introduce artifacts around sharp text or edges.",
    ],
    privacy: "Conversion runs locally; the PNG is never uploaded.",
    faqs: [
      {
        q: "Which quality should I choose?",
        a: "90–95 is near-original quality; 75–85 gives smaller files for web use.",
      },
      {
        q: "Can I keep transparency?",
        a: "No. Use PNG, WebP or AVIF when transparency is required.",
      },
    ],
  },
  webp_to_jpg: {
    inputTitle: "WebP to JPG",
    inputDescription: "Convert a WebP image to a maximally compatible JPG.",
    resultTitle: "JPG image",
    runLabel: "Convert WebP to JPG",
    howTo: [
      "Choose a WebP file.",
      "Set JPG quality and a background color for any transparent pixels.",
      "Select Convert WebP to JPG and download the JPG.",
    ],
    limitations: [
      "Animated WebP uses the first frame only.",
      "Transparency becomes the chosen solid background color.",
    ],
    privacy: "WebP decoding and JPG encoding run locally in your browser.",
    faqs: [
      {
        q: "Why convert WebP to JPG?",
        a: "Some older editors, upload forms and print services only accept JPG.",
      },
      {
        q: "Is EXIF metadata preserved?",
        a: "No. Re-encoding writes fresh pixels without EXIF/XMP metadata.",
      },
    ],
  },
  webp_to_png: {
    inputTitle: "WebP to PNG",
    inputDescription: "Choose a WebP image to convert to lossless PNG.",
    resultTitle: "PNG image",
    runLabel: "Convert WebP to PNG",
    howTo: [
      "Select a WebP file.",
      "Select Convert WebP to PNG to keep alpha transparency.",
      "Review the preview and download the PNG.",
    ],
    limitations: [
      "Only the first frame of an animated WebP is used.",
      "PNG files are often larger than WebP.",
    ],
    privacy: "Conversion happens on your device; no upload is involved.",
    faqs: [
      {
        q: "Is transparency preserved?",
        a: "Yes. WebP alpha becomes PNG alpha transparency.",
      },
      {
        q: "Why is the PNG larger?",
        a: "PNG uses lossless compression, while WebP is usually lossy.",
      },
    ],
  },
  jpg_to_webp: {
    inputTitle: "JPG to WebP",
    inputDescription: "Convert a JPG photo to modern WebP and tune quality.",
    resultTitle: "WebP image",
    runLabel: "Convert JPG to WebP",
    howTo: [
      "Select a JPG file.",
      "Choose a WebP quality (80–85 is a good web default).",
      "Select Convert JPG to WebP, compare sizes and download the WebP.",
    ],
    limitations: [
      "WebP encoding relies on browser/Node Canvas; Workers without Canvas are not supported.",
      "Older software may not open WebP files.",
    ],
    privacy: "Encoding runs locally using your browser's Canvas/WebP encoder.",
    faqs: [
      {
        q: "How much smaller is WebP?",
        a: "It varies by image; WebP typically saves 25–35% versus JPG at similar visual quality, which the result summary measures for your file.",
      },
      {
        q: "Is metadata kept?",
        a: "No. EXIF/XMP metadata is dropped when re-encoding.",
      },
    ],
  },
  png_to_webp: {
    inputTitle: "PNG to WebP",
    inputDescription:
      "Convert a PNG to WebP with transparency and quality controls.",
    resultTitle: "WebP image",
    runLabel: "Convert PNG to WebP",
    howTo: [
      "Select a PNG image.",
      "Pick WebP quality; alpha transparency is preserved automatically.",
      "Select Convert PNG to WebP and download the result.",
    ],
    limitations: [
      "WebP is lossy at most quality settings; choose a high quality for crisp graphics.",
      "Metadata is not carried into the WebP output.",
    ],
    privacy: "Your PNG stays on your device during conversion.",
    faqs: [
      {
        q: "Does WebP support transparency?",
        a: "Yes. The exported WebP keeps your PNG's alpha channel.",
      },
      {
        q: "Is the output still PNG?",
        a: "No. The file is encoded with a real WebP encoder and has a .webp extension and image/webp MIME type.",
      },
    ],
  },
  avif_to_jpg: {
    inputTitle: "AVIF to JPG",
    inputDescription:
      "Choose an AVIF image to convert to widely compatible JPG.",
    resultTitle: "JPG image",
    runLabel: "Convert AVIF to JPG",
    howTo: [
      "Select an AVIF file; your browser/Node Skia decodes it locally.",
      "Choose JPG quality and a background color for transparency.",
      "Select Convert AVIF to JPG and download the JPG.",
    ],
    limitations: [
      "AVIF decoding depends on browser Canvas support (modern Chrome, Firefox and Safari) or Node Skia.",
      "Animated AVIF uses the first frame only.",
    ],
    privacy: "AVIF is decoded locally and never uploaded.",
    faqs: [
      {
        q: "What if my browser cannot decode AVIF?",
        a: "You will see a clear decoding error instead of a corrupted or renamed file. Use a current browser or the Node CLI.",
      },
      {
        q: "Is transparency flattened?",
        a: "Yes, against the background color you choose.",
      },
    ],
  },
  avif_to_png: {
    inputTitle: "AVIF to PNG",
    inputDescription:
      "Convert an AVIF image to lossless PNG with alpha preserved.",
    resultTitle: "PNG image",
    runLabel: "Convert AVIF to PNG",
    howTo: [
      "Select an AVIF image.",
      "Select Convert AVIF to PNG.",
      "Review the decoded preview and download the PNG.",
    ],
    limitations: [
      "Requires an environment that can decode AVIF (Canvas/Skia); no fake fallback is used.",
      "The PNG may be much larger than the AVIF source.",
    ],
    privacy: "Decoding and encoding run entirely on your device.",
    faqs: [
      {
        q: "Is AVIF transparency preserved?",
        a: "Yes. AVIF alpha is written to the PNG alpha channel.",
      },
      {
        q: "Are AVIF sequences supported?",
        a: "No. Only the first frame of an animated AVIF is decoded.",
      },
    ],
  },
  jpg_to_avif: {
    inputTitle: "JPG to AVIF",
    inputDescription: "Encode a JPG photo as modern AVIF with quality control.",
    resultTitle: "AVIF image",
    runLabel: "Convert JPG to AVIF",
    howTo: [
      "Select a JPG image.",
      "Pick an AVIF quality (50–65 is a good starting point).",
      "Select Convert JPG to AVIF; the ~3.3 MB WASM encoder loads lazily only when needed.",
    ],
    limitations: [
      "AVIF encoding in browsers downloads a lazy WASM encoder (~3.3 MB) and may take a few seconds.",
      "AVIF encoding is slower than JPEG/WebP and older software may not preview it.",
    ],
    privacy: "The WASM encoder runs locally; your photo is never uploaded.",
    faqs: [
      {
        q: "Is AVIF smaller than JPG?",
        a: "Usually at similar visual quality, but AVIF encoding trade-offs vary by image and quality setting.",
      },
      {
        q: "Why is the first conversion slow?",
        a: "The AVIF WASM encoder is lazy-loaded the first time you convert to AVIF and cached for later runs.",
      },
    ],
  },
  png_to_avif: {
    inputTitle: "PNG to AVIF",
    inputDescription: "Convert a PNG image to AVIF with transparency support.",
    resultTitle: "AVIF image",
    runLabel: "Convert PNG to AVIF",
    howTo: [
      "Select a PNG file.",
      "Choose AVIF quality; alpha transparency is preserved.",
      "Select Convert PNG to AVIF and download the result.",
    ],
    limitations: [
      "Lazy WASM encoder adds load time on first use.",
      "AVIF output may not open in older image viewers.",
    ],
    privacy: "Encoding happens locally in WASM/Canvas; nothing is uploaded.",
    faqs: [
      {
        q: "Does AVIF keep PNG transparency?",
        a: "Yes. The AVIF encoder encodes the alpha channel.",
      },
      {
        q: "When should I keep PNG instead?",
        a: "For sharp screenshots, icons or lossless masters where AVIF artifacts or compatibility matter.",
      },
    ],
  },
  svg_to_png: {
    inputTitle: "SVG to PNG",
    inputDescription:
      "Choose a sanitized SVG and optionally set custom pixel dimensions.",
    resultTitle: "PNG image",
    runLabel: "Rasterize SVG to PNG",
    howTo: [
      "Select an SVG file; scripts, event handlers and external references are rejected for safety.",
      "Leave width/height at 0 for intrinsic size or enter custom pixel dimensions.",
      "Select Rasterize SVG to PNG and download the transparent PNG.",
    ],
    limitations: [
      "Filters, web fonts and advanced CSS may render differently between browsers and Node Skia.",
      "External images, scripts, foreignObject, DOCTYPE/ENTITY and CSS url()/@import are blocked.",
    ],
    privacy:
      "Sanitization and rasterization run locally; SVG content is never uploaded.",
    faqs: [
      {
        q: "Why was my SVG rejected?",
        a: "SVGs containing scripts, event attributes, external resource URLs or DOCTYPE/ENTITY declarations are blocked as a security measure.",
      },
      {
        q: "Is the PNG transparent?",
        a: "Yes. Areas without painted content remain transparent.",
      },
    ],
  },
  svg_to_jpg: {
    inputTitle: "SVG to JPG",
    inputDescription:
      "Rasterize a sanitized SVG onto a solid background as JPG.",
    resultTitle: "JPG image",
    runLabel: "Rasterize SVG to JPG",
    howTo: [
      "Select an SVG file.",
      "Set output width/height (0 = intrinsic), quality and background color.",
      "Select Rasterize SVG to JPG and download the JPG.",
    ],
    limitations: [
      "Background color replaces transparency because JPEG has no alpha channel.",
      "Complex SVG CSS/filters may not match a browser screenshot exactly.",
    ],
    privacy: "Conversion is local; unsafe SVG active content is blocked.",
    faqs: [
      {
        q: "Can I choose a custom size?",
        a: "Yes. Enter width and height in pixels; 0 uses the SVG's intrinsic dimensions.",
      },
      {
        q: "Why is my SVG's font different?",
        a: "Only system fonts are available for local rasterization; embedded web fonts may not load.",
      },
    ],
  },
  tiff_to_jpg: {
    inputTitle: "TIFF to JPG",
    inputDescription:
      "Convert a TIFF image to JPG with quality and background controls.",
    resultTitle: "JPG image",
    runLabel: "Convert TIFF to JPG",
    howTo: [
      "Choose a TIFF file.",
      "Set JPG quality and background color.",
      "Select Convert TIFF to JPG; multi-page TIFFs report that only the first page was used.",
    ],
    limitations: [
      "Only the first page of a multi-page TIFF is converted; the page count is reported.",
      "Some exotic TIFF compression/color variants may be unsupported by the UTIF decoder.",
    ],
    privacy: "TIFF decoding via UTIF and encoding run locally.",
    faqs: [
      {
        q: "Are multi-page TIFFs supported?",
        a: "The page count is read and reported, but only page 1 is converted to this JPG. Split pages first for multi-page output.",
      },
      {
        q: "Is transparency preserved?",
        a: "No, JPEG flattens against the chosen background color.",
      },
    ],
  },
  tiff_to_png: {
    inputTitle: "TIFF to PNG",
    inputDescription: "Convert the first page of a TIFF image to lossless PNG.",
    resultTitle: "PNG image",
    runLabel: "Convert TIFF to PNG",
    howTo: [
      "Choose a TIFF file.",
      "Select Convert TIFF to PNG.",
      "Review the preview and download the PNG.",
    ],
    limitations: [
      "Multi-page TIFF files are reported; only the first page is exported to PNG.",
      "CMYK/exotic TIFF variants may not decode correctly with UTIF.",
    ],
    privacy: "All TIFF decoding happens locally on your device.",
    faqs: [
      {
        q: "Why only the first page?",
        a: "PNG is a single-image format. Multi-page TIFF splitting is not implemented in this tool; the page count is shown so nothing is hidden.",
      },
      {
        q: "Does it keep transparency?",
        a: "RGBA TIFF pixels keep alpha in the PNG output.",
      },
    ],
  },
  bmp_to_png: {
    inputTitle: "BMP to PNG",
    inputDescription: "Convert a BMP bitmap to lossless PNG.",
    resultTitle: "PNG image",
    runLabel: "Convert BMP to PNG",
    howTo: [
      "Choose a BMP file.",
      "Select Convert BMP to PNG.",
      "Download the lossless PNG with identical dimensions.",
    ],
    limitations: [
      "Very old or rare BMP variants (RLE compression, OS/2 headers) may not decode.",
      "PNG may be smaller or larger than BMP depending on content.",
    ],
    privacy: "BMP decoding and PNG encoding are local.",
    faqs: [
      {
        q: "Will the dimensions change?",
        a: "No. Width and height are preserved exactly.",
      },
      {
        q: "Is transparency supported?",
        a: "Standard BMP alpha is limited; pixels are decoded as opaque and written to PNG.",
      },
    ],
  },
  heic_to_jpg: {
    inputTitle: "HEIC to JPG",
    inputDescription:
      "Convert an iPhone HEIC/HEIF photo into a widely compatible JPG locally.",
    resultTitle: "JPG image",
    runLabel: "Convert HEIC to JPG",
    howTo: [
      "Choose a HEIC or HEIF photo (up to 16 MB / 16 megapixels).",
      "Pick JPG quality and a background color for any transparent areas.",
      "Select Convert HEIC to JPG and download the real decoded JPEG.",
    ],
    limitations: [
      "Decodes the primary still image only; bursts/multi-image containers export the primary image. HDR gain maps are reported but output uses the SDR base layer (no HDR tone mapping).",
      "HEIC decoding uses a large lazy-loaded WebAssembly module (libheif/libde265, LGPL-3.0) from this site; first run may take a moment. HEIC encoding is not offered.",
      "HEVC patent licensing is separate from the decoder's open-source license; review before commercial distribution.",
    ],
    privacy:
      "HEIC decoding and JPEG encoding happen locally in your browser with same-origin WebAssembly; photos are never uploaded.",
    guide: {
      title: "What changes when HEIC becomes JPG",
      details: [
        "The JPG is usually larger than the HEIC, because HEIC stores photos more tightly. Compress the JPG afterwards if it is too big.",
        "A quality of 90 is a good balance between looks and size.",
        "Location, date and camera details are not copied into the JPG.",
      ],
      uses: [
        {
          title: "Opening iPhone photos on Windows or Android",
          body: "Some computers, phones and older programs cannot open HEIC. A JPG opens almost everywhere.",
        },
        {
          title: "Upload forms that refuse HEIC",
          body: "Job portals, insurance claims and school forms often accept only JPG or PNG. Convert the photo before you attach it.",
        },
        {
          title: "Photos for a website",
          body: "Turn iPhone photos into JPG first, then compress them so that your pages load quickly.",
        },
      ],
    },
    faqs: [
      {
        q: "How do I open a HEIC file on Windows?",
        a: "Convert it to JPG here and open the JPG in any photo app. You do not need to install anything.",
      },
      {
        q: "Why did my iPhone photo fail to convert?",
        a: "The file may be damaged, larger than 16 MB or 16 megapixels, or not a real HEIC photo. Try the original photo from your iPhone.",
      },
      {
        q: "Does the JPG keep the location and date?",
        a: "No. Only the picture is converted. Location, date and camera details are not copied.",
      },
      {
        q: "Are my photos uploaded?",
        a: "No. The photo is opened and converted in your browser and never leaves your device.",
      },
      {
        q: "Does this work offline?",
        a: "The converter runs on your device, but it must load once from this site. After that your browser may keep it.",
      },
    ],
  },
  heic_to_png: {
    inputTitle: "HEIC to PNG",
    inputDescription:
      "Decode an iPhone HEIC/HEIF photo into a lossless PNG locally.",
    resultTitle: "PNG image",
    runLabel: "Convert HEIC to PNG",
    howTo: [
      "Choose a HEIC or HEIF photo (up to 16 MB / 16 megapixels).",
      "Optionally enter an output filename.",
      "Select Convert HEIC to PNG and download the lossless PNG.",
    ],
    limitations: [
      "Decodes the primary still image only. HDR gain maps are reported but output uses the SDR base layer (no HDR tone mapping).",
      "HEIC decoding uses a lazy-loaded WebAssembly module (libheif/libde265, LGPL-3.0); HEIC encoding is not offered.",
      "HEVC patent licensing is separate from the decoder's open-source license; review before commercial distribution.",
    ],
    privacy:
      "HEIC decoding and PNG encoding happen locally in your browser with same-origin WebAssembly; photos are never uploaded.",
    faqs: [
      {
        q: "Why choose PNG over JPG?",
        a: "PNG is lossless and preserves alpha; JPG is smaller for photographic images but flattens transparency onto a background color.",
      },
      {
        q: "Is metadata removed?",
        a: "Yes. Only decoded pixels are re-encoded into PNG; EXIF/GPS is not copied.",
      },
    ],
  },
  image_to_ico: {
    inputTitle: "Image to ICO",
    inputDescription:
      "Choose an image and the icon sizes to package into a multi-resolution ICO.",
    resultTitle: "ICO favicon",
    runLabel: "Create ICO file",
    howTo: [
      "Select an image; it is center-cropped square.",
      "Enter comma-separated icon sizes (default 16,32,48,64; up to 8 sizes, 1–256 px).",
      "Select Create ICO file and download the valid .ico container.",
    ],
    limitations: [
      "Sizes above 256 px are invalid for ICO.",
      "The source is center-cropped to a square; compose important content inside a square before uploading.",
    ],
    privacy: "Cropping, resizing and ICO packing run locally.",
    faqs: [
      {
        q: "Is the ICO really a valid icon file?",
        a: "Yes. It contains an ICO header and directory with byte offsets pointing to real PNG-encoded entries, not a renamed PNG.",
      },
      {
        q: "Which sizes should I pick?",
        a: "16, 32, 48 and 64 cover browser tabs, bookmarks and desktop shortcuts. Use the Favicon Generator for Apple touch icons, manifest icons and HTML snippets.",
      },
    ],
  },
  image_to_base64: {
    inputTitle: "Image to Base64",
    inputDescription:
      "Choose an image to encode byte-for-byte as a data URL or raw Base64.",
    resultTitle: "Base64 output",
    runLabel: "Encode image to Base64",
    howTo: [
      "Select an image file (up to 16 MB).",
      "Select Encode image to Base64.",
      "Copy the data URL or raw Base64 for CSS, HTML, JSON or email templates.",
    ],
    limitations: [
      "Base64 increases payload size by roughly 33%.",
      "This is a byte-for-byte encode: any EXIF/GPS metadata in the source remains inside the encoded data.",
    ],
    privacy: "Encoding is purely local; no image bytes leave your browser.",
    faqs: [
      {
        q: "What is the difference between the data URL and Base64 string?",
        a: "The data URL prefixes data:<mime>;base64, so it can be used directly in HTML/CSS src attributes. The raw Base64 string omits that prefix.",
      },
      {
        q: "Should I use Base64 for large photos?",
        a: "Usually no. It inflates size and blocks caching; use it for small icons, placeholders and inline assets.",
      },
    ],
  },
  image_compressor: {
    inputTitle: "Compress an image",
    inputDescription:
      "Choose an image, format, quality and optional dimension limits.",
    resultTitle: "Compressed image",
    runLabel: "Compress image",
    howTo: [
      "Select an image file.",
      "Choose Auto or a target format, quality, optional progressive/lossless mode and maximum dimensions.",
      "Select Compress image; inspect the real size change and download, or keep the original if it was already smaller.",
    ],
    limitations: [
      "If re-encoding would be larger and the format matches the input, the original file is kept and reported.",
      "PNG optimization is lossless; JPEG/WebP/AVIF quality reduction is lossy. Dimensions change only when limits are set.",
    ],
    privacy:
      "Compression runs locally in your browser. Files are never uploaded for standard compression.",
    faqs: [
      {
        q: "Why did the tool keep my original file?",
        a: "Re-encoding sometimes produces a larger file (for example an already optimized JPEG). Returning the original avoids making your image bigger, and the result notes keptOriginal=true.",
      },
      {
        q: "Does compressing remove EXIF/GPS metadata?",
        a: "Re-encoding strips metadata. If the original is kept unchanged, its existing metadata remains, so use Remove Image Metadata for privacy.",
      },
    ],
  },
  compress_jpg: {
    inputTitle: "Compress JPG",
    inputDescription:
      "Choose a JPG, quality level and optional progressive mode or size limits.",
    resultTitle: "Compressed JPG",
    runLabel: "Compress JPG",
    howTo: [
      "Select a JPG image.",
      "Set quality (1–100), enable progressive encoding if wanted and optionally cap width/height.",
      "Select Compress JPG and download the measured result, or keep the original if smaller.",
    ],
    limitations: [
      "Low quality values create visible block artifacts.",
      "Re-encoding strips EXIF/GPS unless the original is kept unchanged.",
    ],
    privacy: "JPG compression happens locally; no upload.",
    faqs: [
      {
        q: "What does progressive JPEG do?",
        a: "It stores the image in multiple scans so viewers can show a low-resolution preview while loading. It may not reduce final size.",
      },
      {
        q: "Will dimensions stay the same?",
        a: "Yes unless you set Max width or Max height; those limits scale proportionally only when exceeded.",
      },
    ],
  },
  compress_png: {
    inputTitle: "Compress PNG",
    inputDescription:
      "Choose a PNG to optimize losslessly with optional dimension limits.",
    resultTitle: "Optimized PNG",
    runLabel: "Compress PNG",
    howTo: [
      "Select a PNG file.",
      "Pick an optimization level (1–6) or optional max dimensions.",
      "Select Compress PNG; the original is kept if OxiPNG cannot make it smaller.",
    ],
    limitations: [
      "OxiPNG optimization is lossless and preserves alpha; already optimized PNGs may not shrink.",
      "Setting max dimensions changes pixels and is no longer lossless.",
    ],
    privacy: "PNG optimization runs locally via lazy-loaded OxiPNG WASM.",
    faqs: [
      {
        q: "Does PNG compression reduce quality?",
        a: "No when dimensions are unchanged. OxiPNG recompresses the lossless PNG stream and keeps every pixel identical.",
      },
      {
        q: "Why did PNG not get smaller?",
        a: "The source may already be optimized. The tool keeps the original and reports that no reduction was achieved.",
      },
    ],
  },
  compress_webp: {
    inputTitle: "Compress WebP",
    inputDescription:
      "Choose a WebP image and lower its quality or dimensions.",
    resultTitle: "Compressed WebP",
    runLabel: "Compress WebP",
    howTo: [
      "Select a WebP file.",
      "Set WebP quality and optional maximum width/height.",
      "Select Compress WebP and compare actual before/after sizes.",
    ],
    limitations: [
      "Quality reduction is lossy.",
      "Re-encoding drops EXIF/XMP metadata; the original is kept if no smaller result exists.",
    ],
    privacy: "WebP compression runs locally in your browser.",
    faqs: [
      {
        q: "What quality is good for WebP?",
        a: "75–85 is a solid web balance; lower values shrink further at the cost of detail.",
      },
      {
        q: "Is animation preserved?",
        a: "No. Animated WebP is decoded to its first frame for compression.",
      },
    ],
  },
  compress_avif: {
    inputTitle: "Compress AVIF",
    inputDescription: "Re-encode an AVIF image at lower quality or dimensions.",
    resultTitle: "Compressed AVIF",
    runLabel: "Compress AVIF",
    howTo: [
      "Select an AVIF image.",
      "Set quality and optional dimension limits.",
      "Select Compress AVIF; lazy WASM or Node Skia encodes the result.",
    ],
    limitations: [
      "AVIF encoding can be slow and uses a lazy WASM encoder in browsers.",
      "Animated AVIF uses the first frame only.",
    ],
    privacy: "AVIF decoding/encoding run locally; no upload.",
    faqs: [
      {
        q: "Why is AVIF compression slow?",
        a: "AVIF encoding is computationally heavier than JPEG or WebP, especially the first time the WASM encoder loads.",
      },
      {
        q: "What if the result is bigger?",
        a: "The original file is kept when re-encoding does not reduce size, and the summary reports it.",
      },
    ],
  },
  compress_gif: {
    inputTitle: "Compress animated GIF",
    inputDescription:
      "Choose an animated GIF and reduce palette colors, scale frames or drop frames.",
    resultTitle: "Compressed GIF",
    runLabel: "Compress GIF",
    howTo: [
      "Select a GIF; all frames are decoded locally.",
      "Set colors (2–256), scale percent, frame drop interval or a fixed delay.",
      "Select Compress GIF; verify the animation plays as expected before sharing.",
    ],
    limitations: [
      "GIF is limited to 256 colors; reducing colors or dropping frames is lossy and may visibly change the animation.",
      "If the re-encoded GIF is larger, the original file is kept and reported.",
    ],
    privacy:
      "Every frame is decoded and re-encoded locally with pure JS GIF codecs.",
    faqs: [
      {
        q: "How do I make an animated GIF much smaller?",
        a: "Reduce scale to 50–70%, lower colors to 32–64 and drop frames (e.g. every 2nd frame). Check the motion stays smooth.",
      },
      {
        q: "Does it keep transparency?",
        a: "Yes, transparent pixels are handled with a 1-bit GIF transparent palette index.",
      },
    ],
  },
  image_compress_to_size: {
    inputTitle: "Compress to target size",
    inputDescription:
      "Enter a target size in KB and choose minimum quality, format and whether resizing is allowed.",
    resultTitle: "Target-size result",
    runLabel: "Compress to target size",
    howTo: [
      "Select an image and enter a target size in KB (10 KB to 100 MB).",
      "Set minimum acceptable quality and whether dimension reduction is allowed; choose JPEG, WebP, AVIF or Auto.",
      "Select Compress to target size; review attempts, final quality/dimensions and whether targetMet is true or false.",
    ],
    limitations: [
      "No tool can guarantee an arbitrary byte size without destroying quality. The search is bounded (max 40 iterations) and returns the closest result if the target is unreachable.",
      "Targets below what the minimum quality/dimensions allow report targetMet=false with the closest achievable file.",
    ],
    privacy:
      "All attempts run locally in your browser; no image or metadata is uploaded.",
    faqs: [
      {
        q: "How does target-size compression work?",
        a: "It binary-searches quality at full resolution, then (if allowed) progressively reduces dimensions and searches quality again. Every attempt's size is shown, so you can judge the trade-off.",
      },
      {
        q: "Why did it say targetMet=false?",
        a: "The requested size could not be reached without dropping below minimum quality or minimum dimensions. The closest result is returned and the limitation is explained instead of faking success.",
      },
    ],
  },
  bulk_image_compressor: {
    inputTitle: "Bulk compress images",
    inputDescription:
      "Add up to 20 images and apply one compression setting to all of them.",
    resultTitle: "Compressed ZIP",
    runLabel: "Compress all images",
    howTo: [
      "Drag or choose up to 20 images; reorder them if desired.",
      "Pick output format, quality and optional maximum dimensions.",
      "Select Compress all images; review per-file results and download the ZIP of successful outputs.",
    ],
    limitations: [
      "Files are processed sequentially to bound memory; identical settings apply to every image.",
      "Failed files are listed with errors and skipped; the ZIP only contains successful outputs.",
    ],
    privacy: "All batch files stay in your browser and are never uploaded.",
    faqs: [
      {
        q: "What if one file fails?",
        a: "The batch continues, records the failure in the per-file table and still lets you download the successful results.",
      },
      {
        q: "Can I use different settings per image?",
        a: "Use the single Image Compressor. Batch mode is designed for one consistent setting across many images.",
      },
    ],
  },
  optimize_images_for_web: {
    inputTitle: "Optimize images for web",
    inputDescription:
      "Add up to 20 images, set max dimensions and output format, and get web-ready files.",
    resultTitle: "Web-optimized ZIP",
    runLabel: "Optimize images",
    howTo: [
      "Select the images used on your website.",
      "Set max width/height (default 1920 px), quality and output format (WebP, JPEG or AVIF).",
      "Select Optimize images; download the ZIP with resized, compressed, metadata-free files.",
    ],
    limitations: [
      "Every file is re-encoded; metadata such as EXIF/GPS is stripped and orientation is baked in.",
      "Images already under both limits keep their dimensions; animation is not preserved.",
    ],
    privacy: "All optimization happens locally; files never leave the device.",
    faqs: [
      {
        q: "Which format should I choose?",
        a: "WebP offers broad browser support with excellent savings; AVIF compresses further but takes longer to encode; JPEG is the most compatible fallback.",
      },
      {
        q: "Will this change my image dimensions?",
        a: "Only images larger than the maximum width or height are scaled proportionally down to fit.",
      },
    ],
  },
  progressive_jpeg: {
    inputTitle: "Progressive JPEG converter",
    inputDescription:
      "Choose an image to encode as a genuinely progressive JPEG with MozJPEG.",
    resultTitle: "Progressive JPEG",
    runLabel: "Create progressive JPEG",
    howTo: [
      "Select a JPEG, PNG, WebP, AVIF, TIFF, BMP or GIF image.",
      "Choose quality and optional max dimensions.",
      "Select Create progressive JPEG; the SOF2 progressive marker is verified in the output.",
    ],
    limitations: [
      "Progressive encoding improves perceived loading but may produce a slightly larger or smaller file than baseline.",
      "Transparent inputs are flattened onto the background color.",
    ],
    privacy: "MozJPEG WASM runs locally; images are not uploaded.",
    faqs: [
      {
        q: "How do I know it is really progressive?",
        a: "The encoder uses MozJPEG progressive mode and the tool inspects the output for the SOF2 marker, reporting verifiedProgressive=true.",
      },
      {
        q: "Is progressive JPEG smaller?",
        a: "Not necessarily. It mainly helps images appear sooner on slow connections.",
      },
    ],
  },
  image_resizer: {
    inputTitle: "Resize an image",
    inputDescription:
      "Choose an image and enter width, height or scale; choose a fit mode.",
    resultTitle: "Resized image",
    runLabel: "Resize image",
    howTo: [
      "Select an image file.",
      "Enter width, height or scale, and choose stretch, contain or cover fit.",
      "Select Resize image, check the result dimensions and download.",
    ],
    limitations: [
      "Upscaling interpolates pixels and cannot add real detail.",
      "Contain leaves transparent padding when aspect ratios differ; JPEG flattens that padding with the background color.",
    ],
    privacy: "Resizing runs locally in your browser via Lanczos3 resampling.",
    faqs: [
      {
        q: "What is the difference between contain and cover?",
        a: "Contain fits the whole image inside the target dimensions and pads the rest; cover fills the target and crops overflow; stretch changes width and height independently.",
      },
      {
        q: "What happens if I enter only width?",
        a: "Height is calculated automatically to preserve the original aspect ratio.",
      },
    ],
  },
  bulk_image_resizer: {
    inputTitle: "Bulk resize images",
    inputDescription:
      "Add up to 20 images and resize all of them with shared dimensions and fit settings.",
    resultTitle: "Resized ZIP",
    runLabel: "Resize all images",
    howTo: [
      "Choose or drop up to 20 images.",
      "Enter width, height or scale, choose fit and output format.",
      "Select Resize all images and download the ZIP with per-file results.",
    ],
    limitations: [
      "One shared setting applies to all images; failed files are reported and skipped.",
      "Very large batches are processed sequentially to keep memory bounded.",
    ],
    privacy: "Every image is processed locally and never uploaded.",
    faqs: [
      {
        q: "What is the fastest way to make all images the same width?",
        a: "Enter the width, leave height at 0 and use stretch or contain; every image gets that width with height scaled proportionally.",
      },
      {
        q: "Can I resize images to different sizes?",
        a: "Use the single Image Resizer for individual sizes; bulk mode applies one shared configuration.",
      },
    ],
  },
  image_cropper: {
    inputTitle: "Crop an image",
    inputDescription:
      "Choose an image and drag the crop rectangle or enter exact pixel coordinates.",
    resultTitle: "Cropped image",
    runLabel: "Crop image",
    howTo: [
      "Select an image; the visual crop rectangle starts on the full image.",
      "Drag the rectangle or its corners, or type exact x, y, width and height values.",
      "Select Crop image and download the cropped result.",
    ],
    limitations: [
      "Pixels outside the crop rectangle are permanently discarded in the output.",
      "Crop coordinates refer to the visually oriented image (EXIF rotation applied).",
    ],
    privacy: "Cropping happens locally; no part of the image is uploaded.",
    faqs: [
      {
        q: "How does the crop box match what I see?",
        a: "The preview and crop overlay use the decoded, orientation-corrected image, and the exported pixels use the same coordinates.",
      },
      {
        q: "Can I undo a crop after exporting?",
        a: "The original file is unchanged on your device, but the exported crop no longer contains the removed pixels.",
      },
    ],
  },
  circle_crop: {
    inputTitle: "Circle crop",
    inputDescription:
      "Choose an image and set a circle diameter and outside color.",
    resultTitle: "Circular image",
    runLabel: "Create circle crop",
    howTo: [
      "Select an image; the largest centered square is cropped automatically.",
      "Set a diameter (0 = largest square) and keep transparent or choose an outside color.",
      "Select Create circle crop and download the anti-aliased circular PNG.",
    ],
    limitations: [
      "Side areas outside the centered square are removed before masking.",
      "Transparency requires PNG/WebP; choosing a solid color outputs an opaque PNG.",
    ],
    privacy: "Circle cropping happens locally on your device.",
    faqs: [
      {
        q: "Are the circle edges jagged?",
        a: "No. Edges are anti-aliased with 4×4 supersampling for smooth transparency.",
      },
      {
        q: "Can I reposition the circle?",
        a: "This tool center-crops; use Circle Crop for a quick avatar or Profile Picture Maker for zoom and offset controls.",
      },
    ],
  },
  image_rotate: {
    inputTitle: "Rotate image",
    inputDescription:
      "Choose an image and rotate it 90°, 180° or 270° clockwise.",
    resultTitle: "Rotated image",
    runLabel: "Rotate image",
    howTo: [
      "Select an image file.",
      "Choose 90°, 180° or 270° clockwise rotation.",
      "Select Rotate image and download the result.",
    ],
    limitations: [
      "Rotation is limited to exact 90° increments in this tool; arbitrary-angle rotation is not offered.",
      "Width and height swap for 90° and 270° rotations.",
    ],
    privacy: "Rotation is a local pixel remap; nothing is uploaded.",
    faqs: [
      {
        q: "Is rotation lossless?",
        a: "Pixels are rearranged without interpolation. PNG output is lossless; JPEG/WebP re-encoding applies their normal compression.",
      },
      {
        q: "What about EXIF orientation?",
        a: "EXIF orientation is applied first, then your selected rotation, and the output has orientation baked in.",
      },
    ],
  },
  image_flip: {
    inputTitle: "Flip image",
    inputDescription:
      "Choose an image and mirror it horizontally or vertically.",
    resultTitle: "Flipped image",
    runLabel: "Flip image",
    howTo: [
      "Select an image file.",
      "Choose horizontal or vertical flip.",
      "Select Flip image, review the preview and download.",
    ],
    limitations: [
      "Flips are exact pixel mirrors; no perspective correction is applied.",
      "Text inside the image will be mirrored if it is flipped horizontally.",
    ],
    privacy: "Flipping runs locally and never uploads your image.",
    faqs: [
      {
        q: "Is flipping the same as rotating 180°?",
        a: "No. A horizontal or vertical flip mirrors one axis; rotating 180° mirrors both axes.",
      },
      {
        q: "Does it change dimensions?",
        a: "No. Width and height stay the same.",
      },
    ],
  },
  image_aspect_ratio: {
    inputTitle: "Change aspect ratio",
    inputDescription:
      "Choose a ratio and decide whether to crop edges or pad with background.",
    resultTitle: "Reframed image",
    runLabel: "Change aspect ratio",
    howTo: [
      "Select an image.",
      "Pick a preset ratio (1:1, 4:3, 3:2, 16:9, 9:16, 4:5, 2:3, 3:4 or custom).",
      "Choose Crop or Pad, set background color if padding, then run and download.",
    ],
    limitations: [
      "Crop center-crops and discards content outside the new ratio.",
      "Pad adds space around the image; it does not stretch the photo.",
    ],
    privacy: "Everything runs locally in your browser.",
    faqs: [
      {
        q: "Should I crop or pad?",
        a: "Use crop when subjects fit near the center and you want full-bleed edges; use pad when you must keep the entire image visible for a fixed frame.",
      },
      {
        q: "What does custom ratio do?",
        a: "Enter any positive width:height values (for example 5 and 4) for ratios not in the preset list.",
      },
    ],
  },
  image_resize_percentage: {
    inputTitle: "Resize by percentage",
    inputDescription: "Choose an image and a scale percentage from 1% to 800%.",
    resultTitle: "Scaled image",
    runLabel: "Scale image",
    howTo: [
      "Select an image file.",
      "Enter the percentage (50% halves dimensions; 200% doubles them).",
      "Select Scale image and download the resized result.",
    ],
    limitations: [
      "Upscaling above 100% interpolates pixels and cannot invent real detail.",
      "Output exceeding 12,000 px per side or 16 MP is rejected.",
    ],
    privacy: "Scaling runs locally; files are not uploaded.",
    faqs: [
      {
        q: "How are the new dimensions calculated?",
        a: "Width and height are each multiplied by percent ÷ 100 and rounded to the nearest pixel, preserving aspect ratio.",
      },
      {
        q: "What is the difference from the Image Resizer?",
        a: "This tool always scales both dimensions by the same percentage; the Resizer accepts explicit width/height and fit modes.",
      },
    ],
  },
  image_physical_size: {
    inputTitle: "Resize by physical dimensions",
    inputDescription:
      "Enter physical width/height, choose a unit and DPI, and set fit/format.",
    resultTitle: "Print-sized image",
    runLabel: "Create physical-size image",
    howTo: [
      "Select an image file.",
      "Enter width and height in cm, mm or inches and choose DPI (72–600).",
      "Select Create physical-size image; pixels are computed from size × DPI and DPI metadata is written.",
    ],
    limitations: [
      "This changes pixel dimensions and DPI metadata together; it does not magically add print detail when upscaling.",
      "DPI metadata is applied to PNG/JPEG; WebP has no standard DPI field here.",
    ],
    privacy: "All resizing and metadata writing happen locally.",
    faqs: [
      {
        q: "How many pixels is 4×6 cm at 300 DPI?",
        a: "4 cm ÷ 2.54 × 300 ≈ 472 px wide and 6 cm ÷ 2.54 × 300 ≈ 709 px high.",
      },
      {
        q: "What is the difference between physical size and DPI Changer?",
        a: "This tool resamples pixels for the print size. The DPI Changer only edits print-density metadata without changing pixel dimensions.",
      },
    ],
  },
  add_padding: {
    inputTitle: "Add padding",
    inputDescription:
      "Choose an image and set padding on each side plus a fill color.",
    resultTitle: "Padded image",
    runLabel: "Add padding",
    howTo: [
      "Select an image file.",
      "Set top, right, bottom and left padding in pixels; choose a color or transparent.",
      "Select Add padding and download the framed result.",
    ],
    limitations: [
      "Transparent padding requires PNG or WebP; JPEG needs a solid color.",
      "Very large padding can exceed the 12,000 px / 16 MP limits.",
    ],
    privacy: "Padding is applied locally without uploading.",
    faqs: [
      {
        q: "How do I add a plain white border?",
        a: "Set equal padding values and choose #ffffff as the background color. For a drawn border line inside/outside the image use Add Border instead.",
      },
      {
        q: "Can padding be transparent?",
        a: "Yes. Enter 'transparent' as the background and export PNG or WebP.",
      },
    ],
  },
  extend_image_canvas: {
    inputTitle: "Extend image canvas",
    inputDescription:
      "Enter a larger canvas size, choose where the image sits and a fill color.",
    resultTitle: "Extended canvas",
    runLabel: "Extend canvas",
    howTo: [
      "Select an image file.",
      "Enter new width/height (must be at least the image size), choose a 9-point anchor and fill.",
      "Select Extend canvas; the image stays unscaled and the extra space is filled.",
    ],
    limitations: [
      "The new canvas must be at least as large as the image; use Crop or Resize to make it smaller.",
      "The original image is not stretched or moved beyond the selected anchor.",
    ],
    privacy: "Canvas extension runs locally in your browser.",
    faqs: [
      {
        q: "How is this different from Add Padding?",
        a: "Add Padding adds fixed pixels per side around the image; Extend Canvas lets you set absolute canvas dimensions and anchor the original in any of nine positions.",
      },
      {
        q: "Can I place the image with a custom offset?",
        a: "Choose an anchor such as top-left, center or bottom-right; the image is placed flush or centered accordingly.",
      },
    ],
  },
  image_dpi: {
    inputTitle: "Change DPI metadata",
    inputDescription:
      "Choose a PNG or JPG and enter the new print DPI (1–2400).",
    resultTitle: "DPI-updated image",
    runLabel: "Update DPI metadata",
    howTo: [
      "Select a PNG or JPEG image.",
      "Enter the target DPI (for example 300 for print).",
      "Select Update DPI metadata; pixel data stays unchanged while density metadata is rewritten.",
    ],
    limitations: [
      "Changing DPI changes the printed physical size, not pixel dimensions or image detail.",
      "PNG (pHYs) and JPEG (JFIF) are supported; WebP/GIF/BMP do not have a standard DPI field in this tool and return an error.",
    ],
    privacy: "Metadata rewriting runs locally; pixels never leave the device.",
    faqs: [
      {
        q: "Will 300 DPI make my image sharper?",
        a: "No. Pixel dimensions stay the same. 300 DPI only tells printers/software that the existing pixels should print at a specific physical size.",
      },
      {
        q: "Are the image pixels recompressed?",
        a: "No. Only the container metadata (PNG pHYs chunk or JPEG JFIF APP0 density) is updated, leaving image data intact.",
      },
    ],
  },
};
