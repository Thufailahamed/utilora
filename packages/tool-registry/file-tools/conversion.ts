/**
 * Phase 5 file tools, group E: data and document conversion.
 *
 * CSV/TSV reuse @utilora/text-engine. XLSX and DOCX are OOXML ZIP packages:
 * @utilora/archive-engine handles the container and @utilora/text-engine
 * handles XML parsing and CSV escaping. No macro is ever executed.
 */
import { z } from "../zod-setup.ts";
import {
  emitToolFile,
  field,
  readToolBytes,
  safeOutName,
  withFileSource,
  withOutputFile,
  type FileDefineFn,
} from "./helpers.ts";
import { exampleDocxBytes, exampleXlsxBytes } from "../fixtures.ts";

const PLATFORMS = [
  "web",
  "api",
  "remote-mcp",
  "local-mcp",
  "cli",
  "sdk",
] as const;
const ENVIRONMENTS = ["browser", "node", "worker"] as const;

const DELIMITERS = ["auto", ",", ";", "\t", "|"] as const;

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function columnName(index: number): string {
  let value = "";
  let current = index + 1;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    value = String.fromCharCode(65 + remainder) + value;
    current = Math.floor((current - 1) / 26);
  }
  return value;
}

function columnIndex(reference: string): number {
  const letters = reference.match(/^[A-Z]+/i)?.[0]?.toUpperCase() ?? "";
  let value = 0;
  for (const char of letters) value = value * 26 + (char.charCodeAt(0) - 64);
  return Math.max(0, value - 1);
}

type XmlNode = {
  name: string;
  attributes: Record<string, string>;
  children: (XmlNode | string)[];
};

function childrenNamed(node: XmlNode | undefined, name: string): XmlNode[] {
  if (!node) return [];
  return node.children.filter(
    (child): child is XmlNode =>
      typeof child !== "string" && child.name === name,
  );
}

function descendantsNamed(node: XmlNode | undefined, name: string): XmlNode[] {
  if (!node) return [];
  const output: XmlNode[] = [];
  const walk = (current: XmlNode) => {
    for (const child of current.children) {
      if (typeof child === "string") continue;
      if (child.name === name) output.push(child);
      walk(child);
    }
  };
  walk(node);
  return output;
}

function firstNamed(
  node: XmlNode | undefined,
  name: string,
): XmlNode | undefined {
  return descendantsNamed(node, name)[0];
}

function textContent(node: XmlNode | undefined): string {
  if (!node) return "";
  return node.children
    .map((child) => (typeof child === "string" ? child : textContent(child)))
    .join("");
}

function xmlDocument(body: string, declaration = true): string {
  return `${declaration ? '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' : ""}${body}`;
}

export function createConversionTools(define: FileDefineFn) {
  const sharedDelimitedOptions = {
    delimiter: z.enum(DELIMITERS).default("auto"),
    trimCells: z.boolean().default(false),
    formulaSafe: z.boolean().default(true),
  };

  /** Quote for the target delimiter and optionally neutralize formulas. */
  const escapeDelimited = (
    value: string,
    delimiter: string,
    neutralize: boolean,
  ) => {
    let text = value;
    if (neutralize && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    if (text.includes('"') || text.includes(delimiter) || /[\r\n]/.test(text))
      return `"${text.replace(/"/g, '""')}"`;
    return text;
  };

  const convertDelimited = async (input: {
    text: string;
    delimiter: (typeof DELIMITERS)[number];
    trimCells: boolean;
    formulaSafe: boolean;
    target: "," | "\t";
  }) => {
    const textEngine = await import("@utilora/text-engine");
    const parsed = textEngine.parseCsvRows(input.text.replace(/^\uFEFF/, ""), {
      delimiter: input.delimiter === "auto" ? undefined : input.delimiter,
      maxBytes: 8 * 1024 * 1024,
    });
    const normalize = (value: string) =>
      input.trimCells ? value.trim() : value;
    const result = parsed.rows
      .map((row) =>
        row
          .map((cell) => textEngine.escapeCsvField(normalize(cell), false))
          .join(input.target),
      )
      .join("\n");
    return {
      result,
      rowCount: parsed.rows.length,
      columns: parsed.rows.reduce((max, row) => Math.max(max, row.length), 0),
    };
  };

  const csvToTsv = define({
    id: "csv_to_tsv",
    name: "CSV to TSV converter",
    slug: "csv-to-tsv",
    category: "files",
    description:
      "Convert CSV text (or another delimited text) to tab-separated values with quote-aware parsing.",
    topics: ["convert"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 4_500_000,
    input: z.object({
      text: z.string().max(2_000_000),
      ...sharedDelimitedOptions,
    }),
    output: z.object({
      result: z.string(),
      rowCount: z.number().int().nonnegative(),
      columns: z.number().int().nonnegative(),
    }),
    example: { text: "name,age\nAda,36\nLin,37" },
    fields: [
      field("text", "CSV text"),
      field("delimiter", "Source delimiter", "select", DELIMITERS),
      field("trimCells", "Trim cells", "boolean"),
    ],
    execute: async (input) => convertDelimited({ ...input, target: "\t" }),
  });

  const tsvToCsv = define({
    id: "tsv_to_csv",
    name: "TSV to CSV converter",
    slug: "tsv-to-csv",
    category: "files",
    description:
      "Convert tab-separated values to properly quoted CSV, preserving embedded tabs and newlines.",
    topics: ["convert"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 4_500_000,
    input: z.object({
      text: z.string().max(2_000_000),
      ...sharedDelimitedOptions,
    }),
    output: z.object({
      result: z.string(),
      rowCount: z.number().int().nonnegative(),
      columns: z.number().int().nonnegative(),
    }),
    example: { text: "name\tage\nAda\t36\nLin\t37" },
    fields: [
      field("text", "TSV text"),
      field("delimiter", "Source delimiter", "select", DELIMITERS),
      field("trimCells", "Trim cells", "boolean"),
    ],
    execute: async (input) => convertDelimited({ ...input, target: "," }),
  });

  const csvToXlsx = define({
    id: "csv_to_xlsx",
    name: "CSV to XLSX converter",
    slug: "csv-to-xlsx",
    category: "files",
    description:
      "Convert CSV text into a valid single-sheet Excel workbook. Text values are written as strings, never as formulas.",
    topics: ["convert"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 20_000,
    maxInputBytes: 4_500_000,
    maxOutputBytes: 8_000_000,
    input: z.object({
      text: z.string().max(2_000_000),
      delimiter: z.enum(DELIMITERS).default("auto"),
      inferTypes: z.boolean().default(false),
      sheetName: z.string().max(31).default("Sheet1"),
      outputName: z.string().max(120).optional(),
    }),
    output: withOutputFile({
      rowCount: z.number().int().nonnegative(),
      columnCount: z.number().int().nonnegative(),
      sheetName: z.string(),
      warnings: z.array(z.string()).max(10),
    }),
    example: { text: "name,age\nAda,36\nLin,37" },
    fields: [
      field("text", "CSV text"),
      field("delimiter", "Delimiter", "select", DELIMITERS),
      field("inferTypes", "Infer numbers", "boolean"),
      field("sheetName", "Sheet name"),
      field("outputName", "Output name"),
    ],
    execute: async (input, ctx) => {
      const textEngine = await import("@utilora/text-engine");
      const engine = await import("@utilora/archive-engine");
      const parsed = textEngine.parseCsvRows(
        input.text.replace(/^\uFEFF/, ""),
        {
          delimiter: input.delimiter === "auto" ? undefined : input.delimiter,
          maxBytes: 8 * 1024 * 1024,
        },
      );
      const warnings: string[] = [];
      const rows = parsed.rows;
      const columnCount = rows.reduce(
        (max, row) => Math.max(max, row.length),
        0,
      );
      const numeric = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
      const sheetRows = rows
        .map((row, rowIndex) => {
          const cells = row
            .map((value, columnIndexValue) => {
              const reference = `${columnName(columnIndexValue)}${rowIndex + 1}`;
              const isNumeric =
                input.inferTypes &&
                numeric.test(value) &&
                !/^0\d/.test(value) &&
                value.replace(/[^0-9]/g, "").length <= 15;
              if (isNumeric) return `<c r="${reference}"><v>${value}</v></c>`;
              return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
            })
            .join("");
          return `<row r="${rowIndex + 1}">${cells}</row>`;
        })
        .join("");
      if (rows.some((row) => row.some((cell) => /^[=+\-@\t\r]/.test(cell))))
        warnings.push(
          "Cells starting with = + @ were written as literal text, never as formulas.",
        );
      const sheetName =
        (input.sheetName || "Sheet1")
          .replace(/[\\/?*[\]:]/g, "-")
          .slice(0, 31) || "Sheet1";
      const packageFiles = [
        {
          name: "[Content_Types].xml",
          bytes: new TextEncoder().encode(
            xmlDocument(
              `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
            ),
          ),
        },
        {
          name: "_rels/.rels",
          bytes: new TextEncoder().encode(
            xmlDocument(
              `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
            ),
          ),
        },
        {
          name: "xl/workbook.xml",
          bytes: new TextEncoder().encode(
            xmlDocument(
              `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
            ),
          ),
        },
        {
          name: "xl/_rels/workbook.xml.rels",
          bytes: new TextEncoder().encode(
            xmlDocument(
              `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
            ),
          ),
        },
        {
          name: "xl/styles.xml",
          bytes: new TextEncoder().encode(
            xmlDocument(
              `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>`,
            ),
          ),
        },
        {
          name: "xl/worksheets/sheet1.xml",
          bytes: new TextEncoder().encode(
            xmlDocument(
              `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`,
            ),
          ),
        },
      ];
      ctx.progress(0.6);
      const archive = engine.createZip(packageFiles);
      const stored = await emitToolFile(
        ctx,
        archive.bytes,
        safeOutName(input.outputName, "converted", "xlsx"),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "xlsx",
      );
      return {
        ...stored,
        rowCount: rows.length,
        columnCount,
        sheetName,
        warnings,
      };
    },
    processing: {
      engine: "archive-engine + text-engine (OOXML)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
    },
  });

  const xlsxToCsv = define({
    id: "xlsx_to_csv",
    name: "XLSX to CSV converter",
    slug: "xlsx-to-csv",
    category: "files",
    description:
      "Extract a worksheet from an Excel workbook as CSV, resolving shared strings, inline text and date-formatted cells.",
    topics: ["convert", "extract"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 20_000,
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 8_000_000,
    input: withFileSource({
      sheet: z.number().int().min(1).max(200).default(1),
      delimiter: z.enum([",", ";", "\t", "|"]).default(","),
      formulaValues: z.boolean().default(true),
      formulaSafe: z.boolean().default(true),
    }),
    output: z.object({
      result: z.string(),
      sheetName: z.string(),
      sheetCount: z.number().int().positive(),
      rowCount: z.number().int().nonnegative(),
      columnCount: z.number().int().nonnegative(),
      warnings: z.array(z.string()).max(20),
    }),
    example: { bytes: exampleXlsxBytes },
    fields: [
      field("bytes", "XLSX file", "file"),
      field("sheet", "Sheet number", "number"),
      field("delimiter", "CSV delimiter", "select", [",", ";", "\t", "|"]),
      field("formulaValues", "Use cached formula values", "boolean"),
      field("formulaSafe", "Neutralize formulas in CSV", "boolean"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const textEngine = await import("@utilora/text-engine");
      const bytes = await readToolBytes(input, ctx);
      const warnings: string[] = [];
      let extracted;
      try {
        extracted = engine.extractZip(bytes, {
          maxEntryBytes: 32 * 1024 * 1024,
          maxTotalBytes: 64 * 1024 * 1024,
          maxExtractedFiles: 500,
          allowNestedArchives: true,
        });
      } catch (error) {
        throw new Error(
          `This is not a readable XLSX workbook (${error instanceof Error ? error.message : "invalid ZIP container"}). Password-protected or legacy .xls files are not supported.`,
        );
      }
      const byName = new Map(
        extracted.files.map((file) => [file.name, file.bytes]),
      );
      if (!byName.has("xl/workbook.xml"))
        throw new Error(
          "xl/workbook.xml is missing: this ZIP is not an Excel workbook.",
        );
      const parse = (name: string) => {
        const data = byName.get(name);
        if (!data) return undefined;
        return textEngine.parseXmlSafe(
          new TextDecoder("utf-8", { fatal: false }).decode(data),
          { maxBytes: 16 * 1024 * 1024, maxDepth: 256, maxNodes: 500_000 },
        ) as unknown as XmlNode;
      };
      const workbook = parse("xl/workbook.xml");
      const sheets = descendantsNamed(workbook, "sheet");
      if (input.sheet > sheets.length)
        throw new Error(
          `Sheet ${input.sheet} does not exist; the workbook has ${sheets.length}.`,
        );
      const sheetInfo = sheets[input.sheet - 1];
      const sheetName = sheetInfo?.attributes.name ?? `Sheet${input.sheet}`;
      const rels = parse("xl/_rels/workbook.xml.rels");
      const relationshipTargets = new Map(
        descendantsNamed(rels, "Relationship").map((item) => [
          item.attributes.Id ?? "",
          item.attributes.Target ?? "",
        ]),
      );
      const relationId = sheetInfo?.attributes["r:id"] ?? "";
      const relTarget = relationshipTargets.get(relationId) ?? "";
      const sheetPath = relTarget
        ? relTarget.startsWith("/")
          ? relTarget.slice(1)
          : `xl/${relTarget.replace(/^\.\//, "")}`
        : `xl/worksheets/sheet${input.sheet}.xml`;
      const sheet =
        parse(sheetPath) ??
        parse(
          extracted.files.find((file) =>
            file.name.startsWith("xl/worksheets/sheet"),
          )?.name ?? "",
        );
      if (!sheet)
        throw new Error("No worksheet XML was found in the workbook.");
      const sharedStrings = (() => {
        const root = parse("xl/sharedStrings.xml");
        if (!root) return [] as string[];
        return childrenNamed(root, "si").map((item) => textContent(item));
      })();
      if (byName.has("xl/vbaProject.bin"))
        warnings.push(
          "The workbook contains macros. They were ignored, never executed.",
        );
      if (byName.has("xl/externalLinks/externalLink1.xml"))
        warnings.push(
          "External workbook links were ignored and never fetched.",
        );
      const stylesRoot = parse("xl/styles.xml");
      const dateStyles: boolean[] = (() => {
        const list = firstNamed(stylesRoot, "cellXfs");
        const xfs = childrenNamed(list, "xf");
        const custom = new Map<number, string>();
        for (const format of childrenNamed(
          firstNamed(stylesRoot, "numFmts"),
          "numFmt",
        ))
          custom.set(
            Number(format.attributes.numFmtId),
            format.attributes.formatCode ?? "",
          );
        const builtIn = new Set([
          14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47,
        ]);
        return xfs.map((xf) => {
          const id = Number(xf.attributes.numFmtId ?? 0);
          if (builtIn.has(id)) return true;
          const code = (custom.get(id) ?? "")
            .replace(/\[[^\]]*\]/g, "")
            .replace(/"[^"]*"/g, "");
          return /[ymdhs]/i.test(code);
        });
      })();
      const excelDate = (serial: number) => {
        const date = new Date(Math.round((serial - 25569) * 86400000));
        if (Number.isNaN(date.getTime())) return String(serial);
        return Number.isInteger(serial)
          ? date.toISOString().slice(0, 10)
          : date.toISOString().replace(/\.\d{3}Z$/, "Z");
      };
      const rows: string[][] = [];
      let formulaCount = 0;
      for (const row of descendantsNamed(sheet, "row")) {
        const cells: string[] = [];
        for (const cell of childrenNamed(row, "c")) {
          const index = columnIndex(cell.attributes.r ?? "");
          const type = cell.attributes.t ?? "n";
          const formula = firstNamed(cell, "f");
          if (formula) formulaCount += 1;
          let value = "";
          if (formula && !input.formulaValues) {
            value = `=${textContent(formula)}`;
          } else if (type === "inlineStr") {
            value = textContent(firstNamed(cell, "is"));
          } else {
            const raw = textContent(firstNamed(cell, "v"));
            if (type === "s") value = sharedStrings[Number(raw)] ?? "";
            else if (type === "b") value = raw === "1" ? "TRUE" : "FALSE";
            else if (type === "str" || type === "e") value = raw;
            else {
              const styleIndex = Number(cell.attributes.s ?? 0);
              value =
                dateStyles[styleIndex] && raw !== ""
                  ? excelDate(Number(raw))
                  : raw;
            }
          }
          cells[index] = value;
        }
        rows.push(Array.from(cells, (value) => value ?? ""));
      }
      const columnCount = rows.reduce(
        (max, row) => Math.max(max, row.length),
        0,
      );
      const result = rows
        .map((row) =>
          row
            .map((cell) =>
              escapeDelimited(cell, input.delimiter, input.formulaSafe),
            )
            .join(input.delimiter),
        )
        .join("\n");
      if (rows.length === 0) warnings.push("The selected sheet is empty.");
      if (formulaCount > 0 && input.formulaValues)
        warnings.push(
          `${formulaCount} formula cells were exported as their cached values, not recalculated.`,
        );
      if (formulaCount > 0 && !input.formulaValues)
        warnings.push(
          `${formulaCount} formula cells were exported as formula text and were not executed.`,
        );
      return {
        result,
        sheetName,
        sheetCount: sheets.length,
        rowCount: rows.length,
        columnCount,
        warnings,
      };
    },
    processing: {
      engine: "archive-engine + text-engine (OOXML)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      fileInput: true,
    },
  });

  const txtToDocx = define({
    id: "txt_to_docx",
    name: "TXT to DOCX converter",
    slug: "txt-to-docx",
    category: "files",
    description:
      "Turn plain text into a valid Word document with configurable font, size, spacing, margins, page size and orientation.",
    topics: ["convert"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 20_000,
    maxInputBytes: 4_500_000,
    maxOutputBytes: 8_000_000,
    input: z.object({
      text: z.string().max(2_000_000),
      fontFamily: z.string().max(60).default("Calibri"),
      fontSize: z.number().min(6).max(72).default(11),
      lineSpacing: z.number().min(1).max(3).default(1.15),
      marginInches: z.number().min(0.25).max(2).default(1),
      pageSize: z.enum(["letter", "a4"]).default("letter"),
      orientation: z.enum(["portrait", "landscape"]).default("portrait"),
      title: z.string().max(200).default(""),
      author: z.string().max(100).default(""),
      outputName: z.string().max(120).optional(),
    }),
    output: withOutputFile({
      paragraphCount: z.number().int().nonnegative(),
      characterCount: z.number().int().nonnegative(),
    }),
    example: {
      text: "Utilora document\n\nCreated from plain text.\nSecond paragraph line.",
    },
    fields: [
      field("text", "Text"),
      field("fontFamily", "Font"),
      field("fontSize", "Font size (pt)", "number"),
      field("lineSpacing", "Line spacing", "number"),
      field("marginInches", "Margin (inches)", "number"),
      field("pageSize", "Page size", "select", ["letter", "a4"]),
      field("orientation", "Orientation", "select", ["portrait", "landscape"]),
      field("title", "Title"),
      field("author", "Author"),
      field("outputName", "Output name"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const lines = input.text.replace(/\r\n?/g, "\n").split("\n");
      const spacing = Math.round(240 * input.lineSpacing);
      const halfPoints = Math.round(input.fontSize * 2);
      const paragraphXml = lines
        .map((line) =>
          line.length === 0
            ? `<w:p><w:pPr><w:spacing w:line="${spacing}" w:lineRule="auto"/></w:pPr></w:p>`
            : `<w:p><w:pPr><w:spacing w:line="${spacing}" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="${escapeXml(input.fontFamily)}" w:hAnsi="${escapeXml(input.fontFamily)}"/><w:sz w:val="${halfPoints}"/><w:szCs w:val="${halfPoints}"/></w:rPr><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`,
        )
        .join("");
      const base = input.pageSize === "a4" ? [11906, 16838] : [12240, 15840];
      const [width, height] =
        input.orientation === "landscape" ? [base[1], base[0]] : base;
      const margin = Math.round(input.marginInches * 1440);
      const documentXml = xmlDocument(
        `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphXml}<w:sectPr><w:pgSz w:w="${width}" w:h="${height}"${input.orientation === "landscape" ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`,
      );
      const contentTypes = xmlDocument(
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
      );
      const rootRels = xmlDocument(
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
      );
      const coreXml = xmlDocument(
        `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(input.title)}</dc:title><dc:creator>${escapeXml(input.author)}</dc:creator></cp:coreProperties>`,
      );
      const archive = engine.createZip([
        {
          name: "[Content_Types].xml",
          bytes: new TextEncoder().encode(contentTypes),
        },
        { name: "_rels/.rels", bytes: new TextEncoder().encode(rootRels) },
        {
          name: "word/document.xml",
          bytes: new TextEncoder().encode(documentXml),
        },
        { name: "docProps/core.xml", bytes: new TextEncoder().encode(coreXml) },
      ]);
      ctx.progress(0.8);
      const stored = await emitToolFile(
        ctx,
        archive.bytes,
        safeOutName(input.outputName, "document", "docx"),
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "docx",
      );
      return {
        ...stored,
        paragraphCount: lines.filter((line) => line.length > 0).length,
        characterCount: input.text.length,
      };
    },
    processing: {
      engine: "archive-engine (OOXML packaging)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
    },
  });

  const docxToTxt = define({
    id: "docx_to_txt",
    name: "DOCX to TXT converter",
    slug: "docx-to-txt",
    category: "files",
    description:
      "Extract paragraphs and table text from a Word document as plain text. Formatting is not preserved.",
    topics: ["convert", "extract"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 20_000,
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 8_000_000,
    input: withFileSource({
      markdownHeadings: z.boolean().default(false),
    }),
    output: z.object({
      result: z.string(),
      paragraphs: z.number().int().nonnegative(),
      tables: z.number().int().nonnegative(),
      characters: z.number().int().nonnegative(),
      warnings: z.array(z.string()).max(20),
    }),
    example: { bytes: exampleDocxBytes },
    fields: [
      field("bytes", "DOCX file", "file"),
      field("markdownHeadings", "Prefix headings with #", "boolean"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const textEngine = await import("@utilora/text-engine");
      const bytes = await readToolBytes(input, ctx);
      const warnings: string[] = [];
      let extracted;
      try {
        extracted = engine.extractZip(bytes, {
          maxEntryBytes: 32 * 1024 * 1024,
          maxTotalBytes: 64 * 1024 * 1024,
          maxExtractedFiles: 500,
          allowNestedArchives: true,
        });
      } catch (error) {
        throw new Error(
          `This is not a readable DOCX file (${error instanceof Error ? error.message : "invalid ZIP container"}). Password-protected or legacy .doc files are not supported.`,
        );
      }
      const documentEntry = extracted.files.find(
        (file) => file.name === "word/document.xml",
      );
      if (!documentEntry)
        throw new Error("word/document.xml is missing: not a Word document.");
      if (extracted.files.some((file) => file.name === "word/vbaProject.bin"))
        warnings.push(
          "The document contains macros. They were ignored, never executed.",
        );
      const root = textEngine.parseXmlSafe(
        new TextDecoder("utf-8", { fatal: false }).decode(documentEntry.bytes),
        { maxBytes: 32 * 1024 * 1024, maxDepth: 256, maxNodes: 1_000_000 },
      ) as unknown as XmlNode;
      const body = firstNamed(root, "w:body");
      const lines: string[] = [];
      let paragraphs = 0;
      let tables = 0;
      const renderParagraph = (node: XmlNode): string => {
        let text = "";
        const walk = (child: XmlNode | string) => {
          if (typeof child === "string") {
            text += child;
            return;
          }
          switch (child.name) {
            case "w:t":
              text += textContent(child);
              return;
            case "w:tab":
              text += "\t";
              return;
            case "w:br":
            case "w:cr":
              text += "\n";
              return;
            default:
              child.children.forEach(walk);
          }
        };
        node.children.forEach(walk);
        const style = firstNamed(node, "w:pStyle")?.attributes["w:val"] ?? "";
        const headingMatch = style.match(/^Heading(\d)$/i);
        if (input.markdownHeadings && headingMatch)
          return `${"#".repeat(Number(headingMatch[1]))} ${text}`;
        return text;
      };
      const renderTable = (node: XmlNode) => {
        tables += 1;
        for (const row of childrenNamed(node, "w:tr")) {
          const cells: string[] = [];
          for (const cell of childrenNamed(row, "w:tc")) {
            const cellText = childrenNamed(cell, "w:p")
              .map((paragraph) => renderParagraph(paragraph))
              .filter((value) => value.length > 0)
              .join(" ");
            cells.push(cellText);
          }
          lines.push(cells.join("\t"));
        }
      };
      for (const child of body?.children ?? []) {
        if (typeof child === "string") continue;
        if (child.name === "w:p") {
          const text = renderParagraph(child);
          if (text.trim().length > 0) paragraphs += 1;
          lines.push(text);
        } else if (child.name === "w:tbl") {
          renderTable(child);
        }
      }
      const result = lines
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (!result) warnings.push("No text was found in the document.");
      return {
        result,
        paragraphs,
        tables,
        characters: result.length,
        warnings,
      };
    },
    processing: {
      engine: "archive-engine + text-engine (OOXML)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      fileInput: true,
    },
  });

  return [
    csvToTsv,
    tsvToCsv,
    csvToXlsx,
    xlsxToCsv,
    txtToDocx,
    docxToTxt,
  ] as const;
}
