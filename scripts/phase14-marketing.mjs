#!/usr/bin/env node
/**
 * Phase 14 marketing generator — One Tool a Day launch preparation.
 *
 * Usage:
 *   node --experimental-strip-types scripts/phase14-marketing.mjs
 *   node --experimental-strip-types scripts/phase14-marketing.mjs --skip-execute
 *
 * Writes only marketing/content files:
 *   - marketing/one-tool-a-day/priority-tools.json
 *   - marketing/one-tool-a-day/priority-tools.csv
 *   - docs/launch-priority-tools.json
 *   - docs/90_DAY_MARKETING_PLAN.md
 *
 * The script never posts, schedules, deploys or uploads anything. It reads the
 * canonical registry and existing marketing metadata, validates selected tools,
 * runs each selected tool's reference example through @utilora/tool-runtime in
 * Node (unless --skip-execute is passed), and emits deterministic content.
 */
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  categories,
  registry,
  validateRegistry,
} from "../packages/tool-registry/index.ts";
import { exampleOutputs } from "../packages/tool-registry/examples.ts";
import { IMAGE_MARKETING_SCENARIOS } from "../packages/tool-registry/image-marketing.ts";
import { execute } from "../packages/tool-runtime/index.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const MARKETING_DIR = join(ROOT, "marketing/one-tool-a-day");
const SITE = "https://utilora.com";
const CAMPAIGN = "one-tool-a-day";
const SKIP_EXECUTE = process.argv.includes("--skip-execute");
const TODAY = "2026-12-24"; // fixed documentation date; not a runtime clock read

// ---------------------------------------------------------------------------
// Selection: weighted by search intent, usefulness and demonstration potential.
// Category keys match the canonical registry categories. Each list is ordered
// by priority; the final launch order round-robins across divisions so the
// 90-day calendar shows every division in the first week.
// ---------------------------------------------------------------------------
const DIVISIONS = {
  pdf: {
    label: "PDF",
    tags: ["#PDF", "#PDFTools", "#DocumentTools"],
    tools: [
      "pdf_compress",
      "pdf_merge",
      "pdf_to_jpg",
      "pdf_to_word",
      "pdf_unlock",
      "pdf_split",
      "pdf_jpg_to_pdf",
      "pdf_to_png",
      "pdf_protect",
      "pdf_page_rotator",
      "pdf_page_extractor",
      "pdf_redact",
      "pdf_sign",
      "pdf_to_text",
      "pdf_ocr",
      "pdf_png_to_pdf",
    ],
  },
  image: {
    label: "Image",
    tags: ["#ImageTools", "#PhotoTools", "#ConvertImages"],
    tools: [
      "image_compressor",
      "jpg_to_png",
      "png_to_jpg",
      "heic_to_jpg",
      "image_resizer",
      "image_remove_background",
      "jpg_to_webp",
      "png_to_webp",
      "image_cropper",
      "heic_to_png",
      "image_converter",
      "image_compress_to_size",
      "image_remove_metadata",
      "image_upscale",
      "image_remove_object",
      "image_change_background",
      "webp_to_jpg",
      "passport_photo",
      "image_watermark",
      "image_ocr",
    ],
  },
  text: {
    label: "Text",
    tags: ["#TextTools", "#WritingTools", "#Productivity"],
    tools: [
      "word_counter",
      "character_counter",
      "case_converter",
      "remove_duplicate_lines",
      "remove_empty_lines",
      "text_diff",
      "remove_special_characters",
      "uppercase_converter",
      "lowercase_converter",
      "title_case_converter",
      "find_replace",
      "reading_time",
      "readability_analyzer",
      "keyword_frequency",
      "markdown_to_html",
      "lorem_ipsum_generator",
      "text_slug_generator",
    ],
  },
  files: {
    label: "Files",
    tags: ["#FileTools", "#FileConversion", "#Productivity"],
    tools: [
      "archive_zip_extractor",
      "gzip_compressor",
      "file_checksum",
      "file_type_detector",
      "duplicate_file_finder",
      "bulk_file_renamer",
      "archive_zip_creator",
      "csv_to_json",
      "json_to_csv",
      "csv_to_xlsx",
      "xlsx_to_csv",
      "txt_to_docx",
      "docx_to_txt",
      "file_checksum_verifier",
    ],
  },
  calculators: {
    label: "Calculators",
    tags: ["#Calculator", "#MathTools", "#Calculators"],
    tools: [
      "percentage_calculator",
      "basic_calculator",
      "scientific_calculator",
      "percentage_increase_calculator",
      "percentage_decrease_calculator",
      "reverse_percentage_calculator",
      "fraction_calculator",
      "average_calculator",
      "age_calculator",
      "date_difference_calculator",
      "days_between_dates_calculator",
      "quadratic_equation_solver",
      "pythagorean_theorem_calculator",
      "circle_area_calculator",
      "gpa_calculator",
      "ohms_law_calculator",
      "standard_deviation_calculator",
    ],
  },
  converters: {
    label: "Converters",
    tags: ["#Converters", "#UnitConverter", "#Measurement"],
    tools: [
      "unit_converter",
      "currency_converter",
      "convert_units",
      "conversion_table",
      "convert_multiple_units",
      "batch_convert_units",
      "cooking_converter",
      "digital_converter",
      "regional_converter",
      "design_converter",
      "engineering_converter",
      "construction_converter",
      "scientific_converter",
      "aviation_converter",
      "electronics_converter",
    ],
  },
  developer: {
    label: "Developer",
    tags: ["#DeveloperTools", "#WebDev", "#Coding"],
    tools: [
      "json_formatter",
      "base64_converter",
      "sha256_checksum",
      "url_converter",
      "developer_json",
      "developer_code",
      "developer_encoding",
      "developer_crypto",
      "developer_web",
      "developer_api",
      "developer_database",
      "developer_debugging",
      "developer_devops",
    ],
  },
  generators: {
    label: "Generators",
    tags: ["#Generators", "#Productivity", "#GeneratorTools"],
    tools: [
      "qr_generator",
      "generator_random",
      "generator_codes",
      "uuid_generator",
      "generator_documents",
      "generator_data",
      "generator_text",
      "generator_design",
      "generator_education",
      "generator_everyday",
    ],
  },
  finance: {
    label: "Finance",
    tags: ["#FinanceTools", "#MoneyTools", "#Calculators"],
    tools: [
      "mortgage_calculator",
      "investment_growth",
      "retirement_savings",
      "universal_loan",
      "personal_loan",
      "compound_interest",
      "salary_calculator",
      "income_tax",
      "tip_calculator",
      "bill_split",
      "auto_loan",
      "student_loan",
      "credit_card_payoff",
      "retirement_income",
      "fire_calculator",
      "monthly_budget",
      "savings_goal",
      "debt_snowball",
    ],
  },
  daily: {
    label: "Daily",
    tags: ["#DailyTools", "#Productivity", "#Everyday"],
    tools: [
      "online_stopwatch",
      "countdown_timer",
      "pomodoro_timer",
      "unit_price_comparison",
      "alarm_clock",
      "todo_list",
      "habit_tracker",
      "timesheet_calculator",
      "interval_timer",
      "kitchen_timer",
      "meal_cost_calculator",
      "recipe_serving_adjuster",
      "discount_comparison",
      "travel_budget_planner",
      "grocery_list",
      "electricity_cost_calculator",
    ],
  },
  video: {
    label: "Video",
    tags: ["#VideoTools", "#VideoEditing", "#ContentCreation"],
    tools: [
      "video_trim_planner",
      "video_compressor",
      "video_to_gif_planner",
      "video_subtitle_editor",
      "compress_video_to_target_size",
      "video_cutter_planner",
      "video_merger_planner",
      "video_splitter_planner",
      "video_aspect_ratio_changer",
      "video_speed_planner",
      "video_thumbnail_generator",
      "gif_optimizer",
    ],
  },
  audio: {
    label: "Audio",
    tags: ["#AudioTools", "#AudioEditing", "#Podcasting"],
    tools: [
      "audio_trimmer",
      "universal_audio_converter",
      "audio_waveform_generator",
      "silence_remover",
      "audio_merger",
      "audio_fade",
      "audio_speed_changer",
      "audio_pitch_changer",
      "audio_volume_booster",
      "audio_normalizer",
      "audio_metadata_inspector",
      "audio_cutter",
      "audio_spectrum_analyzer",
      "audio_tone_generator",
    ],
  },
};

const ROTATION_ORDER = [
  "pdf",
  "image",
  "text",
  "calculators",
  "converters",
  "finance",
  "developer",
  "generators",
  "daily",
  "video",
  "audio",
  "files",
];

// Extra verified examples only where the requirement names specific unit
// conversions and the single registry tool covers all of them via capabilities.
// These are executed through the same runtime and stored as additionalVerifiedExamples.
const EXTRA_DEMO_VARIANTS = {
  unit_converter: [
    {
      label: "kg → lb",
      input: {
        capability: "a_mass",
        value: 1,
        from: "kg",
        to: "lb",
        precision: 6,
        notation: "auto",
        locale: "en-US",
      },
    },
    {
      label: "°C → °F",
      input: {
        capability: "a_temperature",
        value: 25,
        from: "C",
        to: "F",
        precision: 6,
        notation: "auto",
        locale: "en-US",
      },
    },
    {
      label: "in → cm",
      input: {
        capability: "a_length",
        value: 12,
        from: "in",
        to: "cm",
        precision: 6,
        notation: "auto",
        locale: "en-US",
      },
    },
  ],
};

// ---------------------------------------------------------------------------
// Curated hooks/captions for the highest-intent and explicitly required tools.
// All values refer to the actual registry example or documented behavior.
// Everything else is generated from the real name/description/example/output.
// ---------------------------------------------------------------------------
const CONTENT_OVERRIDES = {
  pdf_compress: {
    hook: "Compress a sample PDF in the browser and read the real before/after size report before downloading.",
    caption:
      "Compress PDF: run the documented balanced preset on a sample PDF. The reference result kept the original when no smaller output was found, and the tool reports the real size either way.",
    tutorialTitle: "Compress PDF: balanced preset with an honest size report",
  },
  pdf_merge: {
    hook: "Merge two sample PDFs into one 4-page document and check the result in the browser.",
    caption:
      "Merge PDF: combine two sample PDFs in your chosen order and verify the merged page count before export. The reference example returns a 4-page merged.pdf.",
    tutorialTitle: "Merge PDF: combine two PDFs and verify the page count",
  },
  pdf_to_jpg: {
    hook: "Turn PDF pages into JPG images in the browser — the reference example renders page 1 at 150 DPI.",
    caption:
      "PDF to JPG: render PDF pages to JPG images locally in the browser. The example exports page 1 at 150 DPI with a white background.",
    tutorialTitle: "PDF to JPG: export a page at 150 DPI",
  },
  pdf_unlock: {
    hook: "Unlock an authorised password-protected PDF example — no password guessing or cracking.",
    caption:
      "Unlock PDF: open a PDF with a password you are authorised to use. The reference example unlocks a protected sample with the supplied password and reports the result.",
    tutorialTitle: "Unlock PDF: remove protection with an authorised password",
  },
  jpg_to_png: {
    hook: "Convert a sample JPG to a lossless PNG in the browser and inspect the output.",
    caption:
      "JPG to PNG: decode a sample JPEG and encode PNG in the browser while preserving dimensions and applying EXIF orientation.",
    tutorialTitle: "JPG to PNG: convert a photo locally in the browser",
  },
  png_to_jpg: {
    hook: "Convert a sample PNG to JPG and choose the background colour for transparent areas.",
    caption:
      "PNG to JPG: turn a PNG into a JPG with adjustable quality and a solid background colour for transparency.",
    tutorialTitle: "PNG to JPG: convert with quality and background control",
  },
  heic_to_jpg: {
    hook: "Turn a synthetic HEIC photo into JPG locally with the bundled libheif decoder.",
    caption:
      "HEIC to JPG: decode a HEIC example locally in the browser with the bundled libheif + libde265 WASM path, then export a JPG.",
    tutorialTitle: "HEIC to JPG: local iPhone-photo conversion in the browser",
  },
  image_compressor: {
    hook: "Compress a sample image locally and read the real before/after size report — no invented savings.",
    caption:
      "Image compressor: compress a sample image locally and compare the real byte sizes. The report shows actual original and output sizes — no invented savings.",
    tutorialTitle: "Image compressor: real size report, no fake savings",
  },
  image_resizer: {
    hook: "Resize a sample image by width, height or scale with stretch, contain or cover fit.",
    caption:
      "Image resizer: set exact pixel dimensions or a percentage scale, pick stretch/contain/cover fit and export PNG, JPG or WebP locally in the browser.",
    tutorialTitle: "Image resizer: exact dimensions and fit modes",
  },
  image_remove_background: {
    hook: "Remove an image background locally with the U²-Netp model or the documented classical fallback.",
    caption:
      "Image background remover: process a sample PNG locally and export transparent PNG output. Watch which method actually ran — the local U²-Netp model or the classical fallback.",
    tutorialTitle:
      "Image background remover: U²-Netp model vs classical fallback",
  },
  word_counter: {
    hook: "Paste “Hello world!” and get words, characters, paragraphs and reading time in one pass.",
    caption:
      "Word and character counter: the reference input “Hello world!” returns 2 words and 12 characters, plus non-whitespace characters, paragraphs and estimated reading time.",
    tutorialTitle: "Word and character counter: “Hello world!” worked example",
  },
  character_counter: {
    hook: "Count graphemes, code points, UTF-16 units and UTF-8 bytes for “Hello 🌍 é”.",
    caption:
      "Character counter: see user-perceived graphemes, code points, UTF-16 code units and UTF-8 bytes separately — useful when emoji or accents make string length misleading.",
    tutorialTitle: "Character counter: graphemes vs code points vs bytes",
  },
  json_formatter: {
    hook: 'Format {"hello":1} into readable JSON — or minify and validate it in the same tool.',
    caption:
      'JSON formatter and validator: pretty-print, minify or validate JSON text in the browser. The reference example formats {"hello":1} into indented JSON.',
    tutorialTitle: "JSON formatter: format, minify and validate locally",
  },
  base64_converter: {
    hook: "Encode “hello” to Base64 (aGVsbG8=) or decode Base64 back to UTF-8 text.",
    caption:
      "Base64 encoder and decoder: the reference example turns “hello” into aGVsbG8= and can decode Base64 or binary bytes back in the browser.",
    tutorialTitle: "Base64 encoder and decoder: encode “hello” and back",
  },
  qr_generator: {
    hook: "Turn https://utilora.com into a 256px QR code SVG in the browser.",
    caption:
      "QR code generator: encode text or a URL as a QR code SVG. The reference example creates a 256px QR code for https://utilora.com.",
    tutorialTitle: "QR code generator: create a 256px SVG for a URL",
  },
  generator_codes: {
    hook: "Generate a 320px QR code for https://utilora.com with H error correction — plus Wi-Fi, vCard and barcode modes.",
    caption:
      "QR code and barcode generator: the reference example encodes https://utilora.com as a 320px QR code with H error correction. Other modes cover Wi-Fi, vCard, events, Code 128, EAN-13 and more.",
    tutorialTitle: "QR and barcode generator: from URLs to Wi-Fi codes",
  },
  generator_random: {
    hook: "Generate a seeded random number sequence — then switch to secure passwords, passphrases, PINs or API tokens.",
    caption:
      "Password and random generator: the reference example draws 6 seeded random numbers. Use the password, passphrase, PIN, UUID, ULID and API-token modes for secure randomness.",
    tutorialTitle:
      "Password and random generator: secure secrets vs seeded numbers",
  },
  uuid_generator: {
    hook: "Generate three random v4 UUIDs in the browser — the output changes on every run.",
    caption:
      "UUID generator: create random v4 UUIDs in the browser. The values change every run, so treat the recorded snapshot only as a format example.",
    tutorialTitle: "UUID generator: create random v4 identifiers",
  },
  percentage_calculator: {
    hook: "Work out 20% of 150 and see the reference result: 30.",
    caption:
      "Percentage calculator: the documented example (mode=of, a=20, b=150) returns 30. The same tool covers percentage change and percentage difference calculations.",
    tutorialTitle: "Percentage calculator: 20% of 150 and more modes",
  },
  basic_calculator: {
    hook: "Evaluate 12 + 8 × 3 with operator precedence and a safe expression parser (result: 36).",
    caption:
      "Basic calculator: evaluate an arithmetic expression with parentheses, powers and percentages. The reference input 12 + 8 * 3 returns 36.",
    tutorialTitle: "Basic calculator: 12 + 8 * 3 with safe parsing",
  },
  mortgage_calculator: {
    hook: "Estimate monthly costs for a $400,000 home with 20% down, a 6.5% 30-year rate, plus property tax and insurance.",
    caption:
      "Mortgage calculator: estimate the monthly payment, total interest and loan balance for a $400,000 home with $80,000 down at 6.5% over 30 years. The example includes property tax and insurance.",
    tutorialTitle: "Mortgage calculator: $400k home, 20% down, 6.5% rate",
  },
  universal_loan: {
    hook: "Estimate a $25,000 loan at 6.5% over 10 years — the reference result is $283.87 per month.",
    caption:
      "Universal loan calculator: the example ($25,000 principal, 6.5% annual rate, 10 years, monthly payments) returns $283.87 per month and $9,064.39 total interest.",
    tutorialTitle: "Universal loan calculator: payment and total interest",
  },
  personal_loan: {
    hook: "Compare a $15,000 personal loan at 9.5% over 10 years with a $300 origination fee.",
    caption:
      "Personal loan calculator: monthly payment, total interest, total cost, net proceeds and effective annual rate for a $15,000 loan at 9.5% with a $300 fee.",
    tutorialTitle: "Personal loan calculator: include the origination fee",
  },
  investment_growth: {
    hook: "Project $10,000 plus $500 a month at 7% for 10 years with 2.5% inflation and 0.25% fees.",
    caption:
      "Investment growth calculator: with 2.5% inflation and a 0.25% annual fee, the reference example projects a hypothetical $103,544.18 after 10 years ($80,888.55 inflation-adjusted). Projections are illustrative, not guarantees.",
    tutorialTitle:
      "Investment growth calculator: contributions, fees and inflation",
  },
  retirement_savings: {
    hook: "Project retirement savings from age 32 to 65: $50,000 saved, $600 monthly, 7% return, 2.5% inflation and 0.3% fees.",
    caption:
      "Retirement savings calculator: the reference example projects a hypothetical $1,249,411.95 at age 65 and $553,118.39 in inflation-adjusted terms. Not financial advice.",
    tutorialTitle: "Retirement savings calculator: age 32 to 65 projection",
  },
  retirement_income: {
    hook: "See what a $750,000 nest egg yields at a 4% withdrawal rate over 25 years, with 2.5% inflation.",
    caption:
      "Retirement income calculator: the reference example shows a $30,000 annual withdrawal from a $750,000 nest egg at 4%, plus an inflation-adjusted view. Not financial advice.",
    tutorialTitle: "Retirement income calculator: 4% withdrawal example",
  },
  unit_converter: {
    hook: "Convert 1 metre to feet (3.28083989501 ft) — then reuse the same converter for kg→lb and °C→°F.",
    caption:
      "Unit converter: the reference example converts 1 m to 3.28083989501 ft. The same tool covers mass, temperature, area, volume, speed and more — try kg→lb or °C→°F from the capability selector.",
    tutorialTitle: "Unit converter: metres to feet, kg to lb, °C to °F",
  },
  convert_units: {
    hook: "Type “100 cm to inches” in plain language and get 39.3700787402 in with conversion steps.",
    caption:
      "Universal conversion: the reference query “100 cm to inches” returns 39.3700787402 in and shows the conversion steps. Type an expression such as “100 cm to inches” to start.",
    tutorialTitle: "Universal conversion: plain-language unit queries",
  },
  conversion_table: {
    hook: "Build a 0–100 °C to °F conversion table in 20-degree steps and export it as CSV.",
    caption:
      "Conversion table generator: the reference example builds a °C to °F table from 0 to 100 in steps of 20 and exports rows as CSV. Change the capability for other unit pairs.",
    tutorialTitle: "Conversion table generator: °C to °F with CSV export",
  },
  currency_converter: {
    hook: "Convert 100 USD to EUR using explicit example fixture rates — not live exchange rates.",
    caption:
      "Currency converter: the reference example converts 100 USD to 92 EUR using fixture rates (rate date 2024-01-15 shown in the output). Supply a real rate source and timestamp for live use.",
    tutorialTitle:
      "Currency converter: understand rates, dates and fixture data",
  },
  generator_documents: {
    hook: "Build a sample invoice from two line items and check the subtotal, 8% tax and $2,754.00 total.",
    caption:
      "Document generator: the reference invoice example totals $2,754.00 after an 8% tax on $2,550.00 of line items. Other modes cover quotations, receipts, letters, proposals and more; outputs are drafts, not legal or tax advice.",
    tutorialTitle: "Document generator: draft an invoice from line items",
  },
  bill_split: {
    hook: "Split a $240 bill with 8% tax, 20% tip and four people — $76.80 each.",
    caption:
      "Bill split calculator: the reference example splits a $240 bill with 8% tax and a 20% tip across four people at $76.80 each.",
    tutorialTitle: "Bill split calculator: tax, tip and per-person share",
  },
  tip_calculator: {
    hook: "Work out an $85 bill with 18% tip, 8% tax and two people — $53.55 each.",
    caption:
      "Tip calculator: the reference example adds an 18% tip and 8% tax to an $85 bill and splits it between two people at $53.55 each.",
    tutorialTitle: "Tip calculator: tip, tax and split per person",
  },
  online_stopwatch: {
    hook: "Turn lap timestamps into splits, fastest and slowest laps and a consistency score.",
    caption:
      "Online stopwatch: the reference laps (01:30, 03:05, 04:50, 06:30) produce four laps, a 6m 30s total and a consistency score — all in the browser.",
    tutorialTitle: "Online stopwatch: lap splits and consistency score",
  },
  countdown_timer: {
    hook: "Set a 25-minute countdown starting at 09:00 and see the 09:25 end time and milestone alerts.",
    caption:
      "Countdown timer: the reference example sets 25 minutes from 09:00, shows the total (1,500 seconds), the end time and milestone alerts.",
    tutorialTitle: "Countdown timer: 25 minutes from 09:00",
  },
  unit_price_comparison: {
    hook: "Compare three grocery packs by unit price and see which is cheaper for 900 g.",
    caption:
      "Unit price comparison: normalize pack prices and quantities, enter how much you need and see the cheapest option. The reference example picks the Big bag for 900 g.",
    tutorialTitle: "Unit price comparison: which pack is cheaper per gram?",
  },
  video_trim_planner: {
    hook: "Validate a trim range against real sample media and get the exact frame-accurate edit plan.",
    caption:
      "Video trim planner: the reference example validates a trim range on sample media and reports the output duration, removed seconds and frame positions before the browser trimmer executes it.",
    tutorialTitle: "Video trim planner: validate a trim range first",
  },
  video_subtitle_editor: {
    hook: "Shift or scale SRT/WebVTT subtitles and review practical timing issues before export.",
    caption:
      "Video subtitle editor: import SRT or WebVTT, shift or scale the timing, review issues and export both formats. The reference example has 2 cues and 8 words.",
    tutorialTitle: "Video subtitle editor: retime SRT and WebVTT captions",
  },
  video_to_gif_planner: {
    hook: "Plan a GIF from a video: see frame count, capped effective FPS and frame delay.",
    caption:
      "Video to GIF planner: the reference example plans 14 frames at an effective 11.77 fps with an 85 ms frame delay and explains the hundredths-of-a-second GIF limit.",
    tutorialTitle: "Video to GIF planner: frames, FPS and delay explained",
  },
  audio_trimmer: {
    hook: "Trim a sample WAV clip to a precise start and end time and see the exact output duration.",
    caption:
      "Audio trimmer: the reference example trims a sample WAV to a 0.1-second clip and reports both original and output sizes — all locally in the browser.",
    tutorialTitle: "Audio trimmer: trim a WAV clip with exact duration",
  },
  universal_audio_converter: {
    hook: "Convert a sample audio clip to WAV with a chosen sample rate, channel layout and bit depth.",
    caption:
      "Universal audio converter: the reference example outputs a 44.1 kHz mono WAV at 16-bit. In the browser, Web Audio first decodes MP3, M4A, OGG and more.",
    tutorialTitle:
      "Universal audio converter: WAV sample rate, channels, bit depth",
  },
  audio_waveform_generator: {
    hook: "Generate waveform peak data as JSON or CSV for drawing an audio waveform.",
    caption:
      "Audio waveform generator: the reference example returns 200 waveform peaks as JSON. You can also export CSV for charts and editors.",
    tutorialTitle: "Audio waveform generator: peak data for any audio clip",
  },
  passport_photo: {
    hook: "Prepare a passport photo crop with documented country presets and a print sheet — then check your authority's current rules.",
    caption:
      "Passport photo maker: crop to a chosen preset with background fill and print sheets. Presets are formatting help with documented sources, not official compliance — verify current authority requirements before submitting.",
    tutorialTitle: "Passport photo maker: presets, crop and print sheet",
  },
  image_ocr: {
    hook: "Extract text from a sample image locally with Tesseract.js WASM and optional orientation detection.",
    caption:
      "Image text extractor (OCR): the reference example recognises “UTILORA OCR 2026” from a sample PNG and reports words, lines, confidence and language. OCR accuracy depends on image quality; review extracted text before relying on it.",
    tutorialTitle: "Image OCR: extract text locally with Tesseract.js",
  },
  pdf_ocr: {
    hook: "OCR a sample PDF locally, extract its text and build a searchable PDF with an invisible text layer.",
    caption:
      "OCR PDF: recognise text on PDF pages with local Tesseract OCR, export extracted text and create a searchable PDF. Scanned or low-quality pages still need review.",
    tutorialTitle: "OCR PDF: recognise text and make a searchable PDF",
  },
  discount_comparison: {
    hook: "Compare percent-off, flat-off and combined discounts on the same price — see which offer ends up cheapest.",
    caption:
      "Discount comparison: enter one price and multiple discount options, then compare final prices. The reference example uses a $120 price with three offers and returns the lowest final price from the supplied options.",
    tutorialTitle: "Discount comparison: percent-off vs flat-off offers",
  },
};

const TOOL_TAG_OVERRIDES = {
  qr_generator: "#QRCode",
  generator_codes: "#QRCode",
  generator_random: "#PasswordGenerator",
  uuid_generator: "#UUID",
  json_formatter: "#JSONFormatter",
  base64_converter: "#Base64",
  sha256_checksum: "#SHA256",
  url_converter: "#URLEncoder",
  jpg_to_png: "#JPGtoPNG",
  png_to_jpg: "#PNGtoJPG",
  heic_to_jpg: "#HEICtoJPG",
  heic_to_png: "#HEICtoPNG",
  pdf_compress: "#CompressPDF",
  pdf_merge: "#MergePDF",
  pdf_unlock: "#UnlockPDF",
  pdf_to_jpg: "#PDFtoJPG",
  image_remove_background: "#BackgroundRemover",
  video_trim_planner: "#VideoTrimmer",
  video_subtitle_editor: "#Subtitles",
  video_to_gif_planner: "#GIF",
  audio_trimmer: "#AudioTrimmer",
  universal_audio_converter: "#AudioConverter",
  audio_waveform_generator: "#Waveform",
  generator_documents: "#InvoiceGenerator",
  percentage_calculator: "#PercentageCalculator",
  basic_calculator: "#BasicCalculator",
  mortgage_calculator: "#MortgageCalculator",
  investment_growth: "#InvestmentCalculator",
  retirement_savings: "#RetirementCalculator",
  unit_converter: "#UnitConverter",
  currency_converter: "#CurrencyConverter",
  convert_units: "#UnitConversion",
  conversion_table: "#ConversionTable",
};

// ---------------------------------------------------------------------------
// Deterministic helpers
// ---------------------------------------------------------------------------
function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pick(list, seed) {
  return list[hashString(seed) % list.length];
}

function normalizeText(value) {
  return String(value).replace(/\s+/g, " ").trim();
}

function truncateText(value, max) {
  const s = normalizeText(value);
  if (s.length <= max) return s;
  return `${s.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function ensurePeriod(value) {
  const s = normalizeText(value);
  return /[.!?…]$/.test(s) ? s : `${s}.`;
}

function clipText(value, max) {
  const text = normalizeText(value);
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  let cut = Math.max(
    slice.lastIndexOf("; "),
    slice.lastIndexOf(", "),
    slice.lastIndexOf(" — "),
    slice.lastIndexOf(" – "),
    slice.lastIndexOf(" "),
  );
  if (cut < max * 0.45) cut = max;
  const trimmed = slice
    .slice(0, cut)
    .replace(/[;,\s]+$/g, "")
    .replace(/\s*\([^)]*$/g, "");
  return `${trimmed || slice.trim()}…`;
}

function shortDescription(value, max = 112) {
  const sentence = firstSentence(value, 400).replace(/\s+/g, " ").trim();
  if (sentence.length <= max) return ensurePeriod(sentence);
  const slice = sentence.slice(0, max);
  let cut = Math.max(
    slice.lastIndexOf(", "),
    slice.lastIndexOf("; "),
    slice.lastIndexOf(" — "),
    slice.lastIndexOf(" – "),
  );
  if (cut < 32) {
    cut = slice.lastIndexOf(" ");
    if (cut < 32) cut = max;
  }
  const trimmed = slice
    .slice(0, cut)
    .replace(/[;,\s]+$/g, "")
    .replace(/\s*\([^)]*$/g, "");
  return ensurePeriod(trimmed || slice.trim());
}

function firstSentence(value, max = 150) {
  const text = normalizeText(value);
  const match = text.match(/^.*?[.!?](?:\s|$)/);
  return truncateText(match ? match[0] : text, max);
}

function pascalCase(slug) {
  return slug
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join("");
}

function canonicalUrlFor(tool) {
  return `${SITE}/${tool.category}/${tool.slug}`;
}

function divisionLabel(category) {
  return DIVISIONS[category]?.label ?? category;
}

function isTypedArray(value) {
  return (
    value instanceof Uint8Array ||
    value instanceof Uint16Array ||
    value instanceof Uint32Array ||
    value instanceof Int8Array ||
    value instanceof Int16Array ||
    value instanceof Int32Array ||
    value instanceof Float32Array ||
    value instanceof Float64Array
  );
}

/** Normalize typed arrays to plain arrays so JSON/csv outputs are portable. */
function normalizeValue(value, key = "") {
  if (isTypedArray(value)) return Array.from(value);
  if (Array.isArray(value)) {
    if (
      key === "bytes" ||
      (value.length > 64 && value.every((item) => typeof item === "number"))
    ) {
      return value.map((item) => item);
    }
    return value.map((item, index) => normalizeValue(item, String(index)));
  }
  if (value && typeof value === "object") {
    if (value instanceof Date) return value.toISOString();
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = normalizeValue(v, k);
    }
    return out;
  }
  return value;
}

function compactCsvInput(value, key = "") {
  if (isTypedArray(value)) return `<binary ${value.length} bytes>`;
  if (Array.isArray(value)) {
    if (
      key === "bytes" ||
      (value.length > 64 && value.every((v) => typeof v === "number"))
    ) {
      return `<binary ${value.length} bytes>`;
    }
    return value.map((item, index) => compactCsvInput(item, String(index)));
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = compactCsvInput(v, k);
    }
    return out;
  }
  return value;
}

function demoInputSummary(tool) {
  const example = tool.example;
  if (example == null || typeof example !== "object") {
    return truncateText(JSON.stringify(example ?? null), 100);
  }
  const ex = example;
  if (
    ex.value !== undefined &&
    ex.from !== undefined &&
    ex.to !== undefined &&
    Object.keys(ex).length <= 8
  ) {
    return `${ex.value} ${ex.from} → ${ex.to}`;
  }
  const bits = [];
  if (ex.bytes !== undefined) bits.push("sample file");
  if (Array.isArray(ex.files)) {
    bits.push(
      `${ex.files.length} sample file${ex.files.length === 1 ? "" : "s"}`,
    );
  }
  for (const [key, value] of Object.entries(ex)) {
    if (bits.length >= 3) break;
    if (["bytes", "files", "context"].includes(key)) continue;
    if (typeof value === "string") {
      const clean = normalizeText(value).replaceAll('"', "'");
      bits.push(`${key}="${truncateText(clean, 30)}"`);
    } else if (typeof value === "number" || typeof value === "boolean") {
      bits.push(`${key}=${value}`);
    } else if (
      Array.isArray(value) &&
      value.length <= 4 &&
      value.every((item) =>
        ["string", "number", "boolean"].includes(typeof item),
      )
    ) {
      bits.push(
        `${key}=[${value
          .map((item) =>
            typeof item === "string" ? truncateText(item, 16) : String(item),
          )
          .join(",")}]`,
      );
    }
  }
  return bits.length ? bits.join(", ") : truncateText(JSON.stringify(ex), 100);
}

function formatOutputScalar(value, max = 120) {
  if (typeof value === "string") {
    if (/^<svg\b/i.test(value)) return `SVG output (${value.length} chars)`;
    if (/^<!doctype html|^<html\b/i.test(value))
      return `HTML output (${value.length} chars)`;
    if (/^[\[{]/.test(value) && value.length > 60) {
      return `JSON output (${value.length} chars)`;
    }
    return truncateText(value, max);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return String(value);
    return Number.isInteger(value) ? String(value) : String(value);
  }
  if (typeof value === "boolean") return String(value);
  if (value === null) return "null";
  return truncateText(JSON.stringify(value), max);
}

const OUTPUT_SKIP_KEYS = new Set([
  "bytes",
  "fileId",
  "matrix",
  "balanceSeries",
  "interestSeries",
  "savingsSeries",
  "contributionSeries",
  "amortization",
  "schedule",
  "table",
  "preview",
  "steps",
  "assumptions",
  "alternatives",
  "warnings",
  "issues",
  "rows",
  "dataUrl",
  "csv",
]);

/**
 * Build a concise, deterministic summary from a recorded exampleOutputs value.
 * Raw byte arrays and long series are deliberately omitted from the summary.
 */
function summarizeOutput(output, options = {}) {
  const maxParts = options.maxParts ?? 6;
  const maxString = options.maxString ?? 120;
  if (output == null) return "null";
  if (typeof output !== "object") return formatOutputScalar(output, maxString);

  if (Array.isArray(output)) {
    if (output.length === 0) return "empty list";
    if (
      output.every((item) =>
        ["string", "number", "boolean"].includes(typeof item),
      )
    ) {
      const joined = output
        .slice(0, 4)
        .map((item) => formatOutputScalar(item, 40))
        .join(", ");
      return truncateText(
        output.length > 4 ? `${joined}, … (${output.length} items)` : joined,
        maxString,
      );
    }
    const first = output[0];
    if (first && typeof first === "object") {
      const bits = [];
      for (const key of [
        "name",
        "filename",
        "label",
        "value",
        "display",
        "checksum",
        "size",
      ]) {
        if (first[key] !== undefined && bits.length < 3) {
          bits.push(`${key}=${formatOutputScalar(first[key], 40)}`);
        }
      }
      return truncateText(
        `${output.length} item${output.length === 1 ? "" : "s"}${
          bits.length ? ` (${bits.join(", ")})` : ""
        }`,
        maxString,
      );
    }
    return `${output.length} entries`;
  }

  const parts = [];
  const push = (key, value) => {
    if (parts.length >= maxParts) return;
    if (parts.some((part) => part.startsWith(`${key}=`))) return;
    parts.push(`${key}=${value}`);
  };
  const entries = Object.entries(output);

  // High-signal explicit fields first.
  for (const key of [
    "display",
    "result",
    "value",
    "output",
    "text",
    "title",
    "filename",
    "format",
    "mime",
    "size",
    "width",
    "height",
    "pageCount",
    "durationSec",
    "savedPct",
    "reduction",
    "monthlyPayment",
    "futureValue",
    "projectedSavings",
  ]) {
    if (parts.length >= maxParts) break;
    if (entries.some(([k]) => k === key)) {
      const value = output[key];
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        push(key, formatOutputScalar(value, maxString));
      }
    }
  }

  // SVG/QR special case so the summary is descriptive rather than empty.
  if (typeof output.svg === "string") {
    const sizeBit = typeof output.size === "number" ? `${output.size}px, ` : "";
    push("svg", `SVG (${sizeBit}${output.svg.length} chars)`);
  }

  // Other scalar fields.
  for (const [key, value] of entries) {
    if (parts.length >= maxParts) break;
    if (["bytes", "fileId", "svg"].includes(key) || OUTPUT_SKIP_KEYS.has(key))
      continue;
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      push(key, formatOutputScalar(value, key === "csv" ? 80 : maxString));
    }
  }

  // Small arrays / nested object details if room remains.
  for (const [key, value] of entries) {
    if (parts.length >= maxParts) break;
    if (["bytes", "fileId", "svg"].includes(key) || OUTPUT_SKIP_KEYS.has(key))
      continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      if (
        value.length <= 4 &&
        value.every((item) =>
          ["string", "number", "boolean"].includes(typeof item),
        )
      ) {
        push(key, value.map((item) => formatOutputScalar(item, 32)).join(", "));
      } else if (value.every((item) => item && typeof item === "object")) {
        const first = value[0];
        const bits = [];
        for (const field of [
          "name",
          "filename",
          "label",
          "value",
          "display",
          "checksum",
          "size",
        ]) {
          if (first[field] !== undefined && bits.length < 2) {
            bits.push(`${field}=${formatOutputScalar(first[field], 32)}`);
          }
        }
        push(
          key,
          `${value.length} item${value.length === 1 ? "" : "s"}${
            bits.length ? ` [${bits.join(", ")}]` : ""
          }`,
        );
      } else {
        push(key, `${value.length} entries`);
      }
    } else if (
      value &&
      typeof value === "object" &&
      !OUTPUT_SKIP_KEYS.has(key)
    ) {
      const bits = [];
      for (const [nk, nv] of Object.entries(value)) {
        if (bits.length >= 3) break;
        if (["string", "number", "boolean"].includes(typeof nv)) {
          bits.push(`${nk}=${formatOutputScalar(nv, 36)}`);
        }
      }
      if (bits.length) push(key, `{${bits.join(", ")}}`);
    }
  }

  if (typeof output.csv === "string" && parts.length < maxParts) {
    const lines = output.csv.split(/\r?\n/).filter(Boolean);
    push("csv", `${lines.length} rows`);
  }

  if (parts.length === 0) {
    if (Array.isArray(output.files)) return `${output.files.length} files`;
    return truncateText(JSON.stringify(output), maxString);
  }
  return parts.join("; ");
}

function hashtagsFor(tool) {
  const division = DIVISIONS[tool.category];
  const tags = [
    "#Utilora",
    ...(division?.tags.slice(0, 2) ?? [`#${pascalCase(tool.category)}`]),
  ];
  tags.push(TOOL_TAG_OVERRIDES[tool.id] ?? `#${pascalCase(tool.slug)}`);
  return [...new Set(tags)].slice(0, 5).join(" ");
}

const DESC_HOOK_TEMPLATES = [
  ({ name, desc, output, where }) =>
    `${name}: ${desc} Watch the reference example return ${output} ${where}.`,
  ({ name, desc, output }) =>
    `A quick ${name} walkthrough — ${desc} Reference output: ${output}.`,
  ({ name, desc }) =>
    `${name} — ${desc} Try the documented example and compare your result.`,
  ({ name, desc, output, where }) =>
    `Here is ${name} in action ${where}: ${desc} Result: ${output}.`,
];

const DESC_CAPTION_TEMPLATES = [
  ({ name, desc, output }) =>
    `${name}: ${desc} The reference example returns ${output}.`,
  ({ desc, name, output }) =>
    `${desc} ${name} runs the documented example and returns ${output}.`,
  ({ name, desc, output }) => `${name} — ${desc} Reference result: ${output}.`,
  ({ desc, output }) => `${desc} The documented example returns ${output}.`,
];

const HOOK_TEMPLATES = [
  ({ name, input, output, where }) =>
    `${name}: ${input} → ${output}. Watch the documented example run ${where}.`,
  ({ name, input, output }) =>
    `See ${name} turn ${input} into ${output} using the tool's own example.`,
  ({ name, input, output }) =>
    `What does ${name} return for ${input}? Here is the reference result: ${output}.`,
  ({ name, input, output }) =>
    `A 30-second ${name} demo: start with ${input} and check the result (${output}).`,
  ({ name, input, output, where }) =>
    `From ${input} to ${output}: ${name} runs this example ${where}.`,
  ({ name, input, output }) =>
    `${input} in, ${output} out — a quick walkthrough of ${name}.`,
  ({ name, input, output }) =>
    `Need a quick answer? Watch ${name} handle ${input} and return ${output}.`,
  ({ name, input, output }) =>
    `${name} in one example: ${input}. Reference output: ${output}.`,
  ({ name, input, output }) =>
    `The documented ${name} example: ${input} in, ${output} out.`,
  ({ name, input, output, where }) =>
    `Try ${input} in ${name} and compare your result with the reference output (${output}) ${where}.`,
];

const CAPTION_TEMPLATES = [
  ({ name, input, output, desc }) => `${name}: ${input} → ${output}. ${desc}`,
  ({ name, input, output, desc }) =>
    `${desc} Example: ${input} → ${output}. Run ${name} in your browser.`,
  ({ name, input, output, desc }) =>
    `Watch ${name} run a real example: ${input}; result ${output}. ${desc}`,
  ({ name, input, output, desc }) =>
    `${name} turns ${input} into ${output}. ${desc}`,
  ({ name, input, output, desc }) =>
    `A quick look at ${name} with the documented example (${input} → ${output}). ${desc}`,
  ({ input, output, desc }) =>
    `${desc} The reference example takes ${input} and returns ${output}.`,
];

const DESC_TUTORIAL_TEMPLATES = [
  ({ name, desc }) => `${name}: ${desc}`,
  ({ name, desc }) => `How to use ${name} — ${desc}`,
  ({ name }) => `${name} tutorial with a real example`,
  ({ name, desc }) => `Try ${name}: ${desc}`,
  ({ name }) => `${name}: step-by-step walkthrough`,
];

const TUTORIAL_TEMPLATES = [
  ({ name, input }) => `${name}: ${input} — step-by-step example`,
  ({ name, desc }) => `${name} — ${desc}`,
  ({ name, output }) => `${name} tutorial: ${output} explained`,
  ({ name }) => `How to use ${name} in Utilora`,
  ({ name, input }) => `Try ${name} with ${input}`,
];

const CTA_TEMPLATES = [
  (url) => `Try it at ${url}`,
  (url) => `Open the tool: ${url}`,
  (url) => `Run the same example: ${url}`,
  (url) => `Use it in your browser: ${url}`,
];

function isSharedImageReferenceOutput(tool, recordedOutput) {
  return Boolean(
    tool.category === "image" &&
    recordedOutput &&
    typeof recordedOutput === "object" &&
    !Array.isArray(recordedOutput) &&
    recordedOutput.fileId === "example_file_img" &&
    recordedOutput.filename === "result.png" &&
    recordedOutput.size === 256 &&
    recordedOutput.width === 2 &&
    recordedOutput.height === 2,
  );
}

function buildContent(tool, recordedOutput) {
  const override = CONTENT_OVERRIDES[tool.id] ?? {};
  const name = tool.name;
  const shortDesc = shortDescription(tool.description, 112);
  const inputSummary = demoInputSummary(tool);
  const input = clipText(inputSummary, 54);
  const recordedSummary = summarizeOutput(recordedOutput, {
    maxParts: 6,
    maxString: 110,
  });
  // image-example-outputs.ts stores one shared schema reference for many image
  // tools; do not quote that generic result.png snapshot as a tool-specific output.
  const sharedImageReference = isSharedImageReferenceOutput(
    tool,
    recordedOutput,
  );
  const effectiveSummary = sharedImageReference
    ? "a downloadable image file"
    : summarizeOutput(recordedOutput, { maxParts: 2, maxString: 42 });
  const outputLead = clipText(effectiveSummary, 64);
  const where = tool.processing?.localOnly
    ? "locally in your browser"
    : "in your browser";
  const seed = tool.id;
  const complexInput =
    sharedImageReference ||
    inputSummary.includes("…") ||
    inputSummary.length > 46 ||
    inputSummary.includes("{"); // keep JSON-looking inputs out of social hooks
  const hookTemplates = complexInput ? DESC_HOOK_TEMPLATES : HOOK_TEMPLATES;
  const captionTemplates = complexInput
    ? DESC_CAPTION_TEMPLATES
    : CAPTION_TEMPLATES;
  const tutorialTemplates = complexInput
    ? DESC_TUTORIAL_TEMPLATES
    : TUTORIAL_TEMPLATES;
  const hook =
    override.hook ??
    pick(
      hookTemplates,
      `${seed}:hook`,
    )({
      name,
      desc: shortDesc,
      input,
      output: outputLead,
      where,
    });
  const captionBody =
    override.caption ??
    pick(
      captionTemplates,
      `${seed}:caption`,
    )({
      name,
      desc: shortDesc,
      input,
      output: outputLead,
      where,
    });
  const url = canonicalUrlFor(tool);
  const cta = pick(CTA_TEMPLATES, `${seed}:cta`)(url);
  const caption = clipText(`${captionBody} ${cta}`, 460);
  const tutorialTitle = clipText(
    override.tutorialTitle ??
      pick(
        tutorialTemplates,
        `${seed}:title`,
      )({
        name,
        input: complexInput ? shortDesc : input,
        output: outputLead,
        desc: shortDesc,
      }),
    100,
  );
  return {
    videoHook: normalizeText(hook),
    tutorialTitle: normalizeText(tutorialTitle),
    caption: normalizeText(caption),
    hashtags: hashtagsFor(tool),
    verifiedOutputSummary: recordedSummary,
  };
}

// ---------------------------------------------------------------------------
// Pretty JSON with compact primitive arrays (keeps fixture byte arrays on one
// line rather than exploding the file into hundreds of thousands of lines).
// ---------------------------------------------------------------------------
function prettyJson(value, indent = 0) {
  const pad = "  ".repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const allPrimitive = value.every(
      (item) =>
        item === null || ["string", "number", "boolean"].includes(typeof item),
    );
    if (
      allPrimitive &&
      (value.length > 8 || value.some((item) => typeof item === "number"))
    ) {
      return JSON.stringify(value);
    }
    const next = indent + 1;
    return `[\n${value
      .map((item) => `${"  ".repeat(next)}${prettyJson(item, next)}`)
      .join(",\n")}\n${pad}]`;
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 0) return "{}";
    const next = indent + 1;
    return `{\n${keys
      .map(
        (key) =>
          `${"  ".repeat(next)}${JSON.stringify(key)}: ${prettyJson(value[key], next)}`,
      )
      .join(",\n")}\n${pad}}`;
  }
  return JSON.stringify(value);
}

function writeJson(path, value) {
  writeFileSync(path, `${prettyJson(value)}\n`, "utf8");
}

function csvCell(value) {
  let text =
    value == null
      ? ""
      : typeof value === "string"
        ? value
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value);
  text = text.replace(/\r?\n/g, " ").replace(/\r/g, " ");
  // Guard against spreadsheet formula injection in every cell.
  if (/^[=+\-@\t\r]/.test(text) || /^\s+[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

function toCsv(entries) {
  const headers = [
    "day",
    "toolId",
    "name",
    "category",
    "division",
    "canonicalUrl",
    "description",
    "demoInputSummary",
    "demoInput",
    "verifiedOutputSummary",
    "videoHook",
    "tutorialTitle",
    "caption",
    "hashtags",
    "utmCampaign",
    "utmContent",
    "utmUrlTemplate",
    "status",
  ];
  const rows = entries.map((entry) => {
    const compact = compactCsvInput(entry.demoInput);
    return [
      entry.day,
      entry.toolId,
      entry.name,
      entry.category,
      entry.division,
      entry.canonicalUrl,
      entry.description,
      entry.demoInputSummary,
      truncateText(JSON.stringify(compact), 500),
      entry.verifiedOutputSummary,
      entry.videoHook,
      entry.tutorialTitle,
      entry.caption,
      entry.hashtags,
      entry.utmCampaign,
      entry.utmContent,
      entry.utmUrlTemplate,
      entry.status,
    ];
  });
  return (
    [headers, ...rows]
      .map((row) => row.map((cell) => csvCell(cell)).join(","))
      .join("\n") + "\n"
  );
}

// ---------------------------------------------------------------------------
// Existing marketing audit (read-only; confirms references, canonical URLs and
// deterministic snapshot equality where the data model matches 1:1).
// ---------------------------------------------------------------------------
function canonicalizeUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url.replace(/\/$/, "");
  return `${SITE}${url.startsWith("/") ? url : `/${url}`}`.replace(/\/$/, "");
}

function sortKeysDeep(value) {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeysDeep(value[key])]),
    );
  }
  return value;
}

function auditExistingMarketing() {
  const byId = new Map(registry.map((tool) => [tool.id, tool]));
  const byRoute = new Map(
    registry.map((tool) => [`${tool.category}/${tool.slug}`, tool]),
  );
  const audit = [];

  const jsonSources = [
    [
      "docs/calculator-marketing.json",
      "id",
      "url",
      "calculator exact snapshot",
    ],
    [
      "docs/converter-marketing.json",
      "toolId",
      "canonicalUrl",
      "capability-level",
    ],
    ["docs/daily-marketing.json", "url", "canonicalUrl", "capability-level"],
    [
      "docs/developer-marketing.json",
      "toolId",
      "canonicalUrl",
      "capability-level",
    ],
    ["docs/finance-marketing.json", "id", "canonicalUrl", "finance snapshot"],
    [
      "docs/generator-marketing.json",
      "toolId",
      "canonicalUrl",
      "capability-level",
    ],
    ["docs/media-marketing.json", "id", "url", "media snapshot"],
  ];

  for (const [file, idField, urlField, kind] of jsonSources) {
    const fullPath = join(ROOT, file);
    if (!existsSync(fullPath)) {
      audit.push({ file, entries: 0, missing: true });
      continue;
    }
    const rows = JSON.parse(readFileSync(fullPath, "utf8"));
    let resolved = 0;
    let urlChecked = 0;
    let urlMismatches = 0;
    let exactSnapshots = 0;
    let semanticSnapshots = 0;
    const reusedToolCategories = new Set();
    for (const row of rows) {
      let tool = null;
      if (file.endsWith("daily-marketing.json")) {
        const route = String(row.url ?? "").replace(/^\//, "");
        tool = byRoute.get(route) ?? byId.get(row.slug) ?? null;
      } else if (file.endsWith("media-marketing.json")) {
        tool = byId.get(row.id) ?? null;
      } else {
        tool = byId.get(row[idField]) ?? null;
      }
      if (!tool) continue;
      resolved++;
      if (tool.category !== "daily" && file.endsWith("daily-marketing.json")) {
        reusedToolCategories.add(tool.id);
      }
      const url = canonicalizeUrl(row[urlField]);
      if (url) {
        urlChecked++;
        if (url !== canonicalUrlFor(tool)) urlMismatches++;
      }
      if (
        file.endsWith("calculator-marketing.json") &&
        row.expectedResult !== undefined
      ) {
        const recorded = exampleOutputs[tool.id];
        if (JSON.stringify(recorded) === JSON.stringify(row.expectedResult))
          exactSnapshots++;
      }
      if (
        file.endsWith("finance-marketing.json") &&
        row.expectedResult !== undefined
      ) {
        const recorded = exampleOutputs[tool.id];
        if (JSON.stringify(recorded) === JSON.stringify(row.expectedResult))
          exactSnapshots++;
        if (
          JSON.stringify(sortKeysDeep(recorded)) ===
          JSON.stringify(sortKeysDeep(row.expectedResult))
        ) {
          semanticSnapshots++;
        }
      }
    }
    audit.push({
      file,
      entries: rows.length,
      resolved,
      urlChecked,
      urlMismatches,
      kind,
      ...(file.endsWith("calculator-marketing.json")
        ? { expectedResultExactMatches: exactSnapshots }
        : {}),
      ...(file.endsWith("finance-marketing.json")
        ? {
            expectedResultExactMatches: exactSnapshots,
            expectedResultKeyOrderInsensitiveMatches: semanticSnapshots,
          }
        : {}),
      ...(reusedToolCategories.size
        ? { reusedPublishedTools: [...reusedToolCategories].sort() }
        : {}),
    });
  }

  const imageScenarios = IMAGE_MARKETING_SCENARIOS;
  let imageResolved = 0;
  let imageUrlMismatches = 0;
  for (const scenario of imageScenarios) {
    const tool = byId.get(scenario.toolId);
    if (!tool) continue;
    imageResolved++;
    if (canonicalizeUrl(scenario.canonicalUrl) !== canonicalUrlFor(tool))
      imageUrlMismatches++;
  }
  audit.push({
    file: "packages/tool-registry/image-marketing.ts",
    entries: imageScenarios.length,
    resolved: imageResolved,
    urlChecked: imageScenarios.length,
    urlMismatches: imageUrlMismatches,
    kind: "image scenario metadata",
    preparedStatus: "prepared-not-published",
  });

  audit.push({
    file: "docs/TEXT_FILE_MARKETING_DEMONSTRATIONS.md",
    entries: 0,
    resolved: 0,
    urlChecked: 0,
    urlMismatches: 0,
    kind: "marketing doc",
    note: "States that Phase 5 text/file scenario metadata was not prepared; this plan adds text/file tools from the canonical registry instead.",
  });

  return audit;
}

// ---------------------------------------------------------------------------
// Main build
// ---------------------------------------------------------------------------
async function main() {
  validateRegistry();
  const registryById = new Map(registry.map((tool) => [tool.id, tool]));
  const categoriesById = new Map(
    categories.map((category) => [category.id, category]),
  );

  // Build the round-robin launch order.
  const queues = Object.fromEntries(
    ROTATION_ORDER.map((category) => [
      category,
      [...(DIVISIONS[category]?.tools ?? [])],
    ]),
  );
  const orderedSelection = [];
  while (Object.values(queues).some((queue) => queue.length > 0)) {
    for (const category of ROTATION_ORDER) {
      const toolId = queues[category].shift();
      if (toolId) orderedSelection.push({ category, toolId });
    }
  }

  const dropped = [];
  const selected = [];
  const seenSelection = new Set();
  for (const { category, toolId } of orderedSelection) {
    if (seenSelection.has(toolId)) {
      dropped.push({ toolId, category, reason: "duplicate-selection" });
      continue;
    }
    seenSelection.add(toolId);
    const tool = registryById.get(toolId);
    if (!tool) {
      dropped.push({ toolId, category, reason: "not-in-canonical-registry" });
      continue;
    }
    if (tool.category !== category) {
      dropped.push({
        toolId,
        category,
        reason: `category-mismatch (registry category is ${tool.category})`,
      });
      continue;
    }
    if (tool.status !== "published") {
      dropped.push({ toolId, category, reason: `status-${tool.status}` });
      continue;
    }
    const registryCategory = categoriesById.get(tool.category);
    if (!registryCategory?.published) {
      dropped.push({ toolId, category, reason: "category-not-published" });
      continue;
    }
    if (exampleOutputs[tool.id] === undefined) {
      dropped.push({ toolId, category, reason: "missing-example-output" });
      continue;
    }
    selected.push({ tool, recordedOutput: exampleOutputs[tool.id] });
  }

  if (selected.length < 120) {
    throw new Error(
      `Only ${selected.length} priority tools selected; at least 120 are required.`,
    );
  }

  // Runtime verification.
  const runtimeById = new Map();
  const failures = [];
  if (!SKIP_EXECUTE) {
    process.stdout.write(
      `Verifying ${selected.length} reference examples via @utilora/tool-runtime (node)...\n`,
    );
    for (const { tool } of selected) {
      const result = await execute(tool.id, tool.example, {
        environment: "node",
        randomUUID,
      });
      if (result.state !== "completed") {
        failures.push({
          toolId: tool.id,
          state: result.state,
          error: result.error ?? null,
        });
        continue;
      }
      runtimeById.set(tool.id, {
        runtimeExample: "completed",
      });
    }
    if (failures.length > 0) {
      throw new Error(
        `Reference example execution failed for ${failures.length} tool(s):\n${failures
          .map(
            (failure) =>
              `- ${failure.toolId}: ${failure.state} ${JSON.stringify(failure.error)}`,
          )
          .join("\n")}`,
      );
    }
  } else {
    for (const { tool } of selected) {
      runtimeById.set(tool.id, {
        runtimeExample: "not-run",
      });
    }
  }

  // Extra verified unit-conversion examples (kg→lb, °C→°F, in→cm).
  const extraById = new Map();
  if (!SKIP_EXECUTE) {
    for (const [toolId, variants] of Object.entries(EXTRA_DEMO_VARIANTS)) {
      if (!selected.some(({ tool }) => tool.id === toolId)) continue;
      const results = [];
      for (const variant of variants) {
        const result = await execute(toolId, variant.input, {
          environment: "node",
          randomUUID,
        });
        if (result.state !== "completed") {
          throw new Error(
            `Extra example failed for ${toolId} (${variant.label}): ${result.state} ${JSON.stringify(result.error)}`,
          );
        }
        const output = result.output;
        const display =
          typeof output?.display === "string"
            ? output.display
            : summarizeOutput(output, { maxParts: 2, maxString: 60 });
        const formula =
          typeof output?.formula === "string" ? output.formula : null;
        results.push({
          label: variant.label,
          demoInput: variant.input,
          verifiedOutputSummary: formula ? `${display} (${formula})` : display,
        });
      }
      extraById.set(toolId, results);
    }
  }

  // Build priority entries.
  const entries = selected.map(({ tool, recordedOutput }, index) => {
    const day = index + 1;
    const runtime = runtimeById.get(tool.id) ?? {
      runtimeExample: SKIP_EXECUTE ? "not-run" : "completed",
    };
    const content = buildContent(tool, recordedOutput);
    const url = canonicalUrlFor(tool);
    const extra = extraById.get(tool.id);
    const isSharedImageReference = isSharedImageReferenceOutput(
      tool,
      recordedOutput,
    );
    return {
      day,
      toolId: tool.id,
      name: tool.name,
      category: tool.category,
      division: divisionLabel(tool.category),
      canonicalUrl: url,
      description: tool.description,
      demoInput: normalizeValue(tool.example),
      demoInputSummary: demoInputSummary(tool),
      verifiedOutputSummary: content.verifiedOutputSummary,
      ...(isSharedImageReference
        ? {
            verifiedOutputSummaryNote:
              "Recorded exampleOutputs.ts entry for image tools is a shared schema-valid reference snapshot (generic result.png) and is not a tool-specific output claim. Captions avoid quoting it; record the real live browser output for videos and screenshots.",
          }
        : {}),
      videoHook: content.videoHook,
      tutorialTitle: content.tutorialTitle,
      caption: content.caption,
      hashtags: content.hashtags,
      utmCampaign: CAMPAIGN,
      utmContent: tool.id,
      utmSource: "{platform}",
      utmMedium: "{format}",
      utmUrlTemplate: `${url}?utm_source={platform}&utm_medium={format}&utm_campaign=${CAMPAIGN}&utm_content=${tool.id}`,
      status: "prepared-not-published",
      ...(extra ? { additionalVerifiedExamples: extra } : {}),
      verification: {
        registryPublished: tool.status === "published",
        exampleOutputPresent: recordedOutput !== undefined,
        runtimeExample: runtime.runtimeExample,
        localOnly: Boolean(tool.processing?.localOnly),
        browserEnvironment: tool.environments.includes("browser"),
      },
    };
  });

  // Validate deterministic content invariants.
  const ids = entries.map((entry) => entry.toolId);
  if (new Set(ids).size !== ids.length)
    throw new Error("Duplicate toolId in priority entries.");
  for (const entry of entries) {
    const tool = registryById.get(entry.toolId);
    if (entry.canonicalUrl !== canonicalUrlFor(tool)) {
      throw new Error(`Canonical URL mismatch for ${entry.toolId}`);
    }
    for (const field of [
      "videoHook",
      "tutorialTitle",
      "caption",
      "verifiedOutputSummary",
      "description",
      "hashtags",
    ]) {
      if (!entry[field] || !String(entry[field]).trim()) {
        throw new Error(`Missing ${field} for ${entry.toolId}`);
      }
    }
    if (/[=+\-@]/.test(entry.caption[0] ?? "")) {
      throw new Error(`Unsafe caption start for ${entry.toolId}`);
    }
  }
  for (const field of ["videoHook", "caption", "tutorialTitle"]) {
    const values = entries.map((entry) => entry[field]);
    if (new Set(values).size !== values.length) {
      throw new Error(
        `Duplicate ${field} values detected; content must be original per tool.`,
      );
    }
  }

  // Summary data.
  const selectedByDivision = {};
  const selectedByCategory = {};
  for (const entry of entries) {
    selectedByCategory[entry.category] =
      (selectedByCategory[entry.category] ?? 0) + 1;
    const division = entry.division;
    selectedByCategory[entry.category] ??= 0;
    selectedByDivision[division] ??= {
      category: entry.category,
      selectionOrder: ROTATION_ORDER.indexOf(entry.category) + 1,
      registryTools: registry.filter((tool) => tool.category === entry.category)
        .length,
      selected: 0,
      scheduledDays: 0,
      reserveTools: 0,
    };
    selectedByDivision[division].selected++;
    if (entry.day <= 90) selectedByDivision[division].scheduledDays++;
    else selectedByDivision[division].reserveTools++;
  }
  const divisionOrder = [
    "PDF",
    "Image",
    "Text",
    "Files",
    "Calculators",
    "Converters",
    "Developer",
    "Generators",
    "Finance",
    "Daily",
    "Video",
    "Audio",
  ];
  const sortedSelectedByDivision = Object.fromEntries(
    divisionOrder
      .filter((label) => selectedByDivision[label])
      .map((label) => [label, selectedByDivision[label]]),
  );

  const selectedIdSet = new Set(ids);
  const requiredCoverage = {
    pdfCompress: ["pdf_compress"],
    pdfMerge: ["pdf_merge"],
    jpgAndPng: ["jpg_to_png", "png_to_jpg"],
    heicToJpg: ["heic_to_jpg"],
    imageResize: ["image_resizer"],
    imageCompress: ["image_compressor", "image_compress_to_size"],
    imageBackgroundRemover: [
      "image_remove_background",
      "image_change_background",
    ],
    wordAndCharacterCount: ["word_counter", "character_counter"],
    jsonFormatter: ["json_formatter"],
    base64: ["base64_converter"],
    qrGenerator: ["qr_generator", "generator_codes"],
    percentageCalculator: ["percentage_calculator"],
    basicCalculator: ["basic_calculator"],
    mortgageCalculator: ["mortgage_calculator"],
    loanCalculators: [
      "universal_loan",
      "personal_loan",
      "auto_loan",
      "student_loan",
    ],
    investmentCalculators: ["investment_growth", "compound_interest"],
    retirementCalculators: [
      "retirement_savings",
      "retirement_income",
      "fire_calculator",
    ],
    unitConversions: {
      unitConverter: ["unit_converter"],
      inchesAndCm: ["convert_units", "unit_converter", "regional_converter"],
      kgAndLb: ["unit_converter"],
      celsiusAndFahrenheit: ["conversion_table", "unit_converter"],
      currency: ["currency_converter"],
    },
    passwordAndUuidGenerators: ["generator_random", "uuid_generator"],
    invoiceAndDocumentGenerator: ["generator_documents"],
    resumeOrCoverLetter: {
      status: "not-published",
      toolIds: [],
      note: "No resume or cover-letter tool exists in the canonical registry; Career tools remain planned/unpublished and are not fabricated here.",
    },
    dailyTimers: [
      "online_stopwatch",
      "countdown_timer",
      "alarm_clock",
      "pomodoro_timer",
      "interval_timer",
      "kitchen_timer",
    ],
    splitBill: ["bill_split"],
    unitPrice: ["unit_price_comparison"],
    videoTrim: ["video_trim_planner", "video_cutter_planner"],
    videoSubtitles: ["video_subtitle_editor"],
    videoGif: ["video_to_gif_planner", "gif_optimizer"],
    audioTrim: ["audio_trimmer", "audio_cutter"],
    audioConvert: ["universal_audio_converter"],
    audioWaveform: ["audio_waveform_generator"],
  };
  const flatRequired = [];
  for (const value of Object.values(requiredCoverage)) {
    if (Array.isArray(value)) flatRequired.push(...value);
    else if (value && Array.isArray(value.toolIds))
      flatRequired.push(...value.toolIds);
    else if (value && typeof value === "object") {
      for (const nested of Object.values(value)) {
        if (Array.isArray(nested)) flatRequired.push(...nested);
      }
    }
  }
  const missingCoverage = [...new Set(flatRequired)].filter(
    (id) => !selectedIdSet.has(id),
  );
  if (missingCoverage.length > 0) {
    throw new Error(
      `Required coverage tools missing from selection: ${missingCoverage.join(", ")}`,
    );
  }

  const existingMarketingAudit = auditExistingMarketing();

  const runtimeSummary = {
    tool: "@utilora/tool-runtime",
    environment: "node",
    executed: SKIP_EXECUTE ? 0 : entries.length,
    completed: SKIP_EXECUTE
      ? 0
      : entries.filter((e) => e.verification.runtimeExample === "completed")
          .length,
    failed: failures.length,
    mode: SKIP_EXECUTE ? "skipped-by-flag" : "reference-example-execution",
    note: "Each selected tool's reference example was executed through @utilora/tool-runtime in the node environment. Recorded exampleOutputs.ts entries are schema-validated snapshots; file encoders, OCR text, file-id references and random identifiers can differ between a Node run and a browser session, so videos and screenshots must show the actual live output.",
  };

  const summary = {
    campaign: CAMPAIGN,
    status: "prepared-not-published",
    generatedBy: "scripts/phase14-marketing.mjs",
    documentationDate: TODAY,
    registryTools: registry.length,
    registryExampleOutputs: Object.keys(exampleOutputs).length,
    selectedTools: entries.length,
    uniqueToolIds: ids.length,
    duplicateToolIds: ids.length - new Set(ids).size,
    divisionsCovered: Object.keys(sortedSelectedByDivision).length,
    selectedByDivision: sortedSelectedByDivision,
    selectedByCategory,
    calendarDays: 90,
    scheduledTools: entries.filter((entry) => entry.day <= 90).length,
    reserveTools: entries.filter((entry) => entry.day > 90).length,
    droppedDueToMissingExampleOutputs: dropped.filter(
      (item) => item.reason === "missing-example-output",
    ),
    dropped,
    runtimeVerification: runtimeSummary,
    existingMarketingAudit,
    requiredCoverage,
    utmConvention: {
      utm_source: "{platform}",
      utm_medium: "{format}",
      utm_campaign: CAMPAIGN,
      utm_content: "<toolId>",
    },
    notes: [
      "No social account, scheduler, ad account or deployment was configured or activated.",
      "Captions and hooks are generated from the tool's real name, description, registry example and exampleOutputs summary; curated overrides only use values present in those sources.",
      "Resume/cover-letter tools are not published in the canonical registry and are deliberately not fabricated.",
      "No ratings, reviews, testimonials, popularity or unmeasured performance claims are included.",
    ],
  };

  const priorityEntries = entries; // array for marketing/one-tool-a-day/priority-tools.json
  const launchDocument = {
    ...summary,
    summary,
    entries,
  };

  mkdirSync(MARKETING_DIR, { recursive: true });
  writeJson(join(MARKETING_DIR, "priority-tools.json"), priorityEntries);
  writeFileSync(
    join(MARKETING_DIR, "priority-tools.csv"),
    toCsv(entries),
    "utf8",
  );
  writeJson(join(ROOT, "docs/launch-priority-tools.json"), launchDocument);
  writeFileSync(
    join(ROOT, "docs/90_DAY_MARKETING_PLAN.md"),
    buildPlanMarkdown({ summary, entries, existingMarketingAudit }),
    "utf8",
  );

  console.log(
    JSON.stringify(
      {
        registryTools: registry.length,
        selectedTools: entries.length,
        divisionsCovered: Object.keys(sortedSelectedByDivision).length,
        selectedByDivision: Object.fromEntries(
          Object.entries(sortedSelectedByDivision).map(([label, data]) => [
            label,
            data.selected,
          ]),
        ),
        calendarDays: summary.scheduledTools,
        reserveTools: summary.reserveTools,
        dropped: dropped.length,
        droppedDueToMissingExampleOutputs:
          summary.droppedDueToMissingExampleOutputs.length,
        runtimeCompleted: runtimeSummary.completed,
        runtimeFailed: runtimeSummary.failed,
        existingMarketingSources: existingMarketingAudit.length,
        outputs: [
          "marketing/one-tool-a-day/priority-tools.json",
          "marketing/one-tool-a-day/priority-tools.csv",
          "docs/launch-priority-tools.json",
          "docs/90_DAY_MARKETING_PLAN.md",
        ],
      },
      null,
      2,
    ),
  );
}

// ---------------------------------------------------------------------------
// 90-day plan markdown
// ---------------------------------------------------------------------------
function calendarFormats(day) {
  const weekday = (day - 1) % 7;
  const formats = ["YouTube Short (9:16)"];
  if (weekday === 0) formats.push("Instagram Reel", "TikTok", "Facebook Reel");
  if (weekday === 1)
    formats.push("YouTube tutorial (16:9, Tue)", "TikTok", "Pinterest pin");
  if (weekday === 2)
    formats.push(
      "Instagram Reel",
      "TikTok",
      "Educational blog",
      "Facebook Reel",
    );
  if (weekday === 3)
    formats.push("YouTube tutorial (16:9, Thu)", "TikTok", "Pinterest pin");
  if (weekday === 4) formats.push("Instagram Reel", "TikTok", "Facebook Reel");
  if (weekday === 5) formats.push("Pinterest pin");
  if (weekday === 6) formats.push("Instagram Reel");
  return formats.join(" + ");
}

function markdownCell(value) {
  return String(value).replaceAll("|", "\\|").replace(/\s+/g, " ").trim();
}

function buildPlanMarkdown({ summary, entries, existingMarketingAudit }) {
  const WEEKDAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];
  const scheduled = entries.filter((entry) => entry.day <= 90);
  const reserve = entries.filter((entry) => entry.day > 90);
  const lines = [];
  const push = (...items) => lines.push(...items);

  const divisionRows = Object.entries(summary.selectedByDivision).map(
    ([label, data]) =>
      `| ${label} | ${data.registryTools} | ${data.selected} | ${data.scheduledDays} | ${data.reserveTools} |`,
  );
  const auditRows = existingMarketingAudit.map((source) => {
    if (source.missing) return `| \`${source.file}\` | missing | — | — | — |`;
    const extra = [];
    if (source.kind) extra.push(source.kind);
    if (source.expectedResultExactMatches !== undefined) {
      extra.push(
        `${source.expectedResultExactMatches}/${source.entries} exact snapshot matches`,
      );
    }
    if (source.expectedResultKeyOrderInsensitiveMatches !== undefined) {
      extra.push(
        `${source.expectedResultKeyOrderInsensitiveMatches}/${source.entries} key-order-insensitive matches`,
      );
    }
    if (source.note) extra.push(source.note);
    return `| \`${source.file}\` | ${source.entries} | ${source.resolved} | ${source.urlMismatches} | ${markdownCell(extra.join("; ") || "—")} |`;
  });
  const calendarRows = scheduled.map((entry) => {
    const weekday = WEEKDAYS[(entry.day - 1) % 7];
    return `| ${entry.day} | ${weekday} | \`${entry.toolId}\` — ${markdownCell(entry.name)} | ${entry.division} | ${calendarFormats(entry.day)} | ${entry.canonicalUrl} |`;
  });
  const reserveLines = reserve
    .map(
      (entry) =>
        `${entry.day}. \`${entry.toolId}\` (${entry.division}) — ${entry.canonicalUrl}`,
    )
    .join("\n");

  const droppedText =
    summary.dropped.length === 0
      ? "None — every selected tool exists in the canonical registry, is published, belongs to its declared division and has an `exampleOutputs` entry."
      : summary.dropped
          .map((item) => `- \`${item.toolId}\` (${item.reason})`)
          .join("\n");

  push(
    "# 90-Day Marketing Plan — One Tool a Day",
    "",
    `**Status:** prepared, not published, not scheduled. No social account, analytics token, ad account or deployment was configured or activated.  `,
    `**Campaign:** \`one-tool-a-day\` · **Documentation date:** ${summary.documentationDate} · **Generated by:** \`node --experimental-strip-types scripts/phase14-marketing.mjs\``,
    "",
    "## 1. Purpose and scope",
    "",
    "This plan prepares a launch-ready, evidence-based One Tool a Day campaign for Utilora: 90 calendar days mapped to real, published tools from the canonical registry, with a larger reserve of additional priority tools. It is a content production and posting plan only. The repository does not contain any scheduler, social posting integration, ad campaign, or deployment step for these posts.",
    "",
    "The machine-readable source is:",
    "",
    "- `marketing/one-tool-a-day/priority-tools.json` — the full priority list (days 1 onward, reserve included) with exact registry examples and output summaries.",
    "- `marketing/one-tool-a-day/priority-tools.csv` — the same list in formula-safe CSV form for spreadsheets and production tracking.",
    "- `docs/launch-priority-tools.json` — summary counts, verification evidence, required coverage map, existing-marketing audit and entries.",
    "- `docs/90_DAY_MARKETING_PLAN.md` — this plan, including the day-by-day calendar.",
    "",
    "## 2. Launch inventory and evidence",
    "",
    `The canonical registry contains **${summary.registryTools} published tools** and **${summary.registryExampleOutputs} example output entries**. \`validateRegistry()\` passed during generation. This plan selects **${summary.selectedTools} priority tools** (${summary.uniqueToolIds} unique IDs, ${summary.duplicateToolIds} duplicates) across **${summary.divisionsCovered} divisions**. Days 1–${summary.scheduledTools} map to the first ${summary.scheduledTools} tools; days ${summary.scheduledTools + 1}–${summary.selectedTools} are reserve tools (${summary.reserveTools}).`,
    "",
    "### Selected tools by division",
    "",
    "| Division | Registry tools | Selected for launch | Days 1–90 | Reserve |",
    "| --- | ---: | ---: | ---: | ---: |",
    ...divisionRows,
    "",
    "Selection was weighted by search intent, everyday usefulness and demonstration potential: the first tool in each division leads the launch rotation, and the launch order round-robins across divisions so every division appears in the first week. Nothing unpublished, unregistered or without a schema-valid example output was selected.",
    "",
    "### Verification status",
    "",
    `- Runtime verification: ${summary.runtimeVerification.executed} reference examples executed through \`@utilora/tool-runtime\` (environment: node) and ${summary.runtimeVerification.completed} completed; ${summary.runtimeVerification.failed} failed. Mode: \`${summary.runtimeVerification.mode}\`.`,
    `- ${summary.runtimeVerification.note} Reference-snapshot equality is not claimed because file encoders, file references, OCR text and random values can vary between runs.`,
    "- `verifiedOutputSummary` is derived from `packages/tool-registry/examples.ts` (`exampleOutputs`). For many image tools the recorded snapshot is a shared schema-valid `result.png` reference in `image-example-outputs.ts`; those entries carry a `verifiedOutputSummaryNote`, and captions do not quote that generic snapshot as a specific output. `demoInput` is the canonical `tool.example` input. Captions and hooks use only real tool names, descriptions, example inputs and recorded outputs (or documented behavior in the registry description).",
    `- Drops due to missing example outputs: ${summary.droppedDueToMissingExampleOutputs.length}.`,
    `- All drops: ${markdownCell(droppedText)}`,
    "",
    "### Required coverage map",
    "",
    "| Requirement | Selected tool IDs | Status |",
    "| --- | --- | --- |",
    `| Compress PDF / merge PDF | \`pdf_compress\`, \`pdf_merge\` | Included |`,
    `| JPG ↔ PNG | \`jpg_to_png\`, \`png_to_jpg\` | Included |`,
    `| HEIC → JPG | \`heic_to_jpg\`, \`heic_to_png\` | Included |`,
    `| Image resize / compress / background remover | \`image_resizer\`, \`image_compressor\`, \`image_compress_to_size\`, \`image_remove_background\`, \`image_change_background\` | Included |`,
    `| Word and character count | \`word_counter\`, \`character_counter\` | Included |`,
    `| JSON formatter, Base64 | \`json_formatter\`, \`base64_converter\` | Included |`,
    `| QR generator | \`qr_generator\`, \`generator_codes\` | Included |`,
    `| Percentage / basic / mortgage / loan / investment / retirement calculators | \`percentage_calculator\`, \`basic_calculator\`, \`mortgage_calculator\`, \`universal_loan\`, \`personal_loan\`, \`auto_loan\`, \`student_loan\`, \`investment_growth\`, \`compound_interest\`, \`retirement_savings\`, \`retirement_income\`, \`fire_calculator\` | Included |`,
    `| Unit conversions: inches↔cm, kg→lb, °C→°F, currency | \`convert_units\` (100 cm to inches), \`unit_converter\` (reference m→ft plus verified additional examples kg→lb, °C→°F, in→cm), \`conversion_table\` (°C→°F), \`currency_converter\` (USD→EUR with fixture rates) | Included |`,
    `| Password and UUID generators | \`generator_random\`, \`uuid_generator\` | Included |`,
    `| Invoice / document items | \`generator_documents\` (invoice, quotation, receipt, letter, proposal and more) | Included |`,
    `| Resume / cover-letter items | No published tool exists in the registry; Career tools are planned only | **Not included — not published; never fabricated** |`,
    `| Daily timers, split bill, unit price | \`online_stopwatch\`, \`countdown_timer\`, \`alarm_clock\`, \`pomodoro_timer\`, \`interval_timer\`, \`kitchen_timer\`, \`bill_split\`, \`unit_price_comparison\` | Included |`,
    `| Video trim, subtitles, GIF | \`video_trim_planner\`, \`video_cutter_planner\`, \`video_subtitle_editor\`, \`video_to_gif_planner\`, \`gif_optimizer\` | Included |`,
    `| Audio trim, convert, waveform | \`audio_trimmer\`, \`audio_cutter\`, \`universal_audio_converter\`, \`audio_waveform_generator\` | Included |`,
    "",
    "The unit converter stores additional runtime-verified examples for `kg → lb` (1 kg = 2.20462262185 lb), `°C → °F` (25 °C = 77 °F) and `in → cm` (12 in = 30.48 cm) alongside the registry example (1 m = 3.28083989501 ft). The currency converter example deliberately uses fixture rates with a timestamp; it is not a live exchange rate.",
    "",
    "### Existing marketing data audit",
    "",
    "Existing marketing sources were inspected read-only. Every reference that could be resolved was checked against the canonical registry and canonical URL; calculator and finance snapshots were compared with `exampleOutputs` where the data model matches 1:1. Existing capability-level scenarios (converter, daily, developer, generator, media) describe capability examples rather than each tool's single registry example and are treated as supporting metadata, not overwritten.",
    "",
    "| Source | Entries | References resolved | URL mismatches | Notes |",
    "| --- | ---: | ---: | ---: | --- |",
    ...auditRows,
    "",
    "## 3. Positioning and content pillars",
    "",
    "- **Core promise:** practical browser tools for everyday tasks, with real examples and no fabricated results.",
    "- **Proof style:** show the documented input and the actual output/summary; label the demonstration as an example.",
    "- **Pillars:** (1) quick win in under 30 seconds, (2) privacy/local-first file work, (3) developer and data utilities, (4) money and planning calculators (clearly hypothetical), (5) everyday organization and media cleanup.",
    "- **Tone:** plain, useful, specific. No hype, no ratings, no reviews, no “#1”, no guaranteed outcomes, no invented speed or popularity claims.",
    "",
    "## 4. Channel cadence",
    "",
    "All cadence is a target for manual posting after approval. Nothing in this repository posts automatically.",
    "",
    "| Channel | Cadence | Format and spec | UTM `utm_source` / `utm_medium` | Notes |",
    "| --- | --- | --- | --- | --- |",
    "| YouTube Shorts | 1/day (7/week) | 9:16 vertical, 1080×1920 upload, 15–45s, hook in first 3s, burned-in or platform captions | `youtube` / `shorts` | Same day's tool; link to canonical tool page in description or pinned comment. |",
    "| YouTube tutorials | 2/week (Tue + Thu) | 16:9, 1920×1080 60fps master, 2–5 min, chapters optional, real screen recording | `youtube` / `video` | Deep dive on the day's tool or week's anchor tool; reuse the tour-film look if appropriate. |",
    "| Instagram Reels | 4/week (Mon, Wed, Fri, Sun) | 9:16 vertical, 1080×1920, 15–45s, caption ≤2,200 chars, 3–5 hashtags | `instagram` / `reel` | Repurpose the day's vertical cut; link in bio or Stories sticker; write alt text. |",
    "| TikTok | 5/week (Mon–Fri) | 9:16 vertical, 1080×1920, 15–45s, native-style hook, 3–5 hashtags | `tiktok` / `short` | Same vertical storyboard; keep claims to the demonstrated example; link in bio. |",
    "| Facebook Reels | 3/week (Mon, Wed, Sat) | 9:16 vertical, 1080×1920, 15–45s, concise caption | `facebook` / `reel` | Cross-post the day's vertical cut; link in post or first comment. |",
    "| Pinterest | 3/week (Tue, Thu, Sat) | 1000×1500 (2:3) static pin or 1080×1920 video pin; title ≤100 chars; description ≤500 chars; alt text | `pinterest` / `pin` | Use a real screenshot/preview image and the tool's canonical URL; board per division. |",
    "| Educational blog | 1/week (Wed) | 900–1500 word article with a real worked example, limitations, internal links to the tool/category, canonical tool link | `blog` / `article` | Link to the canonical tool page with UTM; keep evergreen and factual. |",
    "",
    "### Weekly rhythm",
    "",
    "| Weekday | Daily vertical | Extra distribution |",
    "| --- | --- | --- |",
    "| Monday | YouTube Short + Instagram Reel + TikTok + Facebook Reel | Start of week tool from the highest-intent rotation. |",
    "| Tuesday | YouTube Short + TikTok | YouTube 16:9 tutorial + Pinterest pin. |",
    "| Wednesday | YouTube Short + Instagram Reel + TikTok + Facebook Reel | Educational blog post. |",
    "| Thursday | YouTube Short + TikTok | YouTube 16:9 tutorial + Pinterest pin. |",
    "| Friday | YouTube Short + Instagram Reel + TikTok + Facebook Reel | End-of-week recap in Stories/community post if approved. |",
    "| Saturday | YouTube Short + Pinterest pin | Lightweight repost/roundup. |",
    "| Sunday | YouTube Short + Instagram Reel | Rest/repost of the week's best-performing real example (no new claims). |",
    "",
    "## 5. 90-day calendar",
    "",
    "Days 1–90 map one-to-one to the first 90 entries in priority order. Each day's primary content format is listed. Weekdays assume Day 1 is a Monday; this is a content sequence, not a dated launch commitment. Reserve tools begin at Day 91 and can replace or extend any day without changing the registry.",
    "",
    "| Day | Weekday | Tool | Division | Content format(s) | Canonical URL |",
    "| ---: | --- | --- | --- | --- | --- |",
    ...calendarRows,
    "",
    "### Reserve tools (days 91+)",
    "",
    reserveLines || "No reserve tools.",
    "",
    "## 6. Demo production workflow",
    "",
    "### Record the documented example, not a staged fake",
    "",
    "1. Pick the day's entry from `marketing/one-tool-a-day/priority-tools.json`. Use `demoInput` (the exact `tool.example`) in the real tool page and check the browser output against `verifiedOutputSummary` (noting `verifiedOutputSummaryNote` for shared image reference snapshots); where fixture rates or synthetic media are used, say so on screen.",
    "2. Use only synthetic/deterministic fixtures or the tool's example input. Never record private photos, personal IDs, real bills, real salary figures, private code, passwords or customer files. For file tools, use the registry examples/fixtures documented in the repo (e.g. generated image/PDF/media fixtures) and verify the fixture origin.",
    "3. Record the actual browser workspace in Chrome at desktop width for 16:9 tutorials (record at 1920×1080 or 1440×810) and in a vertical viewport/crop for 9:16. Keep pointer/focus visible and use the real loading/result states.",
    "4. Before publishing, compare the live output with the priority entry. If a filename, byte size, random UUID or file reference differs from the recorded `exampleOutputs` snapshot, show the live result and describe it as an example; do not edit the screenshot to match the snapshot.",
    "5. Add burned-in captions for silent viewing, keep text large and high-contrast, and put the canonical tool URL in the end card/description. Do not add fake before/after imagery, fake testimonials, fake ratings or invented metrics.",
    "6. Human review: check factual accuracy against the registry/engine docs, privacy (no personal data), accessibility (captions/alt text), platform rules, music/asset licensing and disclosure requirements before posting.",
    "",
    "### Format and export specs (existing pipelines in this repository)",
    "",
    "- **16:9 tour films:** `scripts/tour/render.mjs` draws 1920×1080 frames at 60fps; `scripts/tour/master.sh` writes a 1920×1080 60fps master and a 1440×810 30fps web copy (`marketing/tour/*.mp4`). Reuse this pipeline or match its 16:9 output for long tutorials; do not republish the existing films as tool tutorials without adding the real tool demo.",
    "- **9:16 reels:** `scripts/reels/render.mjs` draws nine vertical loops on a 540×960 logical canvas at 4/3 scale (720×1280 frames), 60fps, 6s loops, writing `.webp` stills and `.mp4` loops under `apps/web/public/home/reels/` (e.g. `merge`, `shrink`, `qr`, `json`, `words`). For new social uploads, export 1080×1920 at 30 or 60fps from the same vertical storyboard; keep the existing 720×1280 output compatible where it is already used.",
    "- **Vertical short shot list (15–45s):** 0–3s problem + hook; 3–8s show the input; 8–25s run the real tool and show the result; 25–35s point out one limitation or tip; final 2–3s canonical URL CTA. Keep critical UI outside the top/bottom platform UI safe zones.",
    "- **16:9 tutorial shot list (2–5 min):** 0–10s problem and expected result; 10–40s show the example input; 40–120s run the tool and verify the output; 120s+ explain settings, limitations and one alternative; end with canonical URL and related tool. Use the same factual limits stated in the tool page/docs.",
    "- **Capture/export checklist:** clean browser profile/no extensions, no notifications, no private tabs, no secrets in view; check frame rate and audio loudness; if reusing `master.sh`, keep its loudness pipeline (`ebur128` target around -14 LUFS and limiting) and primary colorspace tags; provide an SRT/VTT caption file for long tutorials.",
    "",
    "## 7. Shareable preview image guidance",
    "",
    "- Use real UI screenshots or deterministic preview frames from the actual tool output; never fabricate a before/after or a result that the tool did not produce.",
    "- Recommended sizes: **1200×630** for Open Graph/link-share previews, **1280×720** for YouTube thumbnails, **1080×1920** for vertical cover frames, and **1000×1500 (2:3)** for Pinterest pins.",
    "- Keep the existing Utilora visual identity: neutral ink/surface theme (light `#f7f7f7` / dark `#181818`), lime accent `#d3fa72`, Geist typography, rounded cards; no new palette, font or logo. Include the real tool name and, when showing a result, a short label such as “example output”.",
    "- Do not use platform logos, trademarks, celebrity images, or copyrighted screenshots. Add concise alt text describing the tool and the demonstrated action.",
    "- Current tool-route metadata exposes title, description and URL in Open Graph/Twitter fields; no dedicated `og:image` asset is configured in those route metadata objects. Adding page preview images would be a separate approved web change; this milestone only prepares the guidance and campaign metadata.",
    "",
    "## 8. UTM conventions",
    "",
    "Canonical URLs stay clean (`https://utilora.com/<category>/<slug>`) for canonical tags and sitemap. Append tracking parameters only to campaign links. Every entry in the priority JSON includes `utmCampaign=one-tool-a-day`, `utmContent=<toolId>` and a template:",
    "",
    "```text",
    "https://utilora.com/<category>/<slug>?utm_source={platform}&utm_medium={format}&utm_campaign=one-tool-a-day&utm_content=<toolId>",
    "```",
    "",
    "| Placement | `utm_source` | `utm_medium` |",
    "| --- | --- | --- |",
    "| YouTube Shorts description/comment | `youtube` | `shorts` |",
    "| YouTube long tutorial description | `youtube` | `video` |",
    "| Instagram Reel link in bio/Stories | `instagram` | `reel` |",
    "| TikTok link in bio | `tiktok` | `short` |",
    "| Facebook Reel link | `facebook` | `reel` |",
    "| Pinterest pin link | `pinterest` | `pin` |",
    "| Educational blog CTA | `blog` | `article` |",
    "",
    "Example for day 1 (`pdf_compress`) on YouTube Shorts: `https://utilora.com/pdf/compress?utm_source=youtube&utm_medium=shorts&utm_campaign=one-tool-a-day&utm_content=pdf_compress`. Always link to the canonical tool page with the matching `utm_content=<toolId>`; do not use URL shorteners unless separately approved, because they hide destination and attribution.",
    "",
    "**Measurement caveat:** the current first-party aggregate analytics collector stores the route path without its query string and its allowlisted event fields do not include UTM parameters. UTM attribution therefore relies on external analytics (for example Cloudflare Web Analytics when its token is configured, or platform-native link/click reporting), or a future privacy-reviewed parameter collector. Do not claim UTM-level attribution from first-party data until it actually exists.",
    "",
    "## 9. Platform-specific caption rules",
    "",
    "The generated `caption` and `videoHook` fields are starting copy. They are unique per tool and grounded in the tool's real example; adapt them to each platform while keeping the facts.",
    "",
    "| Platform | Caption/title rules | Hashtags & links |",
    "| --- | --- | --- |",
    "| YouTube Shorts | Title ≤100 chars; first line is the hook; state it is an example if showing fixture data; avoid misleading claims | 2–4 relevant tags; canonical UTM link in description/pinned comment |",
    "| YouTube tutorials | Title ≤100 chars; description includes what is shown, limitations and chapters where useful | 3–5 tags; canonical UTM link first in description |",
    "| Instagram Reels | Caption ≤2,200 chars; lead with the concrete example; 1 clear CTA; alt text on media | 3–5 hashtags; link in bio/Stories (UTM per placement); no fake engagement |",
    "| TikTok | Short hook first line; conversational and specific; disclose example/fixture values | 3–5 hashtags; link in bio; no misleading “free money”/guarantee framing |",
    "| Facebook Reels | Concise, plain-language; repeat the concrete input → output; link in post/comment | 2–4 hashtags; canonical UTM link |",
    "| Pinterest | Pin title ≤100 chars with searchable tool name; description ≤500 chars describing the real use case; alt text required | 3–5 keyword hashtags where natural; direct canonical UTM link |",
    "| Educational blog | SEO title/meta describing the task; show a real example and limitations; link to canonical tool and category | Internal links; disclosure if calculator outputs are hypothetical; no doorway/thin pages |",
    "",
    "Universal caption rules: use the tool's real name and example values; never invent ratings, reviews, testimonials, user counts, accuracy percentages, speed claims or “best” claims; mark hypothetical finance/tax/investment outputs as estimates, not advice; mark currency rates as example/fixture data; mark passport photos as formatting help, not official compliance; mark OCR/background-removal results as best-effort with the documented model/fallback limits.",
    "",
    "## 10. Posting constraints",
    "",
    "- **No auto-publishing:** this repository has no social posting integration, scheduler, queue or API credentials for social platforms. Every post, pin, upload and reply is a manual action by an authorized operator after review.",
    "- **Authorization:** do not create or connect accounts, enable ads/payments, send sponsored content or use paid promotion without explicit human approval. Do not deploy the site as part of posting.",
    "- **No manipulation:** no bot engagement, purchased views/followers, comment spam, fake accounts or misleading edited screenshots.",
    "- **Privacy:** never publish another person's files, messages, photos, financial data, credentials or analytics exports. Analytics collection requires consent and must not be described as active when it is not configured.",
    "- **Platform and asset compliance:** follow each platform's terms, music/asset licenses and disclosure rules; keep captions/alt text accessible.",
    "",
    "## 11. Measurement plan",
    "",
    "**Current state:** no live traffic, audience, conversion or revenue metrics were measured for this campaign, and this repository does not contain a configured Cloudflare Web Analytics token or active first-party analytics collector. Unconfigured metrics stay unavailable; never invent baselines, traffic, CTR, conversions or ROI.",
    "",
    "Measure these only from real configured sources:",
    "",
    "| Signal | Source | Status today |",
    "| --- | --- | --- |",
    "| Views, watch time, retention, saves, shares, profile/link clicks | Native YouTube/Instagram/TikTok/Facebook/Pinterest dashboards | Available only after accounts are configured and posts are published; not collected by this repo |",
    "| Referrals, pageviews, sessions, device/country aggregates | Cloudflare Web Analytics when `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN` is configured with consent | Not configured here; dashboard data not ingested/fabricated |",
    "| Coarse tool views/completions and route-level aggregates | Existing first-party collector when enabled with consent | Inactive in this environment; allowlisted aggregate fields only; route path excludes query so UTM parameters are not stored |",
    "| Landing-page completions per tool (where instrumented) | First-party collector / future privacy-reviewed event | Sparse for custom workspaces; mark unavailable rather than guessing |",
    "| Revenue/ads | AdSense reporting API only if credentials are separately approved and configured | Inactive; no revenue data exists for this campaign |",
    "",
    "Weekly review process (once real data exists): compare each format's meaningful actions (retained views/watch time per post, link clicks where reported, and consented tool views/completions if enabled), identify which example-style hooks earn attention, and iterate captions or formats. Track campaign links with `utm_campaign=one-tool-a-day` and `utm_content=<toolId>`; treat UTM results from native/external analytics as the source until first-party query attribution is explicitly implemented. Never back-fill missing metrics or present estimates as measurements.",
    "",
    "## 12. Legal, privacy and claim constraints",
    "",
    "- **Evidence only:** every demonstration uses the registry example or a deterministic fixture, and every numeric claim in copy must match the verified example or documented engine behavior. No fabricated ratings, reviews, testimonials, customer logos, popularity, accuracy, speed or uptime claims.",
    "- **Local-first accuracy:** “runs locally in your browser” is used only for tools with local-only processing hints; “in the browser” is used for browser-enabled tools. Do not imply server-side or AI capabilities that are not configured. The image background remover uses the local U²-Netp model or the documented classical fallback, with an explicit warning when it falls back; OCR and neural outputs are best-effort with documented limits.",
    "- **Finance and tax:** investment, retirement, mortgage, loan, tax and savings outputs are hypothetical estimates from the supplied inputs, not financial, tax, legal or lending advice. Income tax examples use a stated jurisdiction and tax year. No guaranteed returns or approvals.",
    "- **Currency:** the currency converter example uses fixture rates and a timestamp; never present it as a live rate. A live rate requires a legitimate configured provider and visible rate date/source.",
    "- **Passport photos:** presets are formatting assistance with documented sources, not official compliance; tell viewers to check current authority requirements.",
    "- **Files and media:** PDF redaction/signature tools have documented limits (for example, visual signatures are not cryptographic digital signatures); file tools enforce caps and local processing; do not claim support beyond the tested codecs/browsers documented in the repo. Never show private uploads or real personal data.",
    "- **Privacy and consent:** do not log or expose secrets, passwords, tool payloads, OCR text, financial details or file bytes. Analytics, ads and cookies remain inactive unless configured with the documented consent gates.",
    "- **Accessibility:** captions on every video, descriptive alt text on images/pins, high-contrast text and no flashing content. A manual screen-reader review of published posts is outside this repository and remains unverified.",
    "",
    "## 13. Regeneration and unverified items",
    "",
    "Regenerate all four outputs deterministically (Node 24; pnpm is not required):",
    "",
    "```sh",
    "node --experimental-strip-types scripts/phase14-marketing.mjs",
    "```",
    "",
    "Use `--skip-execute` only for a faster metadata-only pass; that mode marks `runtimeExample` as `not-run` and is not the default verification build.",
    "",
    "**Prepared:** registry-driven priority list, CSV, launch JSON, captions/hooks/hashtags/UTM templates, 90-day calendar, existing-marketing audit, runtime reference-example verification and this plan.",
    "",
    "**Not done / unverified here:** no videos or screenshots were recorded; no social accounts or analytics tokens were configured; no posts were scheduled or published; no traffic, conversion, revenue or retention metrics exist; no manual screen-reader or legal review of published posts was performed; no live deployment or freshly captured browser rendering was validated for these posts. Those remain manual, approval-gated steps before launch.",
    "",
  );
  return lines.join("\n");
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
