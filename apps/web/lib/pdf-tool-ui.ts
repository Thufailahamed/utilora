import type { ToolUiConfig } from "./tool-ui";

const pageSizeLabels = {
  a4: "A4 (210 × 297 mm)",
  a3: "A3 (297 × 420 mm)",
  a5: "A5 (148 × 210 mm)",
  a6: "A6 (105 × 148 mm)",
  letter: "US Letter (8.5 × 11 in)",
  legal: "US Legal (8.5 × 14 in)",
  tabloid: "Tabloid (11 × 17 in)",
  custom: "Custom dimensions",
};

const orientationLabels = {
  auto: "Auto (match content)",
  portrait: "Portrait",
  landscape: "Landscape",
};

const fitLabels = {
  contain: "Contain (fit, keep aspect ratio)",
  cover: "Cover (fill page, may crop)",
  stretch: "Stretch (fill box)",
};

const alignLabels = {
  center: "Center",
  "top-left": "Top left",
  top: "Top center",
  "top-right": "Top right",
  left: "Middle left",
  right: "Middle right",
  "bottom-left": "Bottom left",
  bottom: "Bottom center",
  "bottom-right": "Bottom right",
};

const positionLabels = {
  ...alignLabels,
  tile: "Tiled / repeated",
};

const fontLabels = {
  helvetica: "Helvetica",
  "helvetica-bold": "Helvetica Bold",
  "helvetica-italic": "Helvetica Italic",
  times: "Times Roman",
  "times-bold": "Times Roman Bold",
  "times-italic": "Times Roman Italic",
  courier: "Courier",
  "courier-bold": "Courier Bold",
};

const yesNoLabels = { no: "No", yes: "Yes" };
const splitModeLabels = {
  ranges: "Custom ranges / groups (separate with ;)",
  individual: "Every page separately",
  fixed: "Fixed number of pages per file",
  "odd-even": "Odd and even pages",
  selected: "Selected pages and the rest",
};
const pdfPrivacy =
  "Processing runs locally in your browser using PDF.js, pdf-lib and local WASM/JavaScript engines. Your document is not uploaded and temporary results expire automatically.";

function config(
  value: Omit<
    ToolUiConfig,
    "layout" | "examples" | "fieldUi" | "optionLabels"
  > &
    Partial<
      Pick<ToolUiConfig, "layout" | "examples" | "fieldUi" | "optionLabels">
    >,
): ToolUiConfig {
  return {
    layout: "file",
    examples: [],
    ...value,
    fieldUi: value.fieldUi ?? {},
    optionLabels: value.optionLabels ?? {},
  };
}

export const pdfToolUi: Record<string, ToolUiConfig> = {
  pdf_inspector: config({
    inputTitle: "Inspect a PDF",
    inputDescription:
      "Choose a PDF to inspect its version, metadata, page geometry, forms, annotations, fonts, images, signatures and attachments.",
    resultTitle: "PDF information",
    runLabel: "Inspect PDF",
    modeFields: [],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB. Encrypted PDFs are reported without decrypting.",
      },
    },
    howTo: [
      "Choose a PDF file or drop it into the file area.",
      "Select Inspect PDF to read metadata, page sizes, version, forms, annotations, fonts, images and attachments.",
      "Review the structured report or copy it for documentation.",
    ],
    limitations: [
      "Encrypted PDFs are reported as encrypted; their metadata stays unreadable until unlocked with the authorized password.",
      "Inspection reads structure only: it never executes JavaScript, renders pages or opens attachments.",
      "Font embedding and image counts are derived from page resource dictionaries; unused resources may still be listed.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Does the inspector upload my PDF?",
        a: "No. The file is parsed in browser memory and discarded when you leave the page or temporary files expire.",
      },
      {
        q: "Why can't I see metadata for a password-protected PDF?",
        a: "Encrypted metadata cannot be read without the password. Use Unlock PDF with the authorized password first; ZappyKit never bypasses access controls.",
      },
    ],
  }),
  pdf_page_extractor: config({
    inputTitle: "Extract PDF pages",
    inputDescription:
      "Pick pages in the visual organizer, or type page numbers and ranges to copy into a new PDF.",
    resultTitle: "Extracted PDF",
    runLabel: "Extract pages",
    modeFields: [],
    visual: "pdf-organizer",
    hideFields: ["plan"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: {
        hint: "Examples: 1, 3-5, last. The organizer overrides this field when you select pages.",
        singleLine: true,
      },
    },
    howTo: [
      "Choose the source PDF.",
      "Click the pages to keep, or type them, such as 1, 3-5.",
      "Select Extract pages, then preview or download the new PDF.",
    ],
    limitations: [
      "Pages keep their original order. To change it, use Organize PDF.",
      "Encrypted PDFs are rejected; interactive forms may not carry across extraction.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Does extracting pages reduce quality?",
        a: "Pages are copied structurally into a new PDF, so text, vectors and images stay sharp without rasterizing.",
      },
      {
        q: "Can I send the extracted PDF to another tool?",
        a: "Yes. After processing, open the result in a compatible ZappyKit tool through a local temporary transfer without re-uploading.",
      },
    ],
  }),
  pdf_page_rotator: config({
    inputTitle: "Rotate PDF pages",
    inputDescription:
      "Choose the pages to rotate and a clockwise angle, or rotate individual pages in the visual organizer.",
    resultTitle: "Rotated PDF",
    runLabel: "Rotate pages",
    modeFields: ["degrees"],
    visual: "pdf-organizer",
    hideFields: ["plan"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: {
        hint: "Examples: all, 1, 2-4, last. Organizer rotations override this field.",
        singleLine: true,
      },
    },
    optionLabels: {
      degrees: {
        "90": "90° clockwise",
        "180": "180°",
        "270": "270° clockwise",
      },
    },
    howTo: [
      "Choose the source PDF.",
      "Click a page to turn it, or turn all pages at once.",
      "Select Rotate pages and preview or download the result.",
    ],
    limitations: [
      "Rotation updates each page's /Rotate attribute without rasterizing content.",
      "Encrypted PDFs are rejected.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I rotate only one page?",
        a: "Yes. Enter a page such as 2, a range such as 2-4, or rotate a single thumbnail in the organizer.",
      },
      {
        q: "Do repeated rotations add up?",
        a: "Yes. Rotations accumulate modulo 360 degrees per page.",
      },
    ],
  }),
  pdf_merge: config({
    inputTitle: "Merge PDF files",
    inputDescription:
      "Add two or more PDFs, put them in order, and optionally rearrange individual pages in the organizer.",
    resultTitle: "Merged PDF",
    runLabel: "Merge PDFs",
    modeFields: [],
    visual: "pdf-organizer",
    hideFields: ["plan"],
    fieldUi: {
      files: {
        hint: "Add 2–30 PDFs. Use the arrows to change document order.",
      },
      outputName: {
        hint: "Optional output filename, for example combined-report.",
        singleLine: true,
      },
    },
    howTo: [
      "Add two or more PDF files and arrange their order.",
      "Drag pages into order. Turn, copy or remove any of them.",
      "Select Merge PDFs to download one combined document.",
    ],
    limitations: [
      "Encrypted or corrupted inputs are rejected. Mixed page sizes and orientations are preserved.",
      "Bookmarks, tags, forms and metadata from secondary documents may not be preserved; the first document's metadata is kept.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I merge PDFs with different page sizes?",
        a: "Yes. Every page keeps its original dimensions and orientation in the merged file.",
      },
      {
        q: "How many PDFs can I combine?",
        a: "Up to 30 documents and 500 total pages per merge, within the 16 MB per-file limit.",
      },
    ],
  }),
  pdf_split: config({
    inputTitle: "Split a PDF",
    inputDescription:
      "Choose a split method. Select pages in the organizer for 'Selected pages' mode, or enter ranges and options below.",
    resultTitle: "Split output",
    runLabel: "Split PDF",
    modeFields: ["mode"],
    visual: "pdf-organizer",
    hideFields: ["selectedPages"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      ranges: {
        hint: "Separate output groups with ; — for example 1-3;4-6;7",
        singleLine: true,
      },
      interval: { hint: "Used when method is Fixed pages per file." },
      filenamePattern: {
        hint: "Use {index}, {pages} and {name}, for example part-{index}.",
        singleLine: true,
      },
    },
    optionLabels: { mode: splitModeLabels },
    howTo: [
      "Choose the PDF and a split method.",
      "Click between pages to cut, or split by page count, by your own selection, or into odd and even pages.",
      "Select Split PDF. One output downloads as PDF; multiple outputs download as a ZIP.",
    ],
    limitations: [
      "Overlapping ranges intentionally duplicate pages in each output group; invalid or out-of-range page numbers stop the split with an error.",
      "Pages omitted from custom ranges are reported as uncovered pages rather than silently included.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "How do I split a PDF into single pages?",
        a: "Choose Every page separately. Each page becomes its own PDF inside a ZIP archive.",
      },
      {
        q: "Can I split odd and even pages?",
        a: "Yes. Choose Odd and even pages to create up to two PDFs, one for odd pages and one for even pages.",
      },
    ],
  }),
  pdf_delete_pages: config({
    inputTitle: "Delete PDF pages",
    inputDescription:
      "Choose pages to remove by number, or delete pages directly in the visual organizer.",
    resultTitle: "Updated PDF",
    runLabel: "Delete pages",
    modeFields: [],
    visual: "pdf-organizer",
    hideFields: ["plan"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: {
        hint: "Examples: 1,3, 2-4. At least one page must remain.",
        singleLine: true,
      },
    },
    howTo: [
      "Choose the PDF.",
      "Click the pages to remove, or type their numbers.",
      "Select Delete pages to download the shortened PDF.",
    ],
    limitations: [
      "A PDF must keep at least one page.",
      "Page deletion is structural; encrypted PDFs are rejected.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I delete several ranges?",
        a: "Yes. Combine pages and ranges separated by commas, for example 1,3-5,8.",
      },
      {
        q: "Why is my delete button disabled after removing every page?",
        a: "The organizer prevents exporting an empty document. Keep at least one page.",
      },
    ],
  }),
  pdf_reorder_pages: config({
    inputTitle: "Reorder PDF pages",
    inputDescription:
      "Drag page thumbnails into a new order, or type the complete page order below.",
    resultTitle: "Reordered PDF",
    runLabel: "Reorder pages",
    modeFields: [],
    visual: "pdf-organizer",
    hideFields: ["plan"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      order: {
        hint: "List every page once, for example 3,1,2. The organizer overrides this field.",
        singleLine: true,
      },
    },
    howTo: [
      "Choose the PDF.",
      "Drag pages, or select them and use the arrow buttons.",
      "Select Reorder pages to export the document in the new order.",
    ],
    limitations: [
      "To repeat pages, use Duplicate PDF pages.",
      "Encrypted PDFs are rejected.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I reorder pages with a keyboard?",
        a: "Yes. Every thumbnail has Move earlier and Move later buttons, and the range/select controls work with a keyboard.",
      },
      {
        q: "What happens to rotated pages?",
        a: "Existing page rotation is preserved; you can also add rotation in Rotate PDF or Organize PDF.",
      },
    ],
  }),
  pdf_reverse_pages: config({
    inputTitle: "Reverse PDF page order",
    inputDescription:
      "Choose a PDF to flip its page sequence so the last page becomes first.",
    resultTitle: "Reversed PDF",
    runLabel: "Reverse pages",
    modeFields: [],
    fieldUi: { bytes: { hint: "PDF up to 16 MB." } },
    howTo: [
      "Choose the PDF file.",
      "Select Reverse pages.",
      "Preview the result and download the reversed document.",
    ],
    limitations: [
      "Reverses top-level page order only; bookmarks, outlines and page labels are not rewritten.",
      "At least two pages are needed for a visible change.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Does reversing pages rotate them?",
        a: "No. Page content, size and rotation stay unchanged; only the order of pages is reversed.",
      },
      {
        q: "Can I reverse only some pages?",
        a: "Use Organize PDF or Extract PDF pages plus Merge PDF to rearrange subsets.",
      },
    ],
  }),
  pdf_duplicate_pages: config({
    inputTitle: "Duplicate PDF pages",
    inputDescription:
      "Choose pages to duplicate, how many copies to add and where copies are placed.",
    resultTitle: "PDF with duplicates",
    runLabel: "Duplicate pages",
    modeFields: ["placement"],
    visual: "pdf-organizer",
    hideFields: ["plan"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: {
        hint: "Examples: 1, 3-5. The organizer overrides this field.",
        singleLine: true,
      },
      copies: { hint: "Add 1–5 extra copies per selected page." },
    },
    optionLabels: {
      placement: {
        after: "After each original page",
        end: "At the end of the document",
      },
    },
    howTo: [
      "Choose the PDF and the pages to duplicate.",
      "Set copies per page and whether copies go after originals or at the end.",
      "Select Duplicate pages to download the result.",
    ],
    limitations: [
      "The output cannot exceed 500 pages.",
      "Duplicated pages are independent copies; form fields shared across copies may behave unexpectedly.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I duplicate a page several times?",
        a: "Yes. Set copies to 1–5, or duplicate the same page again in a later run.",
      },
      {
        q: "Where do copies appear?",
        a: "By default each copy is inserted immediately after its original; choose End to append all copies.",
      },
    ],
  }),
  pdf_insert_pages: config({
    inputTitle: "Insert pages into a PDF",
    inputDescription:
      "Select the base PDF first and, optionally, a second PDF whose pages you want to insert. You can also add blank pages.",
    resultTitle: "PDF with inserted pages",
    runLabel: "Insert pages",
    modeFields: [],
    visual: "pdf-organizer",
    hideFields: ["basePlan"],
    fieldUi: {
      files: {
        hint: "First file = base PDF. Second file (optional) = PDF to insert. Max 2 files.",
      },
      pages: {
        hint: "Pages from the second PDF, for example 1-2 or all.",
        singleLine: true,
      },
      afterPage: {
        hint: "Insert after this base page; 0 inserts at the beginning.",
      },
      blankPages: { hint: "Add blank pages with the base page size." },
    },
    howTo: [
      "Add the base PDF and optionally the PDF whose pages you want to insert.",
      "Choose which pages to insert, the position and any blank pages.",
      "Select Insert pages to download the combined PDF.",
    ],
    limitations: [
      "Insert position refers to the base page order after any organizer changes.",
      "Inserted blank pages use the size of the adjacent base page unless the base is empty.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "How do I add a blank page to a PDF?",
        a: "Choose an after-page position, set Blank pages to 1 (or more) and leave the second PDF out.",
      },
      {
        q: "Can I insert pages at the start?",
        a: "Yes. Set Insert after page to 0.",
      },
    ],
  }),
  pdf_crop: config({
    inputTitle: "Crop PDF margins",
    inputDescription:
      "Set the margins to trim from page edges in PDF points (72 pt = 1 inch) for selected pages.",
    resultTitle: "Cropped PDF",
    runLabel: "Crop PDF",
    modeFields: [],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: { hint: "Examples: all, 1, 2-4.", singleLine: true },
      top: { hint: "Points to remove from the top edge." },
      right: { hint: "Points to remove from the right edge." },
      bottom: { hint: "Points to remove from the bottom edge." },
      left: { hint: "Points to remove from the left edge." },
    },
    howTo: [
      "Choose the PDF and pages to crop.",
      "Drag the edges of the frame, or enter the amount to cut from each side in points.",
      "Select Crop PDF and check the cropped result preview.",
    ],
    limitations: [
      "Cropping changes the visible page boundary (CropBox); hidden content outside it still exists in the file. Use Redact PDF or rasterized compression if content must be destroyed.",
      "Margins must leave a positive visible page area.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Does cropping permanently remove content outside the crop?",
        a: "No. Cropping page boundaries hides content from view but does not erase it. Use Redact PDF for permanent removal.",
      },
      {
        q: "How many points are in an inch?",
        a: "72 PDF points equal one inch, so a 0.5 inch margin is 36 points.",
      },
    ],
  }),
  pdf_resize: config({
    inputTitle: "Resize PDF pages",
    inputDescription:
      "Choose a standard or custom page size and decide whether to scale page content or only change page boundaries.",
    resultTitle: "Resized PDF",
    runLabel: "Resize pages",
    modeFields: ["size", "orientation", "mode"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: { hint: "Examples: all, 1, 2-4.", singleLine: true },
      width: {
        hint: "Custom page width in points (used when size is Custom).",
      },
      height: {
        hint: "Custom page height in points (used when size is Custom).",
      },
      margins: { hint: "Optional margin kept around scaled content." },
    },
    optionLabels: {
      size: pageSizeLabels,
      orientation: orientationLabels,
      mode: {
        scale: "Scale content proportionally (recommended)",
        stretch: "Stretch content to fill",
        boundaries: "Change page boundaries only (do not scale content)",
      },
    },
    howTo: [
      "Choose the PDF and pages to resize.",
      "Pick a page size, orientation and resize mode; use Custom for arbitrary dimensions.",
      "Select Resize pages to preview and download the resized document.",
    ],
    limitations: [
      "Scale and stretch modes rebuild pages with embedded page content; interactive forms, links and annotations may not survive.",
      "Boundaries mode keeps original content size, so content can be clipped or leave white space.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "What is the difference between scaling content and changing boundaries?",
        a: "Scaling resizes the page content to fit the new dimensions. Changing boundaries only redefines the page box while content keeps its original size.",
      },
      {
        q: "Which sizes are supported?",
        a: "A3, A4, A5, A6, US Letter, US Legal, Tabloid and custom dimensions up to 14,400 points.",
      },
    ],
  }),
  pdf_organize: config({
    inputTitle: "Organize PDF pages",
    inputDescription:
      "Drag to reorder pages, rotate, duplicate or delete them, then export one organized PDF.",
    resultTitle: "Organized PDF",
    runLabel: "Export organized PDF",
    modeFields: [],
    visual: "pdf-organizer",
    hideFields: ["plan"],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB. All changes happen in the visual organizer.",
      },
    },
    howTo: [
      "Choose the PDF to organize.",
      "Drag pages to move them. Select pages to turn, copy or remove them, with undo and redo.",
      "Select Export organized PDF to download the finalized document.",
    ],
    limitations: [
      "The organizer works on one source document at a time; use Merge PDF for multiple documents.",
      "All changes are temporary until you export; Reset restores the original page state.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I undo a mistake?",
        a: "Yes. The organizer includes Undo and Redo for reorder, rotate, delete and duplicate actions.",
      },
      {
        q: "Does organizing flatten or rasterize pages?",
        a: "No. Pages are copied structurally into a new PDF, so quality and text stay intact.",
      },
    ],
  }),
  pdf_jpg_to_pdf: config({
    inputTitle: "Convert JPG to PDF",
    inputDescription:
      "Choose a JPG or JPEG image and configure page size, fit, margins and quality.",
    resultTitle: "PDF from JPG",
    runLabel: "Convert JPG to PDF",
    modeFields: ["pageSize", "orientation", "fit"],
    fieldUi: {
      bytes: {
        hint: "JPG/JPEG up to 16 MB. EXIF orientation is applied correctly.",
      },
      margin: { hint: "Margin around the image in points." },
      quality: { hint: "JPEG re-encode quality (1–100)." },
      width: { hint: "Custom width in points (Custom page size only)." },
      height: { hint: "Custom height in points (Custom page size only)." },
      background: {
        hint: "Hex color or 'transparent' for PNG-like backgrounds.",
      },
      outputName: { hint: "Optional output filename.", singleLine: true },
    },
    optionLabels: {
      pageSize: pageSizeLabels,
      orientation: orientationLabels,
      fit: fitLabels,
      align: alignLabels,
    },
    howTo: [
      "Choose a JPG image from your device.",
      "Pick a page size, orientation, fit mode and margins.",
      "Select Convert JPG to PDF and download the generated PDF.",
    ],
    limitations: [
      "JPEG images are decoded to respect EXIF orientation, then re-encoded at the selected quality.",
      "HEIC images are not supported by this tool.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Will my phone photo appear sideways?",
        a: "No. EXIF orientation metadata is applied when the JPEG is decoded, so portrait photos stay upright.",
      },
      {
        q: "Can I add multiple JPGs to one PDF?",
        a: "Yes. Use Images to PDF to combine several images in one document.",
      },
    ],
  }),
  pdf_png_to_pdf: config({
    inputTitle: "Convert PNG to PDF",
    inputDescription:
      "Choose a PNG image and configure page size, fit, margins and background.",
    resultTitle: "PDF from PNG",
    runLabel: "Convert PNG to PDF",
    modeFields: ["pageSize", "orientation", "fit"],
    fieldUi: {
      bytes: {
        hint: "PNG up to 16 MB. Transparency is preserved when background is 'transparent'.",
      },
      margin: { hint: "Margin around the image in points." },
      quality: { hint: "Quality used if transparency is flattened to JPEG." },
      width: { hint: "Custom width in points." },
      height: { hint: "Custom height in points." },
      background: { hint: "Hex color or 'transparent'." },
      outputName: { hint: "Optional output filename.", singleLine: true },
    },
    optionLabels: {
      pageSize: pageSizeLabels,
      orientation: orientationLabels,
      fit: fitLabels,
      align: alignLabels,
    },
    howTo: [
      "Choose a PNG image.",
      "Pick the page size, orientation, fit and background.",
      "Select Convert PNG to PDF and download the PDF.",
    ],
    limitations: [
      "PNG transparency stays transparent only when background is set to 'transparent' and fit modes allow it.",
      "Very large PNGs near the 16 MP image limit are rejected with a clear error.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Will my transparent PNG keep its transparency?",
        a: "Yes, set Background color to 'transparent'. Otherwise the transparent areas are filled with the chosen color.",
      },
      {
        q: "Do PNGs lose quality?",
        a: "PNGs are embedded losslessly; only the optional background flattening can use JPEG quality.",
      },
    ],
  }),
  pdf_webp_to_pdf: config({
    inputTitle: "Convert WebP to PDF",
    inputDescription:
      "Choose a WebP image and configure page size, fit, margins and quality.",
    resultTitle: "PDF from WebP",
    runLabel: "Convert WebP to PDF",
    modeFields: ["pageSize", "orientation", "fit"],
    fieldUi: {
      bytes: { hint: "WebP up to 16 MB. Decoded locally with Canvas or Skia." },
      margin: { hint: "Margin around the image in points." },
      quality: { hint: "JPEG quality when converting to an opaque PDF image." },
      background: { hint: "Hex color or 'transparent'." },
      outputName: { hint: "Optional output filename.", singleLine: true },
    },
    optionLabels: {
      pageSize: pageSizeLabels,
      orientation: orientationLabels,
      fit: fitLabels,
      align: alignLabels,
    },
    howTo: [
      "Choose a WebP image.",
      "Pick a page size, orientation, fit and background.",
      "Select Convert WebP to PDF and download the PDF.",
    ],
    limitations: [
      "WebP is decoded to PNG/JPEG before embedding; animated WebP files use the first frame.",
      "Cloudflare Workers cannot decode WebP; browser and Node/CLI execution are supported.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Does WebP to PDF work in my browser?",
        a: "Yes. Modern desktop and mobile browsers decode WebP locally with Canvas.",
      },
      {
        q: "Are WebP animations preserved?",
        a: "No. PDF pages are static, so only the first frame of an animated WebP is used.",
      },
    ],
  }),
  pdf_tiff_to_pdf: config({
    inputTitle: "Convert TIFF to PDF",
    inputDescription:
      "Convert single-page or multi-page TIFF scans into PDF pages with layout controls.",
    resultTitle: "PDF from TIFF",
    runLabel: "Convert TIFF to PDF",
    modeFields: ["pageSize", "orientation", "fit"],
    fieldUi: {
      bytes: { hint: "TIFF/TIF up to 16 MB and up to 50 pages." },
      margin: { hint: "Margin around each TIFF page." },
      quality: { hint: "Embedded JPEG quality for opaque TIFF pages." },
      outputName: { hint: "Optional output filename.", singleLine: true },
    },
    optionLabels: {
      pageSize: pageSizeLabels,
      orientation: orientationLabels,
      fit: fitLabels,
      align: alignLabels,
    },
    howTo: [
      "Choose a TIFF file (multi-page scans are supported).",
      "Pick page size, orientation and fit.",
      "Select Convert TIFF to PDF and download the PDF.",
    ],
    limitations: [
      "TIFF decoding uses UTIF; unusual compressed or CMYK TIFF variants may be rejected.",
      "Each TIFF page becomes its own PDF page, up to 50 pages per file.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Are multi-page TIFF scans supported?",
        a: "Yes. Every page in the TIFF becomes a page in the generated PDF, in order.",
      },
      {
        q: "Is my scan uploaded?",
        a: "No. TIFF decoding and PDF creation happen locally in your browser.",
      },
    ],
  }),
  pdf_svg_to_pdf: config({
    inputTitle: "Convert SVG to PDF",
    inputDescription:
      "Choose a sanitized SVG vector graphic to embed into a PDF page.",
    resultTitle: "PDF from SVG",
    runLabel: "Convert SVG to PDF",
    modeFields: ["pageSize", "orientation", "fit"],
    fieldUi: {
      bytes: {
        hint: "SVG up to 2 MB. Scripts, event handlers and external resources are blocked.",
      },
      margin: { hint: "Margin around the vector artwork." },
      background: { hint: "Page background color or 'transparent'." },
      outputName: { hint: "Optional output filename.", singleLine: true },
    },
    optionLabels: {
      pageSize: pageSizeLabels,
      orientation: orientationLabels,
      fit: fitLabels,
      align: alignLabels,
    },
    howTo: [
      "Choose an SVG file.",
      "Pick a page size, fit and background.",
      "Select Convert SVG to PDF. Vectors stay sharp in the PDF.",
    ],
    limitations: [
      "Scripts, event attributes, foreignObject, DOCTYPE/ENTITY declarations, CSS url()/@import and external href resources are rejected.",
      "Complex SVG filters, animations and CSS-only styling may not render identically to a browser.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Is it safe to convert untrusted SVG files?",
        a: "The converter validates the SVG with an allow-list first and rejects active content and external references before embedding.",
      },
      {
        q: "Will the SVG stay vector?",
        a: "Yes. Supported shapes, paths and text are embedded as vector graphics.",
      },
    ],
  }),
  pdf_images_to_pdf: config({
    inputTitle: "Combine images into a PDF",
    inputDescription:
      "Add JPG, PNG, WebP, TIFF or sanitized SVG images, reorder them, and create one PDF with consistent page settings.",
    resultTitle: "Images PDF",
    runLabel: "Create PDF from images",
    modeFields: ["pageSize", "orientation", "fit"],
    fieldUi: {
      files: {
        hint: "Up to 100 images, max 16 MB each. Drag to reorder, use arrows or remove items.",
      },
      margin: { hint: "Margin around images in points." },
      imagesPerPage: {
        hint: "1, 2 (stacked or side by side) or 4 (2×2 grid).",
      },
      quality: { hint: "JPEG re-encode quality." },
      background: { hint: "Hex color or 'transparent'." },
      width: { hint: "Custom width in points." },
      height: { hint: "Custom height in points." },
      outputName: { hint: "Optional output filename.", singleLine: true },
    },
    optionLabels: {
      pageSize: pageSizeLabels,
      orientation: orientationLabels,
      fit: fitLabels,
      align: alignLabels,
      imagesPerPage: {
        "1": "1 image per page",
        "2": "2 images per page",
        "4": "4 images per page (2×2)",
      },
    },
    howTo: [
      "Add images and drag them into the desired page order.",
      "Choose page size, orientation, fit, margins and images per page.",
      "Select Create PDF from images and download the combined PDF.",
    ],
    limitations: [
      "HEIC/HEIF images are not decoded in this build; convert them to JPG/PNG first.",
      "Mixed formats are normalized per image; animated images use their first frame.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I mix JPG, PNG and WebP in one PDF?",
        a: "Yes. The shared images-to-PDF engine detects each format by file signature and normalizes it onto the same page layout.",
      },
      {
        q: "Can I put several photos on one page?",
        a: "Yes. Set Images per page to 2 or 4 to arrange them in a grid per page.",
      },
    ],
  }),
  pdf_text_to_pdf: config({
    layout: "text",
    inputTitle: "Create a PDF from text",
    inputDescription:
      "Paste plain text and choose font, size, page size, margins, alignment and spacing.",
    resultTitle: "Text PDF",
    runLabel: "Create PDF",
    modeFields: ["font", "size", "orientation", "alignment"],
    fieldUi: {
      text: {
        rows: 10,
        hint: "Up to 250,000 characters. Blank lines are preserved.",
      },
      fontSize: { hint: "6–96 points." },
      color: { hint: "Hex color such as #111111.", singleLine: true },
      margins: { hint: "Page margins in points (72 pt = 1 inch)." },
      lineSpacing: { hint: "Line height multiplier (1–3)." },
      width: { hint: "Custom page width in points (Custom size only)." },
      height: { hint: "Custom page height in points (Custom size only)." },
      title: {
        hint: "Optional document title stored in PDF metadata.",
        singleLine: true,
      },
    },
    optionLabels: {
      font: fontLabels,
      size: pageSizeLabels,
      orientation: { portrait: "Portrait", landscape: "Landscape" },
      alignment: { left: "Left", center: "Centered", right: "Right" },
    },
    howTo: [
      "Paste or type the text you want in the PDF.",
      "Choose a font, size, page size, margins, spacing and alignment.",
      "Select Create PDF. Long text wraps and paginates automatically.",
    ],
    limitations: [
      "Standard PDF fonts cover WinAnsi/Latin characters; characters outside that set are replaced with ?.",
      "Rich formatting, images, columns and right-to-left shaping are not part of this plain-text creator.",
    ],
    privacy:
      "Your text is converted to PDF locally in your browser (or local Web Worker) and is never uploaded.",
    faqs: [
      {
        q: "Can I write non-English text?",
        a: "Accented Latin characters supported by WinAnsi work. Complex scripts such as Arabic, Hindi or Tamil require Unicode shaping and are not supported by the standard fonts used here.",
      },
      {
        q: "Does long text split across pages?",
        a: "Yes. Lines wrap at the page margins and continue on new pages automatically, up to 500 pages.",
      },
    ],
  }),
  pdf_html_to_pdf: config({
    layout: "text",
    inputTitle: "Convert HTML to PDF",
    inputDescription:
      "Paste safe HTML markup (headings, paragraphs, lists, emphasis, preformatted text, simple tables) to render a PDF without scripts or CSS.",
    resultTitle: "HTML PDF",
    runLabel: "Convert HTML to PDF",
    modeFields: ["size", "orientation"],
    fieldUi: {
      html: {
        rows: 10,
        hint: "Up to 200,000 characters. Scripts, styles, iframes and external resources are stripped or blocked.",
      },
      fontSize: { hint: "Base font size (6–48 pt)." },
      margins: { hint: "Page margins in points." },
      title: { hint: "Optional document title.", singleLine: true },
      width: { hint: "Custom page width (Custom size only)." },
      height: { hint: "Custom page height (Custom size only)." },
    },
    optionLabels: {
      size: pageSizeLabels,
      orientation: { portrait: "Portrait", landscape: "Landscape" },
    },
    howTo: [
      "Paste HTML such as headings, paragraphs, lists, bold/italic text and simple tables.",
      "Choose page size, margins and base font size.",
      "Select Convert HTML to PDF. Active content is removed before layout.",
    ],
    limitations: [
      "This is a safe structured HTML subset renderer, not a browser engine: CSS layout, colours, images, links and JavaScript are not rendered.",
      "Supported tags include headings, paragraphs, lists, blockquote, pre, inline emphasis and simple table rows.",
    ],
    privacy:
      "Your HTML is parsed and converted locally without loading external stylesheets, scripts, images or URLs.",
    faqs: [
      {
        q: "Will CSS or JavaScript run?",
        a: "No. Script, style, iframe, object, embed, SVG and similar blocks are removed before parsing; attributes and URLs are never executed or fetched.",
      },
      {
        q: "Why does my page look simpler than in a browser?",
        a: "Only a safe structural subset is rendered so conversion stays local, private and immune to SSRF or script execution. Use Text to PDF for plain documents.",
      },
    ],
  }),
  pdf_to_jpg: config({
    inputTitle: "Convert PDF to JPG",
    inputDescription:
      "Choose pages, resolution (DPI), quality and background for JPG page images.",
    resultTitle: "JPG images",
    runLabel: "Convert to JPG",
    modeFields: [],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB. Up to 100 pages per run." },
      pages: {
        hint: "Examples: all, 1, 2-4. One page downloads as JPG; multiple pages as ZIP.",
        singleLine: true,
      },
      dpi: {
        hint: "36–600 DPI; 150 DPI suits most screens, 300 DPI for print.",
      },
      quality: { hint: "JPEG quality 1–100." },
      background: {
        hint: "Hex color or 'transparent' (JPG always fills white when transparent).",
        singleLine: true,
      },
    },
    howTo: [
      "Choose the PDF and the pages to render.",
      "Set DPI, JPEG quality and background color.",
      "Select Convert to JPG and download the image or ZIP archive.",
    ],
    limitations: [
      "Very high DPI on many pages is rejected by safe pixel limits to prevent browser memory exhaustion.",
      "Rendered images are raster output; text is no longer selectable.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "What DPI should I choose?",
        a: "72–150 DPI is enough for screen viewing; 300 DPI is better for printing but creates larger images.",
      },
      {
        q: "Can I convert only page 1?",
        a: "Yes. Enter 1 in Pages and you get a single JPG download instead of a ZIP.",
      },
    ],
  }),
  pdf_to_png: config({
    inputTitle: "Convert PDF to PNG",
    inputDescription:
      "Render PDF pages as lossless PNG images with resolution and background controls.",
    resultTitle: "PNG images",
    runLabel: "Convert to PNG",
    modeFields: [],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB. Up to 100 pages per run." },
      pages: {
        hint: "Examples: all, 1, 2-4. One page downloads as PNG; multiple pages as ZIP.",
        singleLine: true,
      },
      dpi: { hint: "36–600 DPI." },
      background: {
        hint: "Hex color, or 'transparent' to keep PDF transparency.",
        singleLine: true,
      },
    },
    howTo: [
      "Choose the PDF and page range.",
      "Set the resolution and the paper colour.",
      "Select Convert to PNG and download the image or ZIP.",
    ],
    limitations: [
      "PNG files are larger than JPG because compression is lossless.",
      "Safe per-page pixel and total memory limits apply; lower DPI or select fewer pages if you hit them.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I get transparent PNG pages?",
        a: "Yes. Enter 'transparent' as the background color; pages without their own background will keep transparency.",
      },
      {
        q: "Why is my PNG much larger than a JPG?",
        a: "PNG is lossless. Use PDF to JPG or PDF to WebP when you need smaller files.",
      },
    ],
  }),
  pdf_to_webp: config({
    inputTitle: "Convert PDF to WebP",
    inputDescription:
      "Render PDF pages as modern WebP images with DPI, quality and background settings.",
    resultTitle: "WebP images",
    runLabel: "Convert to WebP",
    modeFields: [],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB. Up to 100 pages per run." },
      pages: { hint: "Examples: all, 1, 2-4.", singleLine: true },
      dpi: { hint: "36–600 DPI." },
      quality: { hint: "WebP quality 1–100." },
      background: { hint: "Hex color or 'transparent'.", singleLine: true },
    },
    howTo: [
      "Choose the PDF and page range.",
      "Set DPI, WebP quality and background.",
      "Select Convert to WebP and download the image or ZIP.",
    ],
    limitations: [
      "WebP encoding relies on browser Canvas or Node Skia; very old browsers without WebP encoding are not supported.",
      "Cloudflare Workers do not provide Canvas rendering for this tool.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Is WebP better than JPG for PDF pages?",
        a: "WebP often gives smaller files at similar quality and supports transparency, making it a good choice for web publishing.",
      },
      {
        q: "Can I get all pages in one file?",
        a: "No. Each PDF page becomes its own WebP image; multiple pages are packaged in a ZIP archive.",
      },
    ],
  }),
  pdf_to_text: config({
    inputTitle: "Extract text from PDF",
    inputDescription:
      "Choose pages and how page breaks should be represented, then extract selectable text.",
    resultTitle: "Extracted text",
    runLabel: "Extract text",
    modeFields: ["separator"],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB. Scanned image-only PDFs need OCR PDF first.",
      },
      pages: { hint: "Examples: all, 1, 2-4.", singleLine: true },
    },
    optionLabels: {
      separator: {
        markers: "Page markers (--- Page N ---)",
        "form-feed": "Form feed character",
        blank: "Blank line",
        none: "No separator",
      },
    },
    howTo: [
      "Choose a PDF with a real text layer.",
      "Pick pages and a separator style.",
      "Select Extract text, then copy it or download the TXT file.",
    ],
    limitations: [
      "Text extraction follows PDF content order; multi-column layouts, tables, footnotes and reading order can be imperfect.",
      "Scanned PDFs without a text layer return little text and a warning recommending OCR PDF.",
      "Unicode text is preserved when the PDF provides a valid character mapping; some fonts produce replacement characters.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Why is my scanned PDF text empty?",
        a: "Scans are images without a text layer. Use OCR PDF to recognize the text and create a searchable PDF first.",
      },
      {
        q: "Are tables extracted as tables?",
        a: "No. PDF to Text returns linear text. Use PDF to Excel for a tabular reconstruction from text positions.",
      },
    ],
  }),
  pdf_to_word: config({
    inputTitle: "Convert PDF to Word",
    inputDescription:
      "Reconstruct editable Word paragraphs and headings from PDF pages.",
    resultTitle: "Word document",
    runLabel: "Convert to Word",
    modeFields: [],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB with embedded text. Run OCR first for scans.",
      },
      pages: {
        hint: "Examples: all, 1, 2-5. Up to 150 pages.",
        singleLine: true,
      },
      title: { hint: "Optional document title metadata.", singleLine: true },
    },
    howTo: [
      "Choose a text-based PDF.",
      "Select pages and an optional title.",
      "Select Convert to Word and download the editable .docx file.",
    ],
    limitations: [
      "This is an editable text reconstruction, not a pixel-perfect facsimile: columns, tables, images, headers/footers, exact fonts and charts are not preserved.",
      "Scanned or image-only PDFs are rejected with a recommendation to run OCR PDF first rather than producing an image-only DOCX.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I edit the converted Word document?",
        a: "Yes. Text is written as real editable Word paragraphs and heading styles, not as page images.",
      },
      {
        q: "Will complex layouts be preserved?",
        a: "No. Headings, paragraphs and bullet markers are reconstructed heuristically from text position and size; review the output for multi-column or table-heavy documents.",
      },
    ],
  }),
  pdf_to_excel: config({
    inputTitle: "Convert PDF to Excel",
    inputDescription:
      "Reconstruct spreadsheet rows and columns from PDF text positions and export an XLSX workbook.",
    resultTitle: "Excel workbook",
    runLabel: "Convert to Excel",
    modeFields: ["layout"],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB with embedded text. Run OCR first for scans.",
      },
      pages: {
        hint: "Examples: all, 1, 2-5. Up to 100 pages.",
        singleLine: true,
      },
    },
    optionLabels: {
      layout: {
        "per-page": "One worksheet per PDF page",
        "single-sheet": "All pages in one worksheet",
      },
    },
    howTo: [
      "Choose a PDF containing tables or aligned text.",
      "Pick pages and worksheet layout.",
      "Select Convert to Excel and download the .xlsx workbook.",
    ],
    limitations: [
      "Cells are clustered from text x/y positions; merged cells, styling, formulas, charts and exact column widths are not preserved.",
      "Complex multi-line cells and overlapping text can be split or joined incorrectly. Scanned PDFs need OCR first.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Does PDF to Excel keep formulas?",
        a: "No. PDFs do not store spreadsheet formulas; values are placed into cells as text for you to review and edit.",
      },
      {
        q: "Why are columns different from my original table?",
        a: "Columns are inferred from text alignment on each page. Simple, consistent tables reconstruct best.",
      },
    ],
  }),
  pdf_to_powerpoint: config({
    inputTitle: "Convert PDF to PowerPoint",
    inputDescription:
      "Create editable 16:9 slides with positioned text boxes from PDF pages.",
    resultTitle: "PowerPoint presentation",
    runLabel: "Convert to PowerPoint",
    modeFields: [],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB with embedded text. Up to 100 pages/slides.",
      },
      pages: { hint: "Examples: all, 1, 2-10.", singleLine: true },
      title: { hint: "Optional presentation title.", singleLine: true },
    },
    howTo: [
      "Choose a text-based PDF.",
      "Select pages and an optional presentation title.",
      "Select Convert to PowerPoint and download the editable .pptx deck.",
    ],
    limitations: [
      "Each PDF page becomes one 16:9 slide with editable text boxes; images, charts, drawings and exact fonts are not reproduced.",
      "Text positions are scaled from the PDF page, so dense pages may need manual cleanup.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Are slides editable?",
        a: "Yes. Text is placed in real PowerPoint text boxes, not as slide background images.",
      },
      {
        q: "Can I convert a scanned PDF?",
        a: "Run OCR PDF first. Image-only PDFs are rejected so you do not get empty slides.",
      },
    ],
  }),
  pdf_extract_images: config({
    inputTitle: "Extract images from PDF",
    inputDescription:
      "Scan selected pages for embedded raster images and export them as PNG or JPG files.",
    resultTitle: "Extracted images",
    runLabel: "Extract images",
    modeFields: ["format"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: { hint: "Examples: all, 1, 2-4.", singleLine: true },
      quality: { hint: "JPEG quality when format is JPG." },
      minWidth: { hint: "Skip images narrower than this many pixels." },
      minHeight: { hint: "Skip images shorter than this many pixels." },
    },
    optionLabels: { format: { png: "PNG (lossless)", jpeg: "JPG (smaller)" } },
    howTo: [
      "Choose a PDF that contains embedded images.",
      "Select pages, output format and optional minimum size.",
      "Select Extract images. One image downloads directly; several download as ZIP.",
    ],
    limitations: [
      "Only raster images painted on pages are extracted; vector graphics, text and inline masks may be skipped or approximated.",
      "Deduplicated image objects are extracted once per page. Encrypted PDFs are rejected.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Why were no images found in my PDF?",
        a: "The pages may contain only text or vector shapes, or images may be in an unsupported encoding. Scanned pages are usually one full-page image and should be found.",
      },
      {
        q: "Can I extract images from specific pages only?",
        a: "Yes. Enter a range such as 2-4 to limit scanning.",
      },
    ],
  }),
  pdf_edit: config({
    inputTitle: "Edit PDF",
    inputDescription:
      "Choose a PDF, then add text, images, shapes, lines and freehand drawings directly on the page preview.",
    resultTitle: "Edited PDF",
    runLabel: "Export edited PDF",
    modeFields: [],
    visual: "pdf-editor",
    hideFields: ["elements"],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB. Edits are added as new visual content.",
      },
    },
    howTo: [
      "Choose the PDF and navigate to the page you want to edit.",
      "Add text, an image, shapes, lines or freehand drawings; drag to move, resize or rotate, with Undo/Redo available.",
      "Select Export edited PDF to apply your edits and download the result.",
    ],
    limitations: [
      "This lightweight editor adds new overlay content; it does not edit or reflow existing embedded text.",
      "Exported edits are flattened into page content. Rotated pages and mixed page sizes are handled by visual-to-PDF coordinate mapping.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I change text that is already in the PDF?",
        a: "No. Existing text is treated as part of the page; you can place new text, white rectangles or images over it, or use Redact PDF to permanently remove areas.",
      },
      {
        q: "Are my edits saved automatically?",
        a: "No. Edits stay in the browser tab until you export. Use Undo/Redo while editing, then download the edited PDF.",
      },
    ],
  }),
  pdf_add_page_numbers: config({
    inputTitle: "Add page numbers",
    inputDescription:
      "Choose page ranges, numbering format, position, font and margins.",
    resultTitle: "Numbered PDF",
    runLabel: "Add page numbers",
    modeFields: ["format", "position", "font"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: { hint: "Pages to number: all, 1-3, 2-last.", singleLine: true },
      start: { hint: "Number printed on the first selected page." },
      prefix: {
        hint: "Text before the number, e.g. 'Page '.",
        singleLine: true,
      },
      suffix: {
        hint: "Text after the number, e.g. ' of 10'.",
        singleLine: true,
      },
      fontSize: { hint: "Font size in points." },
      color: { hint: "Hex color such as #374151.", singleLine: true },
      margin: { hint: "Distance from page edge in points." },
    },
    optionLabels: {
      format: {
        number: "1, 2, 3…",
        "number-of-total": "1 of 10",
        "page-x-of-y": "Page 1 of 10",
        roman: "Roman numerals (i, ii, iii…)",
        alpha: "Letters (a, b, c…)",
      },
      position: positionLabels,
      font: fontLabels,
    },
    howTo: [
      "Choose the PDF and pages that should receive numbers.",
      "Pick a format, starting number, position, font, color and margin.",
      "Select Add page numbers and preview the numbered PDF.",
    ],
    limitations: [
      "Total counts refer to the number of pages in this numbering run, not the whole document when a subset is selected.",
      "Standard fonts cover Latin text; very long prefixes/suffixes can overlap content.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can I skip the cover page?",
        a: "Yes. Enter a page range such as 2-last so numbering starts on page 2.",
      },
      {
        q: "Can I start numbering at 5?",
        a: "Yes. Set Starting number to 5.",
      },
    ],
  }),
  pdf_add_watermark: config({
    inputTitle: "Add a watermark",
    inputDescription:
      "Add a text or image watermark with opacity, rotation, position or tiling, and optional background placement.",
    resultTitle: "Watermarked PDF",
    runLabel: "Add watermark",
    modeFields: ["watermarkType", "position", "placement"],
    visual: "pdf-watermark",
    hideFields: ["imageDataUrl"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      text: {
        hint: "Watermark text (up to 200 characters).",
        singleLine: true,
      },
      opacity: { hint: "0.02–1. Lower values are subtler." },
      rotation: { hint: "Degrees; 45 gives an upward diagonal, -45 downward." },
      fontSize: {
        hint: "Base text size; large text is automatically fitted to the page.",
      },
      color: { hint: "Hex color such as #6b7280.", singleLine: true },
      scale: { hint: "Image width as a fraction of page width (0.05–1)." },
      pages: { hint: "Pages to watermark: all, 1, 2-last.", singleLine: true },
      margin: { hint: "Position margin in points." },
    },
    optionLabels: {
      watermarkType: { text: "Text watermark", image: "Image watermark" },
      position: positionLabels,
      placement: {
        foreground: "Foreground (over content)",
        background: "Background (behind content)",
      },
      font: fontLabels,
    },
    howTo: [
      "Choose the PDF and whether you want a text or image watermark.",
      "Set the text or upload a PNG/JPG image, then tune opacity, rotation, position, size and pages.",
      "Select Add watermark and preview or download the result.",
    ],
    limitations: [
      "Watermarks are applied to selected pages as vector overlays; background placement is supported for both text and images.",
      "Image watermarks accept PNG or JPEG data only. Standard fonts cover Latin text.",
    ],
    privacy:
      "Watermarks are added locally in your browser. Uploaded watermark images stay in page memory and are never stored or uploaded.",
    faqs: [
      {
        q: "Can I tile the watermark across the page?",
        a: "Yes. Choose the Tiled / repeated position for text watermarks.",
      },
      {
        q: "Is a watermark a security control?",
        a: "No. A watermark is a visual label. It does not prevent copying or editing; use Protect PDF and Redact PDF for stronger controls.",
      },
    ],
  }),
  pdf_add_header_footer: config({
    inputTitle: "Add header and footer",
    inputDescription:
      "Enter left, center or right header/footer text. Tokens {page}, {pages}, {date} and {title} are replaced automatically.",
    resultTitle: "PDF with headers and footers",
    runLabel: "Add header and footer",
    modeFields: ["font", "line"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: { hint: "Pages to update: all, 1, 2-last.", singleLine: true },
      headerLeft: { hint: "Left-aligned header text.", singleLine: true },
      headerCenter: { hint: "Centered header text.", singleLine: true },
      headerRight: { hint: "Right-aligned header text.", singleLine: true },
      footerLeft: { hint: "Left-aligned footer text.", singleLine: true },
      footerCenter: {
        hint: "Centered footer text, e.g. Page {page} of {pages}.",
        singleLine: true,
      },
      footerRight: { hint: "Right-aligned footer text.", singleLine: true },
      fontSize: { hint: "Font size 5–48 pt." },
      color: { hint: "Hex text color.", singleLine: true },
      margin: { hint: "Distance from page edge in points." },
    },
    optionLabels: {
      font: fontLabels,
      line: { yes: "Show separator line", no: "No separator line" },
    },
    howTo: [
      "Choose the PDF and pages to update.",
      "Fill any of the six header/footer positions; insert {page}, {pages}, {date} or {title} tokens.",
      "Choose typography and a separator line, then select Add header and footer.",
    ],
    limitations: [
      "Headers and footers are drawn without reflowing existing content; very long text can overlap page content.",
      "{title} uses the existing PDF title metadata at the time of processing.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Which tokens can I use?",
        a: "{page} is the current page number, {pages} the total page count, {date} today's ISO date and {title} the PDF title metadata.",
      },
      {
        q: "Can I use different text on different pages?",
        a: "Not per page in one run, but the tokens adapt automatically. Run the tool again on a page range with different text if needed.",
      },
    ],
  }),
  pdf_annotate: config({
    inputTitle: "Annotate PDF",
    inputDescription:
      "Choose a PDF and draw highlights, underlines, strike-throughs, shapes, lines, freehand ink, notes and text boxes on the page.",
    resultTitle: "Annotated PDF",
    runLabel: "Apply annotations",
    modeFields: ["renderMode"],
    visual: "pdf-annotate",
    hideFields: ["annotations"],
    fieldUi: { bytes: { hint: "PDF up to 16 MB." } },
    optionLabels: {
      renderMode: {
        objects: "Standard PDF annotation objects (editable in PDF readers)",
        flatten: "Flatten into page content (permanent visual overlay)",
      },
    },
    howTo: [
      "Choose the PDF and navigate to a page.",
      "Pick an annotation tool, choose a color, and drag on the page; add notes or text boxes as needed.",
      "Choose object or flatten mode, then select Apply annotations.",
    ],
    limitations: [
      "Highlight, underline, strikeout, rectangle, circle, line, freehand ink and sticky notes become standard annotation objects in Objects mode; text boxes are flattened for consistent rendering.",
      "Rotated pages are supported by visual coordinate mapping. Freehand ink and shapes in Objects mode depend on the rectangle geometry of the page.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "What is the difference between annotation objects and flattening?",
        a: "Objects stay editable and removable in PDF readers. Flattened annotations become permanent page content that cannot be moved or deleted separately.",
      },
      {
        q: "Can I delete an annotation before exporting?",
        a: "Yes. Click an annotation to select it, then use Delete or Undo in the annotation toolbar.",
      },
    ],
  }),
  pdf_sign: config({
    inputTitle: "Sign PDF",
    inputDescription:
      "Choose a PDF, create a drawn, typed or uploaded signature, and place it on the page with an optional date.",
    resultTitle: "Visually signed PDF",
    runLabel: "Apply signature",
    modeFields: [],
    visual: "pdf-sign",
    hideFields: ["signature"],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB. Visual signature only — not a cryptographic digital signature.",
      },
    },
    howTo: [
      "Choose the PDF and navigate to the signing page.",
      "Draw, type or upload your signature, optionally include today's date, and drag/resize it into position.",
      "Select Apply signature and download the signed copy. Nothing is stored.",
    ],
    limitations: [
      "This is a visual electronic signature (drawn, typed or image). It is not a certificate-based cryptographic digital signature and does not guarantee legal validity in every jurisdiction.",
      "Adding visual content to a PDF that already has a cryptographic signature may invalidate that existing signature; the tool warns when signature fields are detected.",
    ],
    privacy:
      "Signatures, drawing strokes and uploaded signature images stay in browser memory only. They are never uploaded, saved to your account or stored in local storage.",
    faqs: [
      {
        q: "Is this the same as a digital certificate signature?",
        a: "No. A certificate-based digital signature uses a private key and certificate with a cryptographic hash. ZappyKit's tool adds a visual signature image or script text.",
      },
      {
        q: "Does ZappyKit save my signature?",
        a: "No. Signature data exists only in the current page while you work and is cleared when you close or refresh the page.",
      },
    ],
  }),
  pdf_fill_forms: config({
    inputTitle: "Fill PDF form",
    inputDescription:
      "Choose a PDF with AcroForm fields, complete the detected fields, and optionally flatten the filled form.",
    resultTitle: "Filled PDF form",
    runLabel: "Fill form",
    modeFields: ["flatten"],
    visual: "pdf-forms",
    hideFields: ["values"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB. Dynamic XFA forms are not supported." },
    },
    optionLabels: {
      flatten: {
        no: "Keep fields editable",
        yes: "Flatten fields after filling",
      },
    },
    howTo: [
      "Choose a PDF form; supported fields are detected automatically.",
      "Complete text fields, checkboxes, dropdowns and radio groups. Required fields are marked and validated.",
      "Select Fill form to download the filled PDF, optionally flattened.",
    ],
    limitations: [
      "Supports static AcroForm text fields, checkboxes, radio groups, dropdowns and option lists. Dynamic XFA forms, buttons and some custom JavaScript-driven forms are not supported.",
      "Existing field values are preserved when you leave a field untouched; flattening removes interactivity but keeps the appearance.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Why didn't my form fields appear?",
        a: "The PDF may be a scanned flat document or a dynamic XFA form. Only static AcroForm fields can be filled; XFA forms are explicitly reported as unsupported.",
      },
      {
        q: "Should I flatten the form?",
        a: "Flattening prevents further edits and fixes the appearance for sharing. Keep it unflattened if the recipient needs editable fields.",
      },
    ],
  }),
  pdf_flatten: config({
    inputTitle: "Flatten PDF",
    inputDescription:
      "Choose which interactive elements to flatten: form fields, annotations, or both.",
    resultTitle: "Flattened PDF",
    runLabel: "Flatten PDF",
    modeFields: ["forms", "annotations"],
    fieldUi: { bytes: { hint: "PDF up to 16 MB." } },
    optionLabels: {
      forms: {
        yes: "Flatten form fields (vector)",
        no: "Leave form fields interactive",
      },
      annotations: {
        yes: "Flatten supported annotations",
        no: "Leave annotations interactive",
      },
    },
    howTo: [
      "Choose a PDF with form fields or annotations.",
      "Select which elements to flatten.",
      "Select Flatten PDF to preview and download the flattened copy.",
    ],
    limitations: [
      "Form fields are flattened with their vector appearances, keeping text searchable. Annotations with standard appearance streams are drawn into the page; annotations without appearance streams are left interactive and reported.",
      "This tool does not rasterize whole pages unless an annotation requires it; existing page text and vector content remain intact.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "What does flattening form fields do?",
        a: "It paints the field appearance into the page content and removes the interactive field, so values can no longer be changed.",
      },
      {
        q: "What happens to unsupported annotations?",
        a: "Annotations without a standard appearance stream cannot be flattened safely and are left untouched with a warning count.",
      },
    ],
  }),
  pdf_redact: config({
    inputTitle: "Redact PDF permanently",
    inputDescription:
      "Choose a PDF, draw black redaction boxes over sensitive areas, then generate a clean image-only PDF with the hidden content permanently removed.",
    resultTitle: "Securely redacted PDF",
    runLabel: "Redact permanently",
    modeFields: ["format"],
    visual: "pdf-redact",
    hideFields: ["regions"],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB. Redaction rebuilds every page as a clean image.",
      },
      dpi: { hint: "96–300 DPI. 150 DPI balances clarity and file size." },
    },
    optionLabels: {
      format: { png: "PNG (lossless, larger)", jpeg: "JPEG (smaller, lossy)" },
    },
    howTo: [
      "Choose the PDF and draw rectangles over every area that must be removed.",
      "Review the warning: every page will be rebuilt as an image with no text layer, metadata, annotations, forms or attachments.",
      "Select Redact permanently and verify the downloaded PDF before sharing it.",
    ],
    limitations: [
      "Redaction is implemented by secure reconstruction: all pages are rendered, boxes are painted black and a fresh PDF is written from images. Underlying text, images, layers, metadata and annotations are not carried over.",
      "Because the output is image-only, text is no longer searchable or selectable and file size may increase. This is a deliberate security trade-off.",
      "Always inspect the redacted output before release; if a page renders sensitive content outside your boxes, redact it again.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Why not just draw a black rectangle over text?",
        a: "A rectangle drawn on top leaves the original text in the PDF, where it can be copied or extracted. ZappyKit's redaction renders each page with boxes burned in and discards the original content entirely.",
      },
      {
        q: "Can I still search text in a redacted PDF?",
        a: "No. Secure redaction intentionally removes the text layer, so the output is not searchable. That is what guarantees the removed content is no longer present.",
      },
    ],
  }),
  pdf_edit_metadata: config({
    inputTitle: "Edit PDF metadata",
    inputDescription:
      "Change or clear the PDF Info fields: title, author, subject, keywords, creator, producer and dates.",
    resultTitle: "Updated PDF",
    runLabel: "Save metadata",
    modeFields: ["removeAll"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      title: {
        hint: "Leave untouched to keep the current title; enter text to replace it.",
        singleLine: true,
      },
      author: { hint: "Document author.", singleLine: true },
      subject: { hint: "Short description or subject.", singleLine: true },
      keywords: { hint: "Comma-separated keywords.", singleLine: true },
      creator: { hint: "Creating application name.", singleLine: true },
      producer: { hint: "Producing application name.", singleLine: true },
      creationDate: { hint: "ISO date such as 2026-12-21.", singleLine: true },
      modificationDate: {
        hint: "ISO date such as 2026-12-21.",
        singleLine: true,
      },
    },
    optionLabels: {
      removeAll: { no: "Edit selected fields", yes: "Clear all Info metadata" },
    },
    howTo: [
      "Choose the PDF.",
      "Edit the fields you want to change, or choose Clear all Info metadata to remove them.",
      "Select Save metadata and download the updated PDF.",
    ],
    limitations: [
      "Updates the PDF Info dictionary. XMP metadata streams, embedded attachments, form data and page content are not sanitized by this tool — use Redact PDF if you need a content-free reconstruction.",
      "Fields you do not touch keep their existing values; typing nothing into a field clears that specific field.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Does clearing metadata make a PDF anonymous?",
        a: "No. It clears standard Info fields such as title and author. XMP packets, content, attachments or fonts may still carry identifying information; use Redact PDF and review the file if full sanitization is needed.",
      },
      {
        q: "What date format should I use?",
        a: "Any valid date string is accepted, such as 2026-12-21 or a full ISO timestamp.",
      },
    ],
  }),
  pdf_compress: config({
    inputTitle: "Compress PDF",
    inputDescription:
      "Reduce file size with image recompression, downsampling and clean rewriting, or opt in to page rasterization.",
    resultTitle: "Compressed PDF",
    runLabel: "Compress PDF",
    modeFields: ["preset", "stripMetadata", "rasterize"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB. Image-heavy PDFs compress best." },
      quality: { hint: "JPEG quality for custom preset (10–100)." },
      maxDimension: {
        hint: "Downsample images larger than this pixel dimension.",
      },
      dpi: { hint: "Used only when page rasterization is enabled." },
    },
    optionLabels: {
      preset: {
        low: "Low compression — higher quality",
        balanced: "Balanced (recommended)",
        high: "High compression — smaller file",
        custom: "Custom quality and image size",
      },
      stripMetadata: { no: "Keep metadata", yes: "Remove metadata" },
      rasterize: {
        no: "Optimize images (recommended)",
        yes: "Rasterize pages (destructive)",
      },
    },
    howTo: [
      "Choose the PDF and a compression preset.",
      "Leave rasterization off for searchable, non-destructive optimization, or enable it for maximum reduction.",
      "Select Compress PDF and compare the original and compressed sizes shown in the result.",
    ],
    limitations: [
      "Default mode recompresses JPEG and RGB/grayscale Flate images and downsamples oversized images. Vector-only or already optimized PDFs may not shrink; in that case the original file is returned unchanged with an explanation.",
      "Page rasterization is destructive: text stops being searchable and links, forms and vector content are removed.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Why did my PDF not get smaller?",
        a: "Reserializing a PDF is not compression. If no recompressible images were found, the original bytes are returned and the result explains why. Try Compress to target size with rasterization allowed for image-only PDFs.",
      },
      {
        q: "Does compression keep text searchable?",
        a: "Yes in the default image-optimization mode. Only when you explicitly enable page rasterization is the text layer removed.",
      },
    ],
  }),
  pdf_compress_to_size: config({
    inputTitle: "Compress PDF to a target size",
    inputDescription:
      "Choose a target size in KB. The optimizer tries bounded image and rasterization strategies and reports the closest achievable result.",
    resultTitle: "Target-size compression",
    runLabel: "Compress to target size",
    modeFields: ["allowRasterize", "stripMetadata"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      targetSize: {
        hint: "Target size in kilobytes (10–102400 KB). 500 KB = 0.5 MB.",
      },
    },
    optionLabels: {
      allowRasterize: {
        yes: "Allow rasterization if image optimization is not enough",
        no: "Only non-destructive image optimization",
      },
      stripMetadata: { no: "Keep metadata", yes: "Remove metadata" },
    },
    howTo: [
      "Choose the PDF and enter a target size in KB, such as 200, 500 or 1024.",
      "Decide whether rasterization is allowed for difficult scans.",
      "Select Compress to target size and review the attempts, actual size and quality trade-offs.",
    ],
    limitations: [
      "No tool can guarantee an arbitrary target size for every PDF. The optimizer runs at most 10 bounded attempts and returns the closest result with targetMet=false when the target is unreachable without unacceptable loss.",
      "Rasterization attempts produce image-only pages, removing searchable text and interactive elements.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can every PDF be compressed to 100 KB?",
        a: "No. A 100-page scanned document cannot stay legible at 100 KB. The tool reports the closest achievable size instead of pretending the target was reached.",
      },
      {
        q: "How many attempts does it make?",
        a: "At most 10 bounded attempts combining image recompression and lower-DPI rasterization, so processing always finishes.",
      },
    ],
  }),
  pdf_protect: config({
    inputTitle: "Protect PDF with a password",
    inputDescription:
      "Encrypt the PDF with AES-256 or AES-128, set user and owner passwords and choose document permissions.",
    resultTitle: "Protected PDF",
    runLabel: "Protect PDF",
    modeFields: ["algorithm", "printing"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      userPassword: {
        hint: "Required to open the PDF. Leave blank for owner-only protection.",
        sensitive: true,
        singleLine: true,
      },
      ownerPassword: {
        hint: "Full-access password. Use a different password from the user password.",
        sensitive: true,
        singleLine: true,
      },
      allowCopying: {
        hint: "Allow copying text and graphics (advisory in some readers).",
      },
      allowModifying: { hint: "Allow editing document content." },
      allowAnnotating: { hint: "Allow adding comments and annotations." },
      allowFillingForms: { hint: "Allow filling form fields." },
      allowAccessibility: {
        hint: "Allow screen-reader accessibility extraction.",
      },
      allowAssembly: { hint: "Allow inserting, rotating or deleting pages." },
    },
    optionLabels: {
      algorithm: {
        "AES-256": "AES-256 (recommended)",
        "AES-128": "AES-128 (legacy compatibility)",
      },
      printing: {
        highResolution: "Allow high-resolution printing",
        lowResolution: "Allow low-resolution printing only",
        none: "Block printing",
      },
      allowCopying: yesNoLabels,
      allowModifying: yesNoLabels,
      allowAnnotating: yesNoLabels,
      allowFillingForms: yesNoLabels,
      allowAccessibility: yesNoLabels,
      allowAssembly: yesNoLabels,
    },
    howTo: [
      "Choose the PDF to protect.",
      "Enter a user password (to open) and a different owner password (full access), or owner-only.",
      "Choose AES-256 or AES-128 and set printing, copying, editing and accessibility permissions, then select Protect PDF.",
    ],
    limitations: [
      "PDF permission flags are advisory in some third-party readers. Encryption protects document content; permissions are not a substitute for access control.",
      "Owner passwords cannot be recovered. Passwords are never logged, sent or stored; keep them safely.",
      "PDF encryption does not prevent someone with the user password from copying content if they have tools that ignore permissions.",
    ],
    privacy:
      "Encryption runs locally in your browser using Web Crypto. Passwords exist only for this execution and are never logged, stored, added to URLs or sent to analytics.",
    faqs: [
      {
        q: "What is the difference between user and owner passwords?",
        a: "The user password opens the document with the permissions you chose. The owner password grants full control and should be kept separate.",
      },
      {
        q: "Can I recover a forgotten owner password?",
        a: "No. ZappyKit does not implement password cracking and cannot recover forgotten passwords.",
      },
    ],
  }),
  pdf_unlock: config({
    inputTitle: "Unlock a protected PDF",
    inputDescription:
      "Choose an encrypted PDF and enter its authorized password to save an unencrypted copy.",
    resultTitle: "Unlocked PDF",
    runLabel: "Unlock PDF",
    modeFields: [],
    fieldUi: {
      bytes: {
        hint: "Encrypted PDF up to 16 MB. You must know the authorized password.",
      },
      password: {
        hint: "Authorized user or owner password. Never logged or stored.",
        sensitive: true,
        singleLine: true,
      },
    },
    howTo: [
      "Choose the password-protected PDF.",
      "Enter the authorized password.",
      "Select Unlock PDF to download an unencrypted copy for use in tools you trust.",
    ],
    limitations: [
      "Only removes supported standard PDF encryption when the correct authorized password is provided. Password cracking, brute force and bypass are not implemented.",
      "The downloaded copy is no longer protected: store and share it carefully.",
    ],
    privacy:
      "The password and PDF are processed locally in your browser. The password is used only to decrypt this execution and is never logged, stored or sent anywhere.",
    faqs: [
      {
        q: "I don't know the password — can ZappyKit remove it?",
        a: "No. ZappyKit only unlocks PDFs with the authorized password. It does not crack or bypass passwords.",
      },
      {
        q: "What happens if I enter the wrong password?",
        a: "Decryption fails with a clear error and no file is produced.",
      },
    ],
  }),
  pdf_ocr: config({
    inputTitle: "OCR a scanned PDF",
    inputDescription:
      "Choose a PDF and pages to recognize with local OCR. Creates a searchable PDF and extracted text.",
    resultTitle: "OCR result",
    runLabel: "Run OCR",
    modeFields: ["language", "output", "preprocess"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB. Up to 50 pages per run." },
      pages: { hint: "Pages to OCR: all, 1, 2-5.", singleLine: true },
      dpi: {
        hint: "Render resolution for recognition (120–300 DPI). 200 DPI is a good default.",
      },
    },
    optionLabels: {
      language: { eng: "English (installed and tested)" },
      output: {
        "searchable-pdf": "Searchable PDF + extracted text",
        text: "Extracted text only",
      },
      preprocess: {
        grayscale: "Grayscale (recommended)",
        "high-contrast": "High contrast (faded scans)",
        none: "No preprocessing",
      },
    },
    howTo: [
      "Choose a scanned PDF and page range.",
      "Pick a language and preprocessing option; keep Searchable PDF to add an invisible text layer.",
      "Select Run OCR. Progress is reported per page; download the searchable PDF or copy the text.",
    ],
    limitations: [
      "Only English (eng) is installed and tested in this build. Additional tessdata_fast models can be added later without changing the tool interface.",
      "OCR accuracy depends on scan quality, resolution, skew and layout. Handwriting, complex tables and unusual fonts are not reliable; review extracted text.",
      "The invisible text layer uses a standard Latin font, so non-Latin scripts are not fully searchable in the PDF text layer. Rotation correction (OSD) is not yet implemented.",
    ],
    privacy:
      "OCR runs locally using PDF.js rendering and Tesseract.js with WASM and language models served from ZappyKit's own origin. Pages and extracted text are not uploaded.",
    faqs: [
      {
        q: "How do I turn a scanned PDF into a searchable PDF?",
        a: "Choose the scanned PDF, keep output as Searchable PDF and select Run OCR. The original page image is kept and an invisible text layer is added over recognized words.",
      },
      {
        q: "Which languages are supported?",
        a: "English (eng) is installed and tested today. The OCR pipeline is modular; more tessdata_fast models can be added and exposed after testing.",
      },
    ],
  }),
  pdf_repair: config({
    inputTitle: "Repair a damaged PDF",
    inputDescription:
      "Choose a damaged or corrupted PDF. ZappyKit attempts safe structural recovery without modifying the original file.",
    resultTitle: "Repaired PDF",
    runLabel: "Repair PDF",
    modeFields: [],
    fieldUi: {
      bytes: {
        hint: "Damaged PDF up to 16 MB. Broken xref tables, missing EOF markers and leading junk may be recoverable.",
      },
    },
    howTo: [
      "Choose the damaged PDF (the original file is never overwritten).",
      "Select Repair PDF to parse readable objects and rebuild a clean document.",
      "Review the repair summary and download the recovered copy if successful.",
    ],
    limitations: [
      "Repairs supported cross-reference, trailer, EOF and leading-junk problems by rebuilding a fresh PDF from readable objects. Severely damaged objects, missing page content, broken bookmarks, attachments and incremental signatures cannot be reconstructed.",
      "Existing digital signatures will be invalidated by rebuilding. Encrypted PDFs must be unlocked with the authorized password first.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "Can every corrupted PDF be repaired?",
        a: "No. The tool recovers what can be parsed and validates the rebuilt PDF; if essential objects are destroyed it reports that repair failed rather than returning a broken file.",
      },
      {
        q: "Will the original file be changed?",
        a: "No. ZappyKit only reads your local file and offers a separate repaired download.",
      },
    ],
  }),
  pdf_compare: config({
    inputTitle: "Compare two PDFs",
    inputDescription:
      "Add the original PDF (A) and the revised PDF (B). Preview both documents side by side and choose text, visual and metadata comparison.",
    resultTitle: "Comparison report",
    runLabel: "Compare PDFs",
    modeFields: ["compareText", "compareVisual"],
    visual: "pdf-compare",
    fieldUi: {
      files: {
        hint: "Add exactly two PDFs: first the original (A), then the revision (B).",
      },
      dpi: { hint: "Render resolution for visual comparison (48–150 DPI)." },
      threshold: {
        hint: "Pixel channel difference (4–255) needed to count a pixel as changed.",
      },
    },
    optionLabels: {
      compareText: {
        yes: "Compare extracted text",
        no: "Skip text comparison",
      },
      compareVisual: {
        yes: "Compare rendered pages",
        no: "Skip visual comparison",
      },
    },
    howTo: [
      "Add the original PDF (A) and the revised PDF (B) and preview them side by side.",
      "Choose text and visual comparison options, DPI and pixel threshold.",
      "Select Compare PDFs to see changed, added and removed pages, then download the report ZIP with diff images.",
    ],
    limitations: [
      "Text differences compare extracted text lines; visual differences compare low-resolution rendered pixels. Neither proves semantic or legal equivalence.",
      "Documents with more than 100 pages per side are not compared in one run. Scanned PDFs may have no text differences; rely on visual comparison or OCR first.",
    ],
    privacy: pdfPrivacy,
    faqs: [
      {
        q: "How does visual comparison work?",
        a: "Both PDFs are rendered at the chosen DPI and compared pixel by pixel. Changed pages include a highlighted diff image inside the downloaded report ZIP.",
      },
      {
        q: "Why do identical-looking pages show as different?",
        a: "Rendering differences in fonts, compression or anti-aliasing can change pixels slightly. Lower the threshold or review the diff image to judge whether the change matters.",
      },
    ],
  }),
};
