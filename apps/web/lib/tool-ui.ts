import { pdfToolUi } from "./pdf-tool-ui";
import { mediaToolUi } from "./media-tool-ui";
import { imageToolUi } from "./image-tool-ui";
import { textToolUi } from "./text-tool-ui";
import { fileToolUi } from "./file-tool-ui";
import { calculatorToolUi } from "./calculator-tool-ui";
import type { ConverterCapabilityUi } from "@utilora/calculator-engine/conversion";
import type { DeveloperCapabilityUi } from "@utilora/text-engine/developer";
import type { GeneratorCapabilityUi } from "@utilora/text-engine/generator";
export type ToolLayout =
  "calculator" | "converter" | "text" | "code" | "file" | "generator";

export type FieldUi = {
  placeholder?: string;
  hint?: string;
  rows?: number;
  singleLine?: boolean;
  sensitive?: boolean;
  min?: number;
  max?: number;
  step?: number;
};

export type ToolVisual =
  | "pdf-organizer"
  | "pdf-editor"
  | "pdf-annotate"
  | "pdf-sign"
  | "pdf-redact"
  | "pdf-forms"
  | "pdf-compare"
  | "pdf-watermark"
  | "image-workspace";

export type ToolExample = {
  label: string;
  inputs: Record<string, unknown>;
};

export type ToolUiConfig = {
  layout: ToolLayout;
  inputTitle: string;
  inputDescription: string;
  resultTitle: string;
  runLabel: string;
  modeFields: string[];
  fieldUi: Record<string, FieldUi>;
  optionLabels?: Record<string, Record<string, string>>;
  examples: ToolExample[];
  howTo: string[];
  limitations: string[];
  privacy: string;
  faqs: { q: string; a: string }[];
  /** When people use the tool and what to expect, below the steps. */
  guide?: {
    title: string;
    details: string[];
    uses: { title: string; body: string }[];
  };
  visual?: ToolVisual;
  hideFields?: string[];
  calculator?: {
    outputs: {
      key: string;
      label: string;
      kind: string;
      unit?: string;
      format?: "currency" | "percent" | "plain";
      chart?: boolean;
    }[];
    formula?: string;
    assumptions?: string[];
    currencyField?: string;
    finance?: boolean;
    group?: string;
  };
  converter?: {
    group: string;
    groupName: string;
    capabilities: ConverterCapabilityUi[];
  };
  developer?: {
    group: string;
    groupName: string;
    capabilities: DeveloperCapabilityUi[];
  };
  generator?: {
    group: string;
    groupName: string;
    capabilities: GeneratorCapabilityUi[];
  };
  media?: {
    toolId: string;
    category: "video" | "audio";
    fields: {
      key: string;
      label: string;
      kind: string;
      options?: readonly string[];
    }[];
    example: Record<string, unknown>;
  };
};

const unitLabels: Record<string, string> = {
  m: "Meters (m)",
  km: "Kilometers (km)",
  cm: "Centimeters (cm)",
  mm: "Millimeters (mm)",
  mi: "Miles (mi)",
  ft: "Feet (ft)",
  in: "Inches (in)",
  kg: "Kilograms (kg)",
  g: "Grams (g)",
  lb: "Pounds (lb)",
  oz: "Ounces (oz)",
  C: "Celsius (°C)",
  F: "Fahrenheit (°F)",
  K: "Kelvin (K)",
};

import { unitNames } from "./unit-names";
export { unitNames };

const toneLabels = {
  of: "Percentage of",
  change: "Percentage change",
  difference: "Percentage difference",
};

const baseToolUi: Record<string, ToolUiConfig> = {
  percentage_calculator: {
    layout: "calculator",
    inputTitle: "Percentage details",
    inputDescription:
      "Choose the type of percentage question and enter two numbers.",
    resultTitle: "Result",
    runLabel: "Calculate percentage",
    modeFields: ["mode"],
    fieldUi: {
      a: { hint: "The base or starting value." },
      b: { hint: "The value to compare or take a percentage of." },
    },
    optionLabels: { mode: toneLabels },
    examples: [
      { label: "20% of 150", inputs: { mode: "of", a: 20, b: 150 } },
      {
        label: "Change from 120 to 150",
        inputs: { mode: "change", a: 120, b: 150 },
      },
      {
        label: "Difference between 90 and 110",
        inputs: { mode: "difference", a: 90, b: 110 },
      },
    ],
    howTo: [
      "Choose a calculation: a percentage of a number, percentage change between two values, or percentage difference.",
      "Enter the two numbers. For “Percentage of”, the first number is the percent.",
      "Select Calculate percentage to see the answer, formula note and a copyable result.",
    ],
    limitations: [
      "Percentage change is undefined when the starting value is zero.",
      "The calculator rounds display output for readability; copy the result to see the stored precision.",
    ],
    privacy:
      "The calculation runs entirely in your browser. The numbers you enter are not sent to ZappyKit.",
    faqs: [
      {
        q: "What is the difference between percentage change and percentage difference?",
        a: "Percentage change divides the change by the original value (its absolute value). Percentage difference divides the absolute difference by the average of the two values, so the order of the numbers does not matter.",
      },
      {
        q: "Can I calculate a discount or tip?",
        a: "Yes. Choose “Percentage of”, enter the discount or tip percentage as the first number and the price as the second number.",
      },
    ],
  },
  unit_converter: {
    layout: "converter",
    inputTitle: "Measurement",
    inputDescription:
      "Enter a value, then choose units from the same measurement family.",
    resultTitle: "Converted value",
    runLabel: "Convert value",
    modeFields: [],
    fieldUi: {
      value: { hint: "Enter a positive or negative value where supported." },
    },
    optionLabels: { from: unitLabels, to: unitLabels },
    examples: [
      {
        label: "5 kilometers to meters",
        inputs: { value: 5, from: "km", to: "m" },
      },
      {
        label: "70 kilograms to pounds",
        inputs: { value: 70, from: "kg", to: "lb" },
      },
      {
        label: "100 Fahrenheit to Celsius",
        inputs: { value: 100, from: "F", to: "C" },
      },
    ],
    howTo: [
      "Enter the value you want to convert.",
      "Choose the source and target units. Length, mass and temperature are supported.",
      "Select Convert value. Use the swap button to reverse the direction quickly.",
    ],
    limitations: [
      "Supported families are length (m, km, cm, mm, mi, ft, in), mass (kg, g, lb, oz) and temperature (C, F, K).",
      "Units from different families cannot be converted — for example, kilograms to meters.",
      "Temperatures below absolute zero are rejected.",
    ],
    privacy:
      "Conversions run locally in your browser. No values or unit choices leave this device.",
    faqs: [
      {
        q: "Why do I get an incompatible units message?",
        a: "The source and target units belong to different measurement families. Choose both units from length, both from mass or both from temperature.",
      },
      {
        q: "How precise is the conversion?",
        a: "The converter uses standard exact conversion factors for length and mass. Results can be copied with their stored precision.",
      },
    ],
  },
  word_counter: {
    layout: "text",
    inputTitle: "Your text",
    inputDescription:
      "Paste or type text to count words, characters, paragraphs and reading time.",
    resultTitle: "Text statistics",
    runLabel: "Count text",
    modeFields: [],
    fieldUi: {
      text: {
        placeholder: "Paste or type your text here…",
        hint: "Up to 250,000 characters. Nothing is uploaded.",
        rows: 10,
      },
    },
    examples: [
      { label: "Short greeting", inputs: { text: "Hello world!" } },
      {
        label: "Two paragraphs",
        inputs: {
          text: "ZappyKit keeps everyday tools in one place.\n\nPaste an essay draft here to check its length before submitting.",
        },
      },
    ],
    howTo: [
      "Paste or type your text into the editor.",
      "Select Count text to calculate words, characters, non-whitespace characters, paragraphs and estimated reading time.",
      "Use Copy result or Save result to keep the statistics with your workspace.",
    ],
    limitations: [
      "Word counting handles letters and numbers, including words joined by apostrophes, across Unicode text.",
      "Reading time is an estimate based on 200 words per minute.",
      "Empty or whitespace-only text counts as zero words and paragraphs.",
    ],
    privacy:
      "Your text is processed locally in this browser. It is not uploaded, logged or stored unless you explicitly save the result.",
    faqs: [
      {
        q: "Are paragraphs counted by blank lines?",
        a: "Yes. Paragraphs are separated by one or more blank lines after trimming leading and trailing whitespace.",
      },
      {
        q: "How are emoji and non-Latin characters counted?",
        a: "Characters and non-whitespace characters are counted as Unicode code points, so accented letters, CJK characters and emoji are counted individually.",
      },
    ],
  },
  json_formatter: {
    layout: "code",
    inputTitle: "JSON input",
    inputDescription: "Paste JSON to format, minify or validate it.",
    resultTitle: "JSON output",
    runLabel: "Process JSON",
    modeFields: ["mode"],
    fieldUi: {
      text: {
        placeholder: '{"name":"ZappyKit","tools":12}',
        hint: "Paste raw JSON. Syntax is validated before formatting or minifying.",
        rows: 13,
      },
    },
    optionLabels: {
      mode: { format: "Format", minify: "Minify", validate: "Validate" },
    },
    examples: [
      {
        label: "Format an object",
        inputs: { text: '{"hello":1}', mode: "format" },
      },
      {
        label: "Minify nested JSON",
        inputs: {
          text: '{\n  "name": "ZappyKit",\n  "tags": ["tools", "api"]\n}',
          mode: "minify",
        },
      },
      {
        label: "Validate JSON",
        inputs: { text: '{"valid":true,"count":3}', mode: "validate" },
      },
    ],
    howTo: [
      "Choose Format for indented output, Minify for compact output, or Validate to check syntax.",
      "Paste JSON into the editor.",
      "Select Process JSON. Format and Minify return a clean result; Validate confirms the JSON is valid.",
    ],
    limitations: [
      "Validation checks JSON syntax only, not a specific schema or business rules.",
      "Formatting uses two spaces and preserves object key order from the input.",
      "Very large inputs are bounded by the shared execution input limit.",
    ],
    privacy:
      "JSON stays in your browser while formatting or validating. The tool does not send payloads to a server.",
    faqs: [
      {
        q: "Does Validate rewrite my JSON?",
        a: "No. Validate confirms the input is valid JSON and returns the original text unchanged.",
      },
      {
        q: "Why is my trailing comma rejected?",
        a: "Standard JSON does not allow trailing commas or comments. Remove them before validating.",
      },
    ],
  },
  qr_generator: {
    layout: "generator",
    inputTitle: "QR code content",
    inputDescription: "Enter a URL or short text and choose the output size.",
    resultTitle: "QR code preview",
    runLabel: "Generate QR code",
    modeFields: [],
    fieldUi: {
      text: {
        placeholder: "https://zappykit.com",
        hint: "Up to 1,000 characters.",
        singleLine: true,
      },
      size: { hint: "Width in pixels, from 128 to 1024." },
    },
    examples: [
      {
        label: "ZappyKit website",
        inputs: { text: "https://zappykit.com", size: 256 },
      },
      {
        label: "Short message, larger",
        inputs: { text: "Hello from ZappyKit", size: 320 },
      },
    ],
    howTo: [
      "Enter the URL or text you want the QR code to contain.",
      "Choose a size between 128 and 1024 pixels. Error correction level M is used.",
      "Generate the code, check the preview, then copy the SVG or download it.",
    ],
    limitations: [
      "Very long text creates denser codes that can be harder to scan at small sizes.",
      "Always test a QR code on the device and distance your audience will use.",
      "The generator creates an SVG image; it does not shorten links or host content.",
    ],
    privacy:
      "QR generation happens in your browser. The text you encode is not sent to ZappyKit.",
    faqs: [
      {
        q: "Can I use the generated QR code commercially?",
        a: "The SVG output is yours to use. Check that you have rights to the destination URL or content you encode.",
      },
      {
        q: "Which output should I download?",
        a: "Download SVG for print and design tools. It scales cleanly without becoming pixelated.",
      },
    ],
  },
  image_inspector: {
    layout: "file",
    inputTitle: "Image file",
    inputDescription:
      "Select a PNG, GIF or JPEG file up to 1 MB to inspect locally.",
    resultTitle: "Image information",
    runLabel: "Inspect image",
    modeFields: [],
    fieldUi: {
      bytes: { hint: "PNG, GIF or JPEG · up to 1 MB · processed locally." },
    },
    examples: [],
    howTo: [
      "Select or drop a PNG, GIF or JPEG file up to 1 MB.",
      "Optionally save a copy to your local ZappyKit file library for reuse. Saving is explicit.",
      "Select Inspect image to read dimensions, format, aspect ratio and byte size.",
    ],
    limitations: [
      "Reads image headers for PNG, GIF and JPEG only. Other formats return an unsupported image message.",
      "This is a metadata inspector, not an image editor; it does not modify pixels or remove metadata.",
      "The file limit is 1 MB and inspection is metadata-only.",
    ],
    privacy:
      "The selected file is read in your browser and is not uploaded. It stays in memory unless you explicitly choose to save it locally.",
    faqs: [
      {
        q: "Why is my WebP or SVG rejected?",
        a: "The inspector currently reads PNG, GIF and JPEG headers. Other formats are not supported yet.",
      },
      {
        q: "What does aspect ratio mean?",
        a: "It is width divided by height. A 1920 × 1080 image has an aspect ratio of about 1.78 (16:9).",
      },
    ],
  },
  sha256_checksum: {
    layout: "file",
    inputTitle: "Checksum input",
    inputDescription: "Hash UTF-8 text or a file’s bytes with SHA-256.",
    resultTitle: "SHA-256 checksum",
    runLabel: "Generate checksum",
    modeFields: [],
    fieldUi: {
      text: {
        placeholder: "Type or paste text…",
        hint: "Provide either text or a file, not both.",
        rows: 5,
      },
      bytes: {
        hint: "Any file up to 1 MB. Selecting a file replaces the text input.",
      },
    },
    examples: [
      { label: "Hash “hello”", inputs: { text: "hello" } },
      { label: "Hash an empty string", inputs: { text: "" } },
    ],
    howTo: [
      "Type or paste text, or choose a file. Selecting a file clears the text input so only one source is used.",
      "Select Generate checksum to compute the 64-character SHA-256 hex digest.",
      "Copy or download the digest to compare it with another source.",
    ],
    limitations: [
      "SHA-256 is one-way; the checksum cannot recover the original input.",
      "Files are limited to 1 MB in the browser interface.",
      "A matching checksum helps verify integrity but does not prove who created a file.",
    ],
    privacy:
      "Text and file bytes are hashed in your browser. Nothing is uploaded, including files you select.",
    faqs: [
      {
        q: "Why do I get a different checksum for the same-looking text?",
        a: "Checksums depend on exact bytes, including spaces, punctuation, line endings and character encoding. Compare the exact same file or text.",
      },
      {
        q: "Can I hash both text and a file at once?",
        a: "No. Provide exactly one input. Selecting a file automatically clears the text value.",
      },
    ],
  },
  uuid_generator: {
    layout: "generator",
    inputTitle: "UUID options",
    inputDescription: "Generate between 1 and 1,000 random version 4 UUIDs.",
    resultTitle: "Generated UUIDs",
    runLabel: "Generate UUIDs",
    modeFields: [],
    fieldUi: {
      count: { hint: "Whole number from 1 to 1,000." },
    },
    examples: [
      { label: "Generate 3 UUIDs", inputs: { count: 3 } },
      { label: "Generate 10 UUIDs", inputs: { count: 10 } },
    ],
    howTo: [
      "Choose how many UUIDs to generate, from 1 to 1000.",
      "Select Generate UUIDs. Each value is a random version 4 identifier.",
      "Copy individual UUIDs or copy/download the full batch.",
    ],
    limitations: [
      "Values are random v4 UUIDs generated with your browser’s secure UUID source.",
      "Generating a batch of 1000 creates 1000 separate values; copy or save what you need before leaving the page.",
      "UUIDs are identifiers, not secrets or authentication tokens.",
    ],
    privacy:
      "UUIDs are generated in your browser and are not sent to ZappyKit or stored automatically.",
    faqs: [
      {
        q: "Are these UUIDs unique?",
        a: "Version 4 UUIDs are randomly generated with enough entropy that collisions are practically negligible. They are not sequential or time-based.",
      },
      {
        q: "Which UUID version is used?",
        a: "Version 4, with the standard version and variant bits set.",
      },
    ],
  },
  base64_converter: {
    layout: "code",
    inputTitle: "Base64 input",
    inputDescription:
      "Encode UTF-8 text or decode Base64 into text or raw bytes.",
    resultTitle: "Base64 output",
    runLabel: "Process Base64",
    modeFields: ["mode"],
    fieldUi: {
      text: {
        placeholder: "Type text to encode, or paste Base64 to decode…",
        hint: "Decode modes expect standard Base64 characters and correct padding.",
        rows: 10,
      },
    },
    optionLabels: {
      mode: {
        encode: "Encode text",
        decode: "Decode to text",
        "decode-bytes": "Decode to bytes",
      },
    },
    examples: [
      { label: "Encode “hello”", inputs: { text: "hello", mode: "encode" } },
      { label: "Decode to text", inputs: { text: "aGVsbG8=", mode: "decode" } },
      {
        label: "Decode to bytes",
        inputs: { text: "SGVsbG8h", mode: "decode-bytes" },
      },
    ],
    howTo: [
      "Choose a mode: encode UTF-8 text, decode to UTF-8 text or decode to raw bytes.",
      "Enter or paste the input.",
      "Process Base64, then copy or download the decoded text or inspect the byte preview.",
    ],
    limitations: [
      "Uses standard Base64 with + and / characters. URL-safe Base64 is not converted automatically.",
      "Decoding to text requires valid UTF-8 and fails for arbitrary binary data — use Decode to bytes instead.",
      "Invalid characters or incorrect padding are rejected.",
    ],
    privacy:
      "Encoding and decoding happen locally in your browser. Input is not uploaded.",
    faqs: [
      {
        q: "Why does Decode to text fail for an image?",
        a: "Images contain arbitrary binary bytes, which often are not valid UTF-8. Switch to Decode to bytes to inspect the numeric bytes.",
      },
      {
        q: "Should I add padding manually?",
        a: "Yes. Standard Base64 padding with = is required by this decoder.",
      },
    ],
  },
  url_converter: {
    layout: "code",
    inputTitle: "URL component",
    inputDescription:
      "Encode or decode a single URL component such as a query value or path segment.",
    resultTitle: "URL output",
    runLabel: "Process URL component",
    modeFields: ["mode"],
    fieldUi: {
      text: {
        placeholder: "hello world",
        hint: "This encodes or decodes components, not an entire URL.",
        rows: 6,
      },
    },
    optionLabels: {
      mode: { encode: "Encode component", decode: "Decode component" },
    },
    examples: [
      {
        label: "Encode a space",
        inputs: { text: "hello world", mode: "encode" },
      },
      {
        label: "Decode a space",
        inputs: { text: "hello%20world", mode: "decode" },
      },
      {
        label: "Decode Unicode",
        inputs: { text: "%E4%B8%96%E7%95%8C", mode: "decode" },
      },
    ],
    howTo: [
      "Choose Encode component or Decode component.",
      "Enter one URL component, such as a search term or path segment.",
      "Process the component and copy the result.",
    ],
    limitations: [
      "Uses encodeURIComponent/decodeURIComponent semantics, so reserved characters such as / ? & and = are encoded when encoding.",
      "To encode a complete URL while keeping its structure, encode individual components instead.",
      "Malformed percent-encoding is rejected with a readable error.",
    ],
    privacy:
      "URL encoding and decoding happen in your browser. Input is not transmitted.",
    faqs: [
      {
        q: "Why is my full URL being escaped?",
        a: "This tool encodes components. If you include :// and path separators, they are treated as ordinary characters and encoded too.",
      },
      {
        q: "What is the difference between %20 and +?",
        a: "encodeURIComponent produces %20 for spaces. The + form is used by some form-encoding schemes and is not converted automatically here.",
      },
    ],
  },
  csv_inspector: {
    layout: "file",
    inputTitle: "CSV data",
    inputDescription:
      "Paste CSV text to inspect rows, columns, headers and missing values.",
    resultTitle: "CSV structure",
    runLabel: "Inspect CSV",
    modeFields: ["header"],
    fieldUi: {
      text: {
        placeholder: "name,age\nAda,36\nLin,",
        hint: "Quoted fields and commas inside quotes are supported.",
        rows: 11,
      },
    },
    optionLabels: {
      header: {
        yes: "First row is a header",
        no: "No header row",
        auto: "Detect automatically",
      },
    },
    examples: [
      {
        label: "CSV with a header",
        inputs: { text: "name,age\nAda,36\nLin,", header: "yes" },
      },
      {
        label: "No header row",
        inputs: { text: "Ada,36\nLin,41", header: "no" },
      },
      {
        label: "Quoted fields",
        inputs: {
          text: 'name,city\n"Doe, Jane",\nBob,Paris',
          header: "yes",
        },
      },
    ],
    howTo: [
      "Paste CSV text or choose one of the examples.",
      "Choose whether the first row is a header, there is no header, or let ZappyKit detect it.",
      "Select Inspect CSV to see row and column counts, headers and missing values per column.",
    ],
    limitations: [
      "The inspector accepts CSV text in the browser; it does not open XLSX or other spreadsheet formats.",
      "Comma-separated fields are supported; alternate delimiters are not selectable yet.",
      "Empty lines are skipped and missing values are counted for the widest row.",
    ],
    privacy:
      "Pasted CSV stays in your browser while it is inspected. Nothing is uploaded or saved automatically.",
    faqs: [
      {
        q: "How is a missing value counted?",
        a: "A cell counts as missing when it is absent or contains only whitespace in a data row. The result reports a count for each column.",
      },
      {
        q: "What does auto header detection do?",
        a: "It treats the first row as a header when it contains at least one non-numeric value over a numeric value in the next row. Choose Yes or No to override it.",
      },
    ],
  },

  pdf_inspector: {
    layout: "file",
    inputTitle: "PDF file",
    inputDescription:
      "Choose a PDF to inspect its metadata, pages and dimensions locally.",
    resultTitle: "PDF information",
    runLabel: "Inspect PDF",
    modeFields: [],
    fieldUi: {
      bytes: {
        hint: "PDF up to 16 MB. Encrypted or corrupted files are rejected.",
      },
    },
    examples: [],
    howTo: [
      "Choose a PDF file from this device or drop it into the file area.",
      "Select Inspect PDF to read the title, author, page count, page sizes and rotation.",
      "Review page dimensions and download or copy the inspection result if needed.",
    ],
    limitations: [
      "Password-protected or encrypted PDFs are rejected; access controls are never bypassed.",
      "Inspection reads document structure and metadata; it does not render page images.",
    ],
    privacy:
      "Your PDF is read locally in your browser for inspection. It is not uploaded.",
    faqs: [
      {
        q: "Does this upload my PDF?",
        a: "No. The PDF bytes stay in browser memory while this page inspects them and are cleared when you leave or the temporary file expires.",
      },
      {
        q: "Why can't I inspect an encrypted PDF?",
        a: "ZappyKit does not bypass document passwords or encryption. Remove protection in a trusted PDF app first.",
      },
    ],
  },
  pdf_page_previewer: {
    layout: "file",
    inputTitle: "PDF pages",
    inputDescription:
      "Choose a PDF and pages to preview in the browser's secure PDF viewer.",
    resultTitle: "Page preview",
    runLabel: "Prepare preview",
    modeFields: [],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: { hint: "Examples: 1, 1-3, all, last.", singleLine: true },
    },
    examples: [],
    howTo: [
      "Choose a PDF file and enter pages such as 1, 2-4 or all.",
      "Select Prepare preview to validate the PDF and load the selected pages.",
      "Use the preview controls for page navigation, zoom, fit and fullscreen.",
    ],
    limitations: [
      "Page rendering is provided by your browser's built-in PDF viewer; exact controls vary by browser.",
      "Encrypted PDFs are rejected rather than opened without authorization.",
    ],
    privacy:
      "The PDF and preview stay on this device. The preview uses a temporary in-memory URL that is revoked when you reset or leave.",
    faqs: [
      {
        q: "Why does the preview look different in different browsers?",
        a: "ZappyKit delegates PDF rendering to the browser's native PDF engine to avoid downloading a large PDF renderer. Browser viewers differ slightly.",
      },
      {
        q: "Can I preview a password-protected PDF?",
        a: "No. Encrypted PDFs are rejected by the engine.",
      },
    ],
  },
  pdf_page_extractor: {
    layout: "file",
    inputTitle: "Extract PDF pages",
    inputDescription:
      "Choose a PDF and page numbers or ranges to copy into a new document.",
    resultTitle: "Extracted PDF",
    runLabel: "Extract pages",
    modeFields: [],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: {
        hint: "Examples: 1, 3-5, last. Order is sorted ascending.",
        singleLine: true,
      },
    },
    examples: [],
    howTo: [
      "Choose the source PDF.",
      "Enter pages such as 1, 3-5 or last.",
      "Select Extract pages, preview the new PDF and download it.",
    ],
    limitations: [
      "Extracted pages are copied in ascending page order.",
      "Encrypted PDFs are rejected. Attachments and JavaScript are not processed.",
    ],
    privacy:
      "Extraction happens locally in your browser. The new PDF is stored in temporary browser memory and is not uploaded.",
    faqs: [
      {
        q: "Does extraction reduce quality?",
        a: "Pages are copied structurally into a new PDF document, so page content is preserved without rasterizing.",
      },
      {
        q: "Can I send the extracted PDF to a merge tool?",
        a: "Use the result actions to open compatible ZappyKit tools without re-uploading; the temporary file reference is local to this browser session.",
      },
    ],
  },
  pdf_page_rotator: {
    layout: "file",
    inputTitle: "Rotate PDF pages",
    inputDescription:
      "Choose a PDF, the pages to rotate and a clockwise rotation amount.",
    resultTitle: "Rotated PDF",
    runLabel: "Rotate pages",
    modeFields: ["degrees"],
    fieldUi: {
      bytes: { hint: "PDF up to 16 MB." },
      pages: { hint: "Examples: all, 1, 2-4, last.", singleLine: true },
    },
    optionLabels: {
      degrees: {
        "90": "90° clockwise",
        "180": "180°",
        "270": "270° clockwise",
      },
    },
    examples: [],
    howTo: [
      "Choose the source PDF and select which pages to rotate.",
      "Choose 90°, 180° or 270° clockwise.",
      "Select Rotate pages, then preview or download the rotated document.",
    ],
    limitations: [
      "Rotation adjusts each page's rotation attribute without rasterizing content.",
      "Encrypted PDFs are rejected.",
    ],
    privacy:
      "Rotation runs locally in your browser and the resulting PDF stays on this device.",
    faqs: [
      {
        q: "Is rotation applied per page?",
        a: "Yes. Enter one page, a range or all to choose exactly which pages rotate.",
      },
      {
        q: "Can I rotate pages repeatedly?",
        a: "Yes, each run adds to the existing page rotation modulo 360 degrees.",
      },
    ],
  },
  image_resizer: {
    layout: "file",
    inputTitle: "Resize image",
    inputDescription:
      "Choose an image and set width, height or a scale factor. Use 0 to leave a dimension automatic.",
    resultTitle: "Resized image",
    runLabel: "Resize image",
    modeFields: ["fit"],
    fieldUi: {
      bytes: { hint: "PNG, JPEG or WebP up to 16 MB." },
      width: { hint: "Target width in pixels; 0 derives it from height." },
      height: { hint: "Target height in pixels; 0 derives it from width." },
      scale: {
        hint: "Optional multiplier such as 0.5 or 2; overrides width/height.",
      },
    },
    optionLabels: {
      fit: {
        stretch: "Stretch to exact size",
        contain: "Contain with transparent padding",
        cover: "Cover and center-crop",
      },
    },
    examples: [],
    howTo: [
      "Choose a PNG, JPEG or WebP image.",
      "Enter a width, height or scale factor and choose a fit mode.",
      "Select Resize image to preview and download the result with real size details.",
    ],
    limitations: [
      "Resizing uses bilinear sampling and outputs PNG or JPEG (WebP in browsers with Canvas).",
      "Very large images above 16 megapixels or 12,000 pixels per side are rejected.",
    ],
    privacy:
      "Your image is decoded and resized locally in your browser. It is never uploaded.",
    faqs: [
      {
        q: "What does scale do?",
        a: "A non-zero scale factor multiplies both dimensions and takes priority over width and height.",
      },
      {
        q: "Will JPEG transparency be preserved?",
        a: "JPEG does not support transparency, so transparent pixels are flattened onto white when encoding JPEG.",
      },
    ],
  },
  image_compressor: {
    layout: "file",
    inputTitle: "Compress image",
    inputDescription:
      "Choose an image, output format and quality to reduce file size.",
    resultTitle: "Compressed image",
    runLabel: "Compress image",
    modeFields: ["format"],
    fieldUi: {
      bytes: { hint: "PNG, JPEG or WebP up to 16 MB." },
      quality: { hint: "1–100. Lower values usually create smaller files." },
    },
    optionLabels: {
      format: { jpeg: "JPEG", png: "PNG (lossless)", webp: "WebP (browser)" },
    },
    examples: [],
    howTo: [
      "Choose the image you want to compress.",
      "Pick an output format and adjust quality.",
      "Select Compress image and compare original and result sizes before downloading.",
    ],
    limitations: [
      "WebP encoding is available only in browsers with Canvas WebP support.",
      "Actual size reduction depends on the image; ZappyKit reports the real size, never a guarantee.",
    ],
    privacy:
      "Compression runs locally in your browser. The image and result are not uploaded.",
    faqs: [
      {
        q: "Which format should I choose?",
        a: "JPEG is usually smallest for photos, PNG preserves lossless detail and transparency, and WebP often balances both where the browser supports encoding.",
      },
      {
        q: "Why did my file get larger?",
        a: "Re-encoding or converting formats can increase size for some images. ZappyKit shows the measured change before you download.",
      },
    ],
  },
  image_converter: {
    layout: "file",
    inputTitle: "Convert image",
    inputDescription:
      "Choose an image and a target format. PNG, JPEG and WebP output are supported.",
    resultTitle: "Converted image",
    runLabel: "Convert image",
    modeFields: ["format"],
    fieldUi: {
      bytes: {
        hint: "PNG, JPEG, WebP, GIF, BMP, AVIF or HEIC where the browser can decode it.",
      },
      quality: { hint: "Used for JPEG and WebP encoding." },
    },
    optionLabels: {
      format: { png: "PNG", jpeg: "JPEG", webp: "WebP (browser)" },
    },
    examples: [],
    howTo: [
      "Choose the image to convert.",
      "Pick PNG, JPEG or WebP and set quality for lossy formats.",
      "Select Convert image, review the preview and download the converted file.",
    ],
    limitations: [
      "Only PNG, JPEG and WebP encoding are supported in this phase; animated images are flattened to the first frame.",
      "Node/API environments support PNG and JPEG encoding; WebP output requires a browser Canvas.",
    ],
    privacy:
      "Conversion runs locally in your browser. The image is not uploaded.",
    faqs: [
      {
        q: "Which input formats can I use?",
        a: "PNG, JPEG and WebP work in all supported runtimes; browsers with Canvas decoding can also read GIF, BMP, AVIF and some HEIC files.",
      },
      {
        q: "Is metadata preserved?",
        a: "No. Output is re-encoded from pixels and does not carry EXIF metadata; orientation is applied to the pixels.",
      },
    ],
  },
  image_cropper: {
    layout: "file",
    inputTitle: "Crop image",
    inputDescription:
      "Choose an image and enter the top-left corner and size of the crop rectangle.",
    resultTitle: "Cropped image",
    runLabel: "Crop image",
    modeFields: [],
    fieldUi: {
      bytes: { hint: "PNG, JPEG or WebP up to 16 MB." },
      x: { hint: "Distance in pixels from the left edge." },
      y: { hint: "Distance in pixels from the top edge." },
      width: { hint: "Crop width in pixels." },
      height: { hint: "Crop height in pixels." },
    },
    examples: [],
    howTo: [
      "Choose an image and note its dimensions in the example hint.",
      "Enter the left, top, width and height of the area to keep.",
      "Select Crop image to preview and download the cropped result.",
    ],
    limitations: [
      "The crop rectangle must fit entirely inside the image.",
      "Crops use whole pixels and preserve the input format for PNG/JPEG; other inputs output PNG.",
    ],
    privacy:
      "Cropping runs locally in your browser and your image is not uploaded.",
    faqs: [
      {
        q: "What happens if the rectangle is outside the image?",
        a: "The tool rejects the crop with a clear error instead of padding or guessing dimensions.",
      },
      {
        q: "Can I use this to create social media sizes?",
        a: "Yes. Enter the exact width and height after choosing the crop offset.",
      },
    ],
  },
  archive_zip_creator: {
    layout: "file",
    inputTitle: "Create ZIP archive",
    inputDescription:
      "Add one or more files, optionally rename entries and choose compression.",
    resultTitle: "ZIP archive",
    runLabel: "Create ZIP archive",
    modeFields: ["compression"],
    fieldUi: {
      files: { hint: "Up to 20 files, 16 MB each. Entry names are sanitized." },
    },
    optionLabels: {
      compression: {
        deflate: "Deflate (smaller)",
        store: "Store (no compression)",
      },
    },
    examples: [],
    howTo: [
      "Add files with the file picker or drag and drop (multiple selection supported).",
      "Choose Deflate or Store compression.",
      "Select Create ZIP archive, review entries and download the archive.",
    ],
    limitations: [
      "Up to 20 entries per archive; nested archives are allowed as entries but are not expanded.",
      "Entry paths are sanitized to prevent traversal in downstream extraction tools.",
    ],
    privacy: "Files are packaged locally in your browser. Nothing is uploaded.",
    faqs: [
      {
        q: "Can I include folders?",
        a: "Use file names with forward slashes such as folder/name.txt when adding files; unsafe paths are rejected.",
      },
      {
        q: "What happens if two files have the same name?",
        a: "ZappyKit automatically adds a numeric suffix so every entry is preserved without overwriting.",
      },
    ],
  },
  archive_zip_inspector: {
    layout: "file",
    inputTitle: "Inspect ZIP archive",
    inputDescription:
      "Choose a ZIP file to list entries, sizes and safety warnings without extracting.",
    resultTitle: "Archive inspection",
    runLabel: "Inspect ZIP",
    modeFields: [],
    fieldUi: {
      bytes: { hint: "ZIP up to 16 MB. Entries are never decompressed here." },
    },
    examples: [],
    howTo: [
      "Choose a ZIP file.",
      "Select Inspect ZIP to read its central directory.",
      "Review entry names, compression ratios, nested archive flags and safety warnings.",
    ],
    limitations: [
      "Inspection reads the central directory only; it does not extract or preview entry contents.",
      "Encrypted entries, traversal paths and suspicious compression ratios are flagged.",
    ],
    privacy:
      "ZIP inspection runs locally in your browser and the archive is not uploaded.",
    faqs: [
      {
        q: "What is a compression ratio warning?",
        a: "A very high ratio can indicate a compression bomb. ZappyKit flags entries whose uncompressed size is far larger than their compressed size.",
      },
      {
        q: "Does a safe inspection mean the archive is trusted?",
        a: "It means no structural path or limit issue was detected. Always treat files from unknown sources cautiously.",
      },
    ],
  },
  csv_to_json: {
    layout: "code",
    inputTitle: "CSV or TSV input",
    inputDescription:
      "Paste delimited text to convert it into a JSON array of records.",
    resultTitle: "JSON records",
    runLabel: "Convert to JSON",
    modeFields: ["delimiter", "header", "typing"],
    fieldUi: {
      text: {
        hint: "Up to 2,000,000 characters. Quotes and embedded newlines are supported.",
        rows: 10,
      },
    },
    optionLabels: {
      delimiter: {
        auto: "Auto-detect",
        ",": "Comma",
        ";": "Semicolon",
        "\t": "Tab",
        "|": "Pipe",
      },
      header: { yes: "First row is header", no: "No header row" },
      typing: {
        strings: "Keep as strings",
        auto: "Infer numbers and booleans",
      },
    },
    examples: [],
    howTo: [
      "Paste CSV or delimited text.",
      "Choose delimiter detection, header mode and typing behavior.",
      "Select Convert to JSON, then copy or download the JSON output.",
    ],
    limitations: [
      "Nested structures are not created; each row becomes a flat object.",
      "Input is bounded to 2,000,000 characters to keep local processing responsive.",
    ],
    privacy: "Your CSV is parsed locally in your browser and is not uploaded.",
    faqs: [
      {
        q: "How are duplicate or missing headers handled?",
        a: "Empty headers receive column_N names and prototype-related keys are prefixed for safety.",
      },
      {
        q: "Should I enable smart typing?",
        a: "Keep strings for exact IDs and postal codes. Enable inferring only when you want numbers, booleans and nulls.",
      },
    ],
  },
  json_to_csv: {
    layout: "code",
    inputTitle: "JSON array input",
    inputDescription:
      "Paste an array of JSON objects to convert it into CSV or TSV.",
    resultTitle: "CSV output",
    runLabel: "Convert to CSV",
    modeFields: ["delimiter", "flatten", "formulaProtection"],
    fieldUi: {
      text: {
        hint: "Up to 2,000,000 characters. Prototype-related keys are rejected.",
        rows: 10,
      },
    },
    optionLabels: {
      delimiter: { ",": "Comma", ";": "Semicolon", "\t": "Tab", "|": "Pipe" },
      flatten: {
        no: "Keep top-level columns",
        yes: "Flatten nested objects with dots",
      },
      formulaProtection: {
        yes: "Prefix formula cells with '",
        no: "Write values unchanged",
      },
    },
    examples: [],
    howTo: [
      "Paste a JSON array of objects (or an object with a rows array).",
      "Choose delimiter, flattening and spreadsheet formula protection.",
      "Select Convert to CSV and copy or download the output.",
    ],
    limitations: [
      "Every item must be an object; nested arrays become semicolon-joined strings.",
      "Formula protection prefixes values starting with =, +, -, @, tab or carriage return with an apostrophe.",
    ],
    privacy:
      "Your JSON is converted locally in your browser and is not uploaded.",
    faqs: [
      {
        q: "Why does my CSV cell start with an apostrophe?",
        a: "Spreadsheet apps execute cells beginning with =, +, - or @. The prefix neutralizes formula injection when you open the CSV in Excel or Google Sheets.",
      },
      {
        q: "Are columns unioned across all rows?",
        a: "Yes. The header row includes every column found in any object; missing values become empty cells.",
      },
    ],
  },
  text_encoding_converter: {
    layout: "file",
    inputTitle: "Text encoding conversion",
    inputDescription:
      "Convert pasted text or a text file between UTF-8, UTF-16 and Windows-1252.",
    resultTitle: "Converted text",
    runLabel: "Convert encoding",
    modeFields: ["from", "to", "includeBom"],
    fieldUi: {
      bytes: {
        hint: "Optional text file up to 16 MB. Leave empty when pasting text.",
      },
      text: {
        hint: "Paste text in the source encoding; leave empty when choosing a file.",
        rows: 7,
      },
    },
    optionLabels: {
      from: {
        auto: "Auto-detect (BOM / UTF-8)",
        "utf-8": "UTF-8",
        "utf-16le": "UTF-16 LE",
        "utf-16be": "UTF-16 BE",
        "windows-1252": "Windows-1252",
      },
      to: {
        "utf-8": "UTF-8",
        "utf-16le": "UTF-16 LE",
        "utf-16be": "UTF-16 BE",
        "windows-1252": "Windows-1252",
      },
      includeBom: {
        auto: "Auto (BOM for UTF-16)",
        yes: "Include BOM",
        no: "No BOM",
      },
    },
    examples: [],
    howTo: [
      "Paste text or choose a text file.",
      "Choose the source and target encodings and byte-order-mark behavior.",
      "Select Convert encoding to preview the decoded text and download the converted file.",
    ],
    limitations: [
      "Characters not representable in Windows-1252 become question marks.",
      "Auto-detection recognizes BOMs and validates UTF-8; other encodings should be chosen explicitly.",
    ],
    privacy:
      "Encoding conversion runs locally in your browser and your text is not uploaded.",
    faqs: [
      {
        q: "When should I choose Windows-1252?",
        a: "Choose it for legacy European text files that are not valid UTF-8, then convert them to UTF-8.",
      },
      {
        q: "Why is a BOM added to UTF-16?",
        a: "UTF-16 byte order is signaled by a BOM. Auto mode includes one for UTF-16 output and omits it for UTF-8.",
      },
    ],
  },
  media_metadata_inspector: {
    layout: "file",
    inputTitle: "Media file",
    inputDescription:
      "Choose an audio or video file to inspect its container metadata locally.",
    resultTitle: "Media metadata",
    runLabel: "Inspect media",
    modeFields: [],
    fieldUi: {
      bytes: {
        hint: "WAV, MP3, MP4/M4A/MOV, OGG or FLAC up to 16 MB. WebM metadata uses browser fallback.",
      },
    },
    examples: [],
    howTo: [
      "Choose an audio or video file.",
      "Select Inspect media to read format, duration, bitrate, codecs and track details.",
      "Review the metadata table; no media is uploaded or decoded into frames.",
    ],
    limitations: [
      "This phase parses headers only for WAV, MP3, MP4/M4A/MOV, OGG and FLAC; WebM metadata may be unavailable.",
      "FFmpeg.wasm is not loaded globally, so codec conversion and advanced media editing are not part of this tool.",
    ],
    privacy:
      "Media headers are read locally in your browser. Your file is not uploaded.",
    faqs: [
      {
        q: "Why is duration missing for some files?",
        a: "Some containers (such as WebM) or malformed files do not expose enough header information to the local parser. The result lists any limitation as a warning.",
      },
      {
        q: "Does this convert or compress media?",
        a: "No. This reference tool inspects metadata only; media conversion belongs to later catalog phases.",
      },
    ],
  },
  text_diff: {
    layout: "text",
    inputTitle: "Compare two versions",
    inputDescription:
      "Paste an original and an updated version to see added, removed and unchanged lines.",
    resultTitle: "Line changes",
    runLabel: "Compare text",
    modeFields: [],
    fieldUi: {
      before: {
        placeholder: "Original text…",
        hint: "Up to 20,000 characters.",
        rows: 10,
      },
      after: {
        placeholder: "Updated text…",
        hint: "Up to 20,000 characters.",
        rows: 10,
      },
    },
    examples: [
      {
        label: "One changed word",
        inputs: { before: "Hello\nworld", after: "Hello\nZappyKit" },
      },
      {
        label: "Added lines",
        inputs: {
          before: "First line\nSecond line",
          after: "First line\nInserted line\nSecond line",
        },
      },
    ],
    howTo: [
      "Paste the original text into the left panel and the updated text into the right panel.",
      "Select Compare text to run a line-by-line comparison.",
      "Review added lines in green and removed lines in red. Copy or download the structured result if needed.",
    ],
    limitations: [
      "Compares complete lines; changes within a line are shown as a removed line followed by an added line.",
      "Each input is limited to 20,000 characters.",
      "Whitespace differences inside a line are preserved and count as changes.",
    ],
    privacy:
      "Both text versions are compared locally in your browser and are not uploaded.",
    faqs: [
      {
        q: "Are changes highlighted inside a line?",
        a: "No. The analyzer groups whole lines as added, removed or unchanged, which is easier to read for most edits.",
      },
      {
        q: "Does line order matter?",
        a: "Yes. This is a line diff, so moving a line can appear as a removal and an addition.",
      },
    ],
  },
  ...imageToolUi,
  ...pdfToolUi,
  ...mediaToolUi,
};

import { converterToolUi } from "./converter-tool-ui";
import { developerToolUi } from "./developer-tool-ui";
import { generatorToolUi } from "./generator-tool-ui";
import { getTool } from "@utilora/tool-registry";

export const toolUi: Record<string, ToolUiConfig> = {
  ...baseToolUi,
  ...converterToolUi,
  ...developerToolUi,
  ...generatorToolUi,
  ...calculatorToolUi,
  ...textToolUi,
  ...fileToolUi,
};

const phase2ToolIds = [
  "pdf_inspector",
  "pdf_page_previewer",
  "pdf_page_extractor",
  "pdf_page_rotator",
  "image_resizer",
  "image_compressor",
  "image_converter",
  "image_cropper",
  "archive_zip_creator",
  "archive_zip_inspector",
  "csv_to_json",
  "json_to_csv",
  "text_encoding_converter",
  "media_metadata_inspector",
  "pdf_merge",
  "pdf_split",
  "pdf_delete_pages",
  "pdf_reorder_pages",
  "pdf_reverse_pages",
  "pdf_duplicate_pages",
  "pdf_insert_pages",
  "pdf_crop",
  "pdf_resize",
  "pdf_organize",
  "pdf_jpg_to_pdf",
  "pdf_png_to_pdf",
  "pdf_webp_to_pdf",
  "pdf_tiff_to_pdf",
  "pdf_svg_to_pdf",
  "pdf_images_to_pdf",
  "pdf_to_jpg",
  "pdf_to_png",
  "pdf_to_webp",
  "pdf_to_text",
  "pdf_to_word",
  "pdf_to_excel",
  "pdf_to_powerpoint",
  "pdf_extract_images",
  "pdf_edit",
  "pdf_add_page_numbers",
  "pdf_add_watermark",
  "pdf_add_header_footer",
  "pdf_annotate",
  "pdf_sign",
  "pdf_fill_forms",
  "pdf_flatten",
  "pdf_redact",
  "pdf_edit_metadata",
  "pdf_compress",
  "pdf_compress_to_size",
  "pdf_protect",
  "pdf_unlock",
  "pdf_ocr",
  "pdf_repair",
  "pdf_compare",
] as const;

for (const id of phase2ToolIds) {
  const config = toolUi[id];
  const tool = getTool(id);
  if (config && tool && config.examples.length === 0)
    config.examples = [
      {
        label: "Load example",
        inputs: { ...(tool.example as Record<string, unknown>) },
      },
    ];
}

export function getToolUi(id: string): ToolUiConfig | undefined {
  return toolUi[id];
}
