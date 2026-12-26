import { getTool } from "@utilora/tool-registry";
import type { ToolLayout, ToolUiConfig } from "./tool-ui.ts";

type Spec = {
  title: string;
  description: string;
  result?: string;
  run?: string;
  how?: string[];
  limits?: string[];
  faq?: [string, string][];
  hints?: Record<string, string>;
  layout?: ToolLayout;
  privacy?: string;
};

function build(id: string, spec: Spec): ToolUiConfig {
  const tool = getTool(id);
  const hasFile = tool?.fields.some((field) => field.kind === "file");
  const runLabel = spec.run ?? "Run tool";
  return {
    layout: spec.layout ?? (hasFile ? "file" : "text"),
    inputTitle: spec.title,
    inputDescription: spec.description,
    resultTitle: spec.result ?? "Result",
    runLabel,
    modeFields: [],
    fieldUi: {
      text: { rows: 10 },
      ...Object.fromEntries(
        Object.entries(spec.hints ?? {}).map(([key, hint]) => [key, { hint }]),
      ),
    },
    examples: tool
      ? [
          {
            label: "Load example",
            inputs: { ...(tool.example as Record<string, unknown>) },
          },
        ]
      : [],
    howTo: spec.how ?? [
      "Choose a file or paste the required text.",
      "Adjust the settings if needed.",
      `Select ${runLabel} and download or copy the result.`,
    ],
    limitations: spec.limits ?? [],
    privacy:
      spec.privacy ??
      "Files are processed locally in your browser. Nothing is uploaded.",
    faqs: [
      ...(spec.faq ?? []).map(([q, a]) => ({ q, a })),
      {
        q: "Are my files uploaded?",
        a: "No. Processing happens in your browser. Files only reach the ZappyKit API or MCP server if you deliberately call those interfaces yourself.",
      },
      {
        q: "What are the file limits?",
        a: "Up to 16 MB per file by default, with lower limits for encoded text output. Archives are further bounded by entry count, total extracted size and compression ratio.",
      },
    ],
  };
}

const SPECS: Record<string, Spec> = {
  /* Archives */
  archive_zip_extractor: {
    title: "ZIP archive extractor",
    description:
      "Extract ZIP entries safely and download each file. Path traversal, bombs, encrypted entries and excessive entry counts are rejected.",
    result: "Extracted files",
    run: "Extract ZIP",
    how: [
      "Choose a ZIP file up to 16 MB.",
      "Optionally list selected entry names to keep.",
      "Extract and download individual files.",
    ],
    limits: [
      "Encrypted ZIP entries, unsupported compression methods and unsafe paths are rejected before extraction.",
      "Nested archives are skipped unless explicitly allowed.",
    ],
    faq: [
      [
        "Are files written to my disk automatically?",
        "No. Extraction happens in memory; each file is downloaded only when you choose Download.",
      ],
    ],
  },
  gzip_compressor: {
    title: "GZIP compressor",
    description:
      "Compress a file into a GZIP stream with a configurable level. GZIP is a compressed stream, not a multi-file archive.",
    result: "Compressed file",
    run: "Compress with GZIP",
    limits: ["Use TAR.GZ when you need to compress several files together."],
  },
  gzip_decompressor: {
    title: "GZIP decompressor",
    description:
      "Decompress a GZIP stream back to its original bytes with declared-size preflight and a hard ceiling.",
    result: "Decompressed file",
    run: "Decompress GZIP",
    limits: ["The decompressed size is capped at 16 MB in this build."],
  },
  tar_creator: {
    title: "TAR archive creator",
    description:
      "Package files into an uncompressed USTAR archive. TAR stores multiple files but does not compress them.",
    result: "TAR archive",
    run: "Create TAR",
    limits: [
      "Entry names are limited to 255 characters (USTAR prefix + name).",
      "Use TAR.GZ for compression.",
    ],
  },
  tar_extractor: {
    title: "TAR archive extractor",
    description:
      "Extract USTAR entries after validating header checksums, bounds, paths and size limits.",
    result: "Extracted files",
    run: "Extract TAR",
    limits: [
      "Symbolic links and special entries are never extracted.",
      "PAX extension headers are not interpreted.",
    ],
  },
  targz_creator: {
    title: "TAR.GZ archive creator",
    description:
      "Package files into TAR and compress with GZIP (.tar.gz / .tgz).",
    result: "TAR.GZ archive",
    run: "Create TAR.GZ",
    limits: ["Archive total input is limited to 64 MB by the engine."],
  },
  targz_extractor: {
    title: "TAR.GZ archive extractor",
    description:
      "Decompress and extract a .tar.gz with the same safety checks as TAR.",
    result: "Extracted files",
    run: "Extract TAR.GZ",
    limits: ["The decompressed TAR is capped at 16 MB in this build."],
  },

  /* Inspection */
  file_info_inspector: {
    title: "File information inspector",
    description:
      "See declared name, detected format, MIME type, size, signature bytes and SHA-256.",
    result: "File information",
    run: "Inspect file",
    limits: [
      "Detection is content-based; an extension mismatch is reported, not corrected.",
      "This is not a malware scan.",
    ],
  },
  file_type_detector: {
    title: "File type detector",
    description:
      "Detect the real format from magic bytes and structure, independent of the filename.",
    result: "Detected type",
    run: "Detect type",
    limits: ["Unknown formats are reported honestly instead of guessed."],
  },
  file_extension_inspector: {
    title: "File extension inspector",
    description:
      "Compare a filename's extension with the content-detected format.",
    result: "Extension report",
    run: "Inspect extension",
    limits: ["Renaming an extension never converts the file content."],
  },
  file_checksum: {
    title: "File checksum generator",
    description:
      "Compute SHA-256/384/512, SHA-1, MD5 or CRC32 for one or more files with an optional manifest.",
    result: "Checksums",
    run: "Compute checksums",
    limits: [
      "MD5, SHA-1 and CRC32 are for legacy compatibility and error detection, not modern security.",
    ],
  },
  file_checksum_verifier: {
    title: "File checksum verifier",
    description:
      "Verify files against an expected checksum or a checksum manifest.",
    result: "Verification",
    run: "Verify checksums",
    limits: [
      "With multiple files, provide a manifest that includes filenames.",
      "A match proves the bytes match the expected digest, not that the file is trustworthy.",
    ],
  },
  binary_file_compare: {
    title: "Binary file comparison",
    description:
      "Compare exactly two files byte by byte: sizes, first difference, difference count and SHA-256 each.",
    result: "Comparison",
    run: "Compare files",
    limits: ["Binary equality is not document or visual equivalence."],
  },
  duplicate_file_finder: {
    title: "Duplicate file finder",
    description:
      "Group files by size and SHA-256 to find exact duplicates and redundant storage.",
    result: "Duplicate report",
    run: "Find duplicates",
    limits: [
      "Exact byte duplicates only; similar-looking images are not matched.",
      "Files are never deleted.",
    ],
  },
  file_entropy_analyzer: {
    title: "File entropy analyzer",
    description:
      "Measure Shannon entropy of the byte distribution with the most common bytes.",
    result: "Entropy report",
    run: "Analyze entropy",
    limits: [
      "High entropy may indicate compression or encryption, but entropy alone cannot identify malware or prove encryption.",
    ],
  },

  /* Organization */
  bulk_file_renamer: {
    title: "Bulk file renamer",
    description:
      "Preview validated batch renames (find/replace, prefix, suffix, numbering, case, templates) and download renamed copies as a ZIP.",
    result: "Rename plan and bundle",
    run: "Plan renames",
    limits: [
      "The original files on disk are never modified.",
      "Duplicate output names are flagged as conflicts.",
    ],
    faq: [
      [
        "Does this rename files on my computer?",
        "No. You get a validated plan plus a ZIP of renamed copies; apply it yourself locally.",
      ],
    ],
  },
  file_name_cleaner: {
    title: "File name cleaner",
    description:
      "Preview cross-platform safe filenames, fixing invalid characters, reserved names and excessive length.",
    result: "Cleaned names",
    run: "Clean names",
  },
  file_name_case_converter: {
    title: "File name case converter",
    description:
      "Preview filename case changes while keeping extensions intact.",
    result: "Case changes",
    run: "Convert case",
    limits: ["Conflicts are detected case-insensitively."],
  },
  file_extension_renamer: {
    title: "File extension renamer",
    description:
      "Preview extension changes only. The file content is not converted.",
    result: "Extension changes",
    run: "Plan extension changes",
    limits: [
      "Renaming an extension does not change the real format; use a conversion tool for that.",
    ],
  },
  file_list_generator: {
    title: "File list generator",
    description:
      "Create a text, CSV or JSON inventory of selected files with sizes and detected formats.",
    result: "File inventory",
    run: "Generate list",
  },
  file_size_analyzer: {
    title: "File size analyzer",
    description:
      "Summarize total, average, largest and smallest sizes and group by extension.",
    result: "Size summary",
    run: "Analyze sizes",
  },
  file_splitter: {
    title: "File splitter",
    description:
      "Split a binary file into ordered parts by chunk size or part count with checksums and a manifest.",
    result: "File parts",
    run: "Split file",
    limits: [
      "At most 100 parts, and output is limited to 16 MB per run.",
      "Use File joiner with the manifest to verify reconstruction.",
    ],
  },
  file_joiner: {
    title: "File joiner",
    description:
      "Join parts in order, detecting missing or duplicate parts and verifying an optional manifest.",
    result: "Joined file",
    run: "Join parts",
    limits: [
      "Without a manifest, part order is assumed from selection order.",
      "This is generic binary joining, not PDF/audio/video merging.",
    ],
  },

  /* Encoding */
  file_to_base64: {
    title: "File to Base64",
    description:
      "Encode a file as Base64 or a data URL. This is encoding, not encryption.",
    result: "Base64",
    run: "Encode",
    limits: ["Up to 8 MB input in this build."],
  },
  base64_to_file: {
    title: "Base64 to file",
    description:
      "Decode Base64 or a data URL into a downloadable file with detected type.",
    result: "Decoded file",
    run: "Decode",
  },
  file_to_hex: {
    title: "File to hexadecimal",
    description:
      "Encode a file as hexadecimal with separators, grouping and case options.",
    result: "Hexadecimal",
    run: "Encode",
    limits: ["Up to 8 MB input in this build."],
  },
  hex_to_file: {
    title: "Hexadecimal to file",
    description:
      "Decode hexadecimal text (with or without separators) into a downloadable file.",
    result: "Decoded file",
    run: "Decode",
  },
  binary_file_viewer: {
    title: "Binary file viewer",
    description:
      "Page through a file as offset / hex / ASCII rows with a bounded row count.",
    result: "Binary rows",
    run: "View bytes",
    limits: ["At most 512 rows per page; change the offset to continue."],
  },
  hex_editor: {
    title: "Hex editor",
    description:
      "Apply controlled byte replacements at offsets and download a modified copy.",
    result: "Modified copy",
    run: "Apply edits",
    limits: [
      "The original file is never overwritten.",
      "Editing binary data can corrupt the file; keep the original.",
    ],
  },

  /* Conversion */
  csv_to_tsv: {
    title: "CSV to TSV",
    description:
      "Convert quoted CSV to tab-separated values with quote-aware parsing.",
    result: "TSV",
    run: "Convert to TSV",
  },
  tsv_to_csv: {
    title: "TSV to CSV",
    description: "Convert tab-separated values to properly quoted CSV.",
    result: "CSV",
    run: "Convert to CSV",
  },
  csv_to_xlsx: {
    title: "CSV to XLSX",
    description:
      "Create a single-sheet Excel workbook from CSV text. Values are written as strings by default, never as formulas.",
    result: "Excel workbook",
    run: "Create XLSX",
    limits: [
      "Formulas, charts, styles and multiple sheets are not created.",
      "Numeric inference is opt-in and skips leading zeros or long identifiers.",
    ],
  },
  xlsx_to_csv: {
    title: "XLSX to CSV",
    description:
      "Extract one worksheet as CSV, resolving shared strings, inline text and dates.",
    result: "CSV",
    run: "Extract sheet",
    limits: [
      "Formulas are exported as cached values (or formula text on request) and never executed.",
      "Merged cells keep only the top-left value; macros and external links are ignored.",
      "Password-protected and legacy .xls files are not supported.",
    ],
  },
  txt_to_docx: {
    title: "TXT to DOCX",
    description:
      "Create a Word document from plain text with font, spacing, margins, page size and orientation settings.",
    result: "Word document",
    run: "Create DOCX",
    limits: ["Each line becomes a paragraph; rich formatting is not created."],
  },
  docx_to_txt: {
    title: "DOCX to TXT",
    description:
      "Extract paragraph and table text from a Word document as plain text.",
    result: "Plain text",
    run: "Extract text",
    limits: [
      "Formatting, images, headers and footers are not preserved.",
      "Macros are ignored and never executed.",
      "Password-protected and legacy .doc files are not supported.",
    ],
  },
};

export const fileToolUi: Record<string, ToolUiConfig> = Object.fromEntries(
  Object.entries(SPECS).map(([id, spec]) => [id, build(id, spec)]),
);
