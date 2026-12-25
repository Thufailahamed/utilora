import { extractZip } from "@utilora/archive-engine";
import type { XmlNode } from "@utilora/text-engine";
import {
  ProjectBuilder,
  clamp,
  clamp as clampNumber,
  estimateTextWidth,
  fontSizeToPt,
  lengthToPt,
  mapFont,
  parseColor,
  round,
  sanitizeText,
  wrapText,
} from "../project.ts";
import {
  baseImportResult,
  childElements,
  childrenNamed,
  decodeXml,
  descendantsNamed,
  firstDescendant,
  firstNamed,
  plainText,
  type AdapterInput,
  type ImportAdapter,
} from "./common.ts";

type StyleProps = {
  fontFamily?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  align?: "left" | "center" | "right";
  marginTop?: number;
  marginBottom?: number;
  marginLeft?: number;
  marginRight?: number;
  textIndent?: number;
  breakBefore?: boolean;
  background?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  fillImage?: string;
  fillImageMode?: string;
  paddingTop?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  verticalAlign?: string;
  rowHeight?: number;
  columnWidth?: number;
  wrap?: string;
  display?: string;
  visibility?: string;
};

type RawStyle = {
  name: string;
  family: string;
  parent?: string;
  props: StyleProps;
};

const STYLE_FAMILY: Record<string, string> = {
  "style:text-properties": "text",
  "style:paragraph-properties": "paragraph",
  "style:graphic-properties": "graphic",
  "style:drawing-page-properties": "graphic",
  "style:table-cell-properties": "graphic",
  "style:table-row-properties": "graphic",
  "style:table-column-properties": "graphic",
  "style:section-properties": "graphic",
  "style:chart-properties": "graphic",
};

function readStyleProps(
  node: XmlNode,
  fontFaces: Map<string, string>,
): StyleProps {
  const props: StyleProps = {};
  const attrs = node.attributes;
  const a = (key: string) => attrs[key];
  const family = a("style:font-name");
  if (family) {
    const face = fontFaces.get(family) ?? family;
    props.fontFamily = face;
  }
  if (a("fo:font-family")) props.fontFamily = a("fo:font-family");
  const size =
    a("fo:font-size") ??
    a("style:font-size-asian") ??
    a("style:font-size-complex");
  if (size) props.fontSize = fontSizeToPt(size);
  const weight = a("fo:font-weight");
  if (weight) props.bold = /bold|[6-9]00/i.test(weight);
  if (
    a("style:font-weight-asian") &&
    /bold/i.test(a("style:font-weight-asian")!)
  )
    props.bold = true;
  if (a("fo:font-style") === "italic" || a("fo:font-style") === "oblique")
    props.italic = true;
  if (a("fo:color"))
    props.color = parseColor(a("fo:color"), undefined) ?? undefined;
  const align = a("fo:text-align");
  if (align === "center" || align === "end" || align === "right")
    props.align = align === "center" ? "center" : "right";
  else if (align === "start" || align === "left" || align === "justify")
    props.align = "left";
  for (const [attr, key] of [
    ["fo:margin-top", "marginTop"],
    ["fo:margin-bottom", "marginBottom"],
    ["fo:margin-left", "marginLeft"],
    ["fo:margin-right", "marginRight"],
    ["fo:text-indent", "textIndent"],
  ] as const) {
    const value = a(attr);
    if (value) props[key] = lengthToPt(value);
  }
  if (a("fo:break-before") === "page") props.breakBefore = true;
  const background = a("fo:background-color") ?? a("draw:fill-color");
  if (background) {
    const parsed = parseColor(background, null);
    if (parsed) props.background = parsed;
  }
  const fill = a("draw:fill");
  if (fill) {
    if (fill === "none" || fill === "bitmap" || fill === "gradient")
      props.fill = fill;
    else props.fill = "solid";
  }
  const fillColor = a("draw:fill-color");
  if (fillColor) {
    const parsed = parseColor(fillColor, null);
    if (parsed) props.fill = parsed;
  }
  if (a("draw:fill-image-name")) props.fillImage = a("draw:fill-image-name");
  if (a("style:repeat")) props.fillImageMode = a("style:repeat");
  const stroke = a("draw:stroke");
  if (stroke) props.stroke = stroke;
  const strokeColor = a("svg:stroke-color");
  if (strokeColor)
    props.stroke = parseColor(strokeColor, undefined) ?? props.stroke;
  const strokeWidth = a("svg:stroke-width") ?? a("draw:stroke-width");
  if (strokeWidth) props.strokeWidth = lengthToPt(strokeWidth);
  for (const [attr, key] of [
    ["fo:padding-top", "paddingTop"],
    ["fo:padding-bottom", "paddingBottom"],
    ["fo:padding-left", "paddingLeft"],
    ["fo:padding-right", "paddingRight"],
  ] as const) {
    const value = a(attr);
    if (value) props[key] = lengthToPt(value);
  }
  const va = a("draw:textarea-vertical-align") ?? a("style:vertical-align");
  if (va) props.verticalAlign = va;
  if (a("style:row-height"))
    props.rowHeight = lengthToPt(a("style:row-height"));
  if (a("style:column-width"))
    props.columnWidth = lengthToPt(a("style:column-width"));
  if (a("fo:wrap-option")) props.wrap = a("fo:wrap-option");
  if (a("draw:display")) props.display = a("draw:display");
  if (a("draw:visibility")) props.visibility = a("draw:visibility");
  if (a("style:may-break-between-rows")) {
    // Kept as a parse hint; not used for rendering.
  }
  return props;
}

function mergeProps(base: StyleProps, override: StyleProps): StyleProps {
  const out: StyleProps = { ...base };
  for (const [key, value] of Object.entries(override) as [
    keyof StyleProps,
    StyleProps[keyof StyleProps],
  ][]) {
    if (value !== undefined && value !== null)
      (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

class StyleSheet {
  private raw = new Map<string, RawStyle>();
  private defaults = new Map<string, StyleProps>();
  private cache = new Map<string, StyleProps>();
  private fontFaces = new Map<string, string>();
  private fillImages = new Map<string, string>();

  constructor(xmlRoots: XmlNode[]) {
    for (const root of xmlRoots) {
      for (const face of descendantsNamed(root, "style:font-face")) {
        const name = face.attributes["style:name"];
        const family = face.attributes["svg:font-family"];
        if (name && family)
          this.fontFaces.set(name, family.replace(/^['"]|['"]$/g, ""));
      }
      for (const image of descendantsNamed(root, "draw:fill-image")) {
        const name = image.attributes["draw:name"];
        const href = image.attributes["xlink:href"];
        if (name && href) this.fillImages.set(name, href);
      }
      for (const node of descendantsNamed(root, "style:style")) {
        const name = node.attributes["style:name"];
        const family = node.attributes["style:family"] ?? "";
        if (!name) continue;
        const props: StyleProps = {};
        for (const child of childElements(node)) {
          if (STYLE_FAMILY[child.name])
            Object.assign(
              props,
              mergeProps(props, readStyleProps(child, this.fontFaces)),
            );
          if (
            child.name === "style:table-properties" ||
            child.name === "style:drawing-page-properties"
          )
            Object.assign(
              props,
              mergeProps(props, readStyleProps(child, this.fontFaces)),
            );
        }
        this.raw.set(name, {
          name,
          family,
          parent: node.attributes["style:parent-style-name"],
          props,
        });
      }
      for (const node of descendantsNamed(root, "style:default-style")) {
        const family = node.attributes["style:family"] ?? "";
        let props: StyleProps = {};
        for (const child of childElements(node)) {
          props = mergeProps(props, readStyleProps(child, this.fontFaces));
        }
        this.defaults.set(
          family,
          mergeProps(this.defaults.get(family) ?? {}, props),
        );
      }
    }
  }

  resolve(name: string | undefined): StyleProps {
    if (!name) return {};
    const cached = this.cache.get(name);
    if (cached) return cached;
    const chain: RawStyle[] = [];
    const seen = new Set<string>();
    let current = this.raw.get(name);
    while (current && !seen.has(current.name)) {
      seen.add(current.name);
      chain.unshift(current);
      current = current.parent ? this.raw.get(current.parent) : undefined;
    }
    const family = this.raw.get(name)?.family ?? "";
    let result: StyleProps = { ...(this.defaults.get(family) ?? {}) };
    if (
      family === "paragraph" ||
      family === "text" ||
      family === "presentation"
    )
      result = mergeProps(
        { ...(this.defaults.get("paragraph") ?? {}) },
        result,
      );
    for (const item of chain) result = mergeProps(result, item.props);
    this.cache.set(name, result);
    return result;
  }

  defaultFor(family: string): StyleProps {
    return this.defaults.get(family) ?? {};
  }

  imageForFill(name: string | undefined): string | undefined {
    if (!name) return undefined;
    return this.fillImages.get(name);
  }
}

type PageLayout = {
  width: number;
  height: number;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  background: string;
  orientation?: string;
  columns?: number;
};

function readPageLayouts(root: XmlNode): Map<string, PageLayout> {
  const layouts = new Map<string, PageLayout>();
  for (const layout of descendantsNamed(root, "style:page-layout")) {
    const name = layout.attributes["style:name"];
    if (!name) continue;
    const props = firstDescendant(layout, "style:page-layout-properties");
    if (!props) continue;
    const a = props.attributes;
    const width = lengthToPt(a["fo:page-width"], 0);
    const height = lengthToPt(a["fo:page-height"], 0);
    if (!width || !height) continue;
    const bg =
      parseColor(
        a["fo:background-color"] ?? a["draw:fill-color"] ?? "",
        "#ffffff",
      ) ?? "#ffffff";
    layouts.set(name, {
      width,
      height,
      marginTop: lengthToPt(a["fo:margin-top"], 36),
      marginBottom: lengthToPt(a["fo:margin-bottom"], 36),
      marginLeft: lengthToPt(a["fo:margin-left"], 36),
      marginRight: lengthToPt(a["fo:margin-right"], 36),
      background: bg,
      orientation: a["style:print-orientation"],
      columns: Number(a["style:num-columns"] ?? "") || undefined,
    });
  }
  return layouts;
}

type OdfPackage = {
  files: Map<string, Uint8Array>;
  content: XmlNode;
  styles: XmlNode;
  meta?: XmlNode;
  mimetype: string;
  manifest: XmlNode;
};

function openOdf(input: AdapterInput): OdfPackage {
  const extracted = extractZip(input.bytes, {
    maxInputBytes: 16 * 1024 * 1024,
    maxEntries: 800,
    maxEntryBytes: 12 * 1024 * 1024,
    maxTotalBytes: 48 * 1024 * 1024,
    maxCompressionRatio: 1000,
    maxNesting: 1,
    allowNestedArchives: false,
    maxExtractedFiles: 800,
  });
  const files = new Map(extracted.files.map((file) => [file.name, file.bytes]));
  for (const name of files.keys()) {
    if (name.startsWith("Basic/") || name.startsWith("Scripts/"))
      throw new Error(
        "ODF macros are not accepted (Basic/Scripts folder found).",
      );
  }
  const read = (name: string) => files.get(name);
  const contentBytes = read("content.xml");
  const stylesBytes = read("styles.xml");
  const manifestBytes = read("META-INF/manifest.xml");
  if (!contentBytes || !stylesBytes || !manifestBytes)
    throw new Error(
      "Invalid ODF package: content.xml, styles.xml or manifest.xml is missing.",
    );
  const text = (bytes: Uint8Array) =>
    new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const manifestText = text(manifestBytes);
  if (/vnd\.sun\.star\.script|macro/i.test(manifestText))
    // Some manifest entries mention macro MIME types only when embedded; reject
    // script-bearing entries rather than executing or silently importing them.
    if (/vnd\.sun\.star\.(?:script|basic)/i.test(manifestText))
      throw new Error("ODF package contains embedded scripts or macros.");
  if (
    /<office:scripts[\s\S]*?<(?:office:event-listeners|script:script)/i.test(
      text(contentBytes),
    )
  )
    throw new Error(
      "ODF document contains executable event listeners or scripts.",
    );
  const content = decodeXml(contentBytes, { maxNodes: 500_000, maxDepth: 256 });
  const styles = decodeXml(stylesBytes, { maxNodes: 250_000, maxDepth: 256 });
  let meta: XmlNode | undefined;
  const metaBytes = read("meta.xml");
  if (metaBytes)
    meta = decodeXml(metaBytes, { maxNodes: 20_000, maxDepth: 64 });
  const mimetype = (
    text(read("mimetype") ?? new Uint8Array()).trim() ||
    manifestText.match(/office:mimetype="([^"]+)"/)?.[1] ||
    ""
  ).replace(/\s+/g, "");
  const manifest = decodeXml(manifestBytes, { maxNodes: 20_000, maxDepth: 64 });
  return { files, content, styles, meta, mimetype, manifest };
}

function metaInfo(meta: XmlNode | undefined): {
  title?: string;
  author?: string;
  authorEvidence?: string;
  description?: string;
  language?: string;
  licenseForms: { where: string; text: string }[];
} {
  if (!meta) return { licenseForms: [] };
  const officeMeta = firstDescendant(meta, "office:meta") ?? meta;
  const value = (name: string) => {
    const node = firstNamed(officeMeta, name);
    if (!node) return undefined;
    const text = plainText(node).trim();
    return text || undefined;
  };
  const initialCreator = value("meta:initial-creator");
  const creator = value("dc:creator");
  const licenseForms: { where: string; text: string }[] = [];
  for (const node of childrenNamed(officeMeta, "meta:user-defined")) {
    const name = node.attributes["meta:name"] ?? "user-defined";
    const text = plainText(node).trim();
    if (text)
      licenseForms.push({ where: `meta.xml meta:user-defined ${name}`, text });
  }
  const metaFields: [string, string][] = [
    ["dc:description", "dc:description"],
    ["dc:subject", "dc:subject"],
    ["dc:rights", "dc:rights"],
    ["meta:keyword", "meta:keyword"],
  ];
  for (const [tag, label] of metaFields) {
    for (const node of childrenNamed(officeMeta, tag)) {
      const text = plainText(node).trim();
      if (text) licenseForms.push({ where: `meta.xml ${label}`, text });
    }
  }
  const language =
    value("dc:language") ??
    firstNamed(officeMeta, "dc:language")?.attributes["xml:lang"] ??
    undefined;
  const author = creator ?? initialCreator;
  return {
    title: value("dc:title"),
    author,
    authorEvidence: author
      ? creator
        ? "ODF meta.xml dc:creator"
        : "ODF meta.xml meta:initial-creator"
      : undefined,
    description: value("dc:description"),
    language,
    licenseForms,
  };
}

function pageLayoutFor(
  styles: XmlNode,
  content: XmlNode,
  kind: "text" | "spreadsheet" | "presentation" | "drawing",
): PageLayout {
  const layouts = new Map<string, PageLayout>([
    ...readPageLayouts(styles),
    ...readPageLayouts(content),
  ]);
  if (kind === "presentation" || kind === "drawing") {
    for (const master of descendantsNamed(styles, "style:master-page")) {
      const layoutName = master.attributes["style:page-layout-name"];
      if (layoutName && layouts.has(layoutName))
        return layouts.get(layoutName)!;
    }
  }
  const first = layouts.values().next().value as PageLayout | undefined;
  if (first) return first;
  if (kind === "presentation")
    return {
      width: 793.7,
      height: 446.46,
      marginTop: 28,
      marginBottom: 28,
      marginLeft: 28,
      marginRight: 28,
      background: "#ffffff",
    };
  if (kind === "spreadsheet")
    return {
      width: 842,
      height: 595,
      marginTop: 24,
      marginBottom: 24,
      marginLeft: 24,
      marginRight: 24,
      background: "#ffffff",
    };
  return kind === "drawing"
    ? {
        width: 842,
        height: 595,
        marginTop: 18,
        marginBottom: 18,
        marginLeft: 18,
        marginRight: 18,
        background: "#ffffff",
      }
    : {
        width: 595,
        height: 842,
        marginTop: 36,
        marginBottom: 36,
        marginLeft: 36,
        marginRight: 36,
        background: "#ffffff",
      };
}

function normalizeAssetKey(href: string): string {
  let value = href.trim();
  try {
    value = decodeURIComponent(value);
  } catch {
    // Keep the original reference if it is not valid percent-encoding.
  }
  return value.replace(/^\.\//, "").replace(/^\/+/, "");
}

function assetFor(
  input: AdapterInput,
  href: string | undefined,
): { pngDataUrl: string; width: number; height: number } | undefined {
  if (!href) return undefined;
  const key = normalizeAssetKey(href);
  return input.assets?.get(key) ?? input.assets?.get(href);
}

function odfInlineText(node: XmlNode | undefined | null): string {
  if (!node) return "";
  let out = "";
  for (const child of node.children) {
    if (typeof child === "string") {
      out += child;
      continue;
    }
    switch (child.name) {
      case "text:s":
        out += " ".repeat(
          Math.max(
            1,
            Math.min(200, Number(child.attributes["text:c"] ?? 1) || 1),
          ),
        );
        break;
      case "text:tab":
        out += "    ";
        break;
      case "text:line-break":
        out += "\n";
        break;
      case "text:span":
      case "text:a":
      case "text:bookmark":
      case "text:bookmark-start":
      case "text:bookmark-end":
      case "text:reference-mark":
      case "text:reference-mark-start":
      case "text:reference-mark-end":
        out += odfInlineText(child);
        break;
      case "text:note":
        break;
      case "draw:frame":
      case "draw:image":
      case "draw:g":
        break;
      default:
        if (child.name.startsWith("text:")) out += odfInlineText(child);
        break;
    }
  }
  return out.replace(/\u00a0/g, " ");
}

function paragraphStyleName(node: XmlNode): string | undefined {
  return (
    node.attributes["text:style-name"] ??
    firstNamed(node, "text:span")?.attributes["text:style-name"] ??
    undefined
  );
}

function makeTextMetrics(): {
  fitString: (
    text: string,
    width: number,
    size: number,
    font: "Arial" | "Georgia" | "Courier New",
    bold?: boolean,
  ) => string;
} {
  const conservativeWidth = (
    text: string,
    size: number,
    font: "Arial" | "Georgia" | "Courier New",
    bold: boolean,
  ) =>
    text.length *
    size *
    (font === "Courier New" ? 0.62 : font === "Georgia" ? 0.55 : 0.6) *
    (bold ? 1.05 : 1);
  const fitString = (
    text: string,
    width: number,
    size: number,
    font: "Arial" | "Georgia" | "Courier New",
    bold = false,
  ) => {
    if (!text) return "";
    if (conservativeWidth(text, size, font, bold) <= width) return text;
    let lo = 1;
    let hi = text.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (
        conservativeWidth(text.slice(0, mid) + "…", size, font, bold) <= width
      )
        lo = mid;
      else hi = mid - 1;
    }
    return lo <= 1 ? "…" : text.slice(0, lo).trimEnd() + "…";
  };
  return { fitString };
}

type WriterContext = {
  input: AdapterInput;
  styles: StyleSheet;
  layout: PageLayout;
  builder: ProjectBuilder;
  metrics: ReturnType<typeof makeTextMetrics>;
  cursorY: number;
  pageHasContent: boolean;
  pagesStarted: number;
  paragraphCount: number;
  usedSpanFormatting: boolean;
  stopped: boolean;
};

function newWriterPage(ctx: WriterContext, background?: string): boolean {
  const sheet = ctx.builder.startPage(
    background ?? ctx.layout.background ?? "#ffffff",
  );
  if (!sheet) return false;
  ctx.cursorY = ctx.layout.marginTop;
  ctx.pageHasContent = false;
  ctx.pagesStarted += 1;
  return true;
}

function ensureWriterSpace(
  ctx: WriterContext,
  needed: number,
  background?: string,
) {
  const bottom = ctx.builder.height - ctx.layout.marginBottom;
  if (ctx.pageHasContent && ctx.cursorY + needed > bottom) {
    if (!newWriterPage(ctx, background)) {
      ctx.stopped = true;
      ctx.builder.limitations.add(
        "Content beyond the 20-page limit was omitted.",
      );
    }
  }
}

function addWriterParagraph(
  ctx: WriterContext,
  node: XmlNode,
  options: {
    headingLevel?: number;
    indent?: number;
    bullet?: string;
    background?: string;
  } = {},
) {
  if (
    node.attributes["text:style-name"] === "Footer" ||
    node.attributes["text:style-name"] === "Header"
  )
    return;
  const styleName = paragraphStyleName(node);
  const style = ctx.styles.resolve(styleName);
  const raw = odfInlineText(node).replace(/\r/g, "");
  const text = sanitizeText(raw);
  if (!text.trim()) {
    ctx.cursorY += Math.min(10, (style.fontSize ?? 11) * 0.7);
    return;
  }
  const spans = descendantsNamed(node, "text:span").length;
  if (spans > 0) ctx.usedSpanFormatting = true;
  if (style.breakBefore && ctx.pageHasContent)
    newWriterPage(ctx, options.background);
  const heading = options.headingLevel;
  let size = clampNumber(
    style.fontSize ?? (heading ? Math.max(13, 24 - heading * 3) : 10.5),
    6,
    72,
  );
  if (heading) size = Math.max(size, 18 - heading * 2);
  const bold = style.bold ?? Boolean(heading);
  const font = mapFont(style.fontFamily, heading ? "Georgia" : "Arial");
  const color = style.color ?? "#181818";
  const marginLeft = Math.max(0, style.marginLeft ?? 0) + (options.indent ?? 0);
  const marginTop = Math.max(0, style.marginTop ?? (heading ? 10 : 0));
  const marginBottom = Math.max(0, style.marginBottom ?? (heading ? 6 : 5));
  const baseX = ctx.layout.marginLeft + marginLeft;
  const fullWidth =
    ctx.builder.width - ctx.layout.marginLeft - ctx.layout.marginRight;
  const availableWidth = Math.max(
    90,
    fullWidth - marginLeft - (style.marginRight ?? 0),
  );
  const prefix = options.bullet ?? "";
  const content = prefix ? prefix + text : text;
  const wrappedText = content;
  const lines = wrapText(wrappedText, availableWidth, size, font, bold, 40);
  const lineHeight = size * 1.3;
  const blockHeight = lines.length * lineHeight + size * 0.2;
  ensureWriterSpace(
    ctx,
    blockHeight + marginTop + marginBottom,
    options.background,
  );
  if (ctx.stopped) return;
  // Reset style after possible page break: same layout.
  const y = ctx.cursorY + marginTop;
  if (style.background || options.background) {
    const bg = style.background ?? options.background!;
    if (bg && bg !== "#ffffff" && bg !== "#000000") {
      ctx.builder.addRect(
        heading ? "Heading background" : "Paragraph background",
        clampNumber(baseX - 2, 0, ctx.builder.width - 1),
        round(y - 1),
        round(Math.min(availableWidth + 4, ctx.builder.width - baseX)),
        round(blockHeight + 2),
        bg,
      );
    }
  }
  let textX = baseX;
  if (style.align === "center") {
    const maxLineWidth = Math.max(
      ...lines.map((line) => estimateTextWidth(line, size, font, bold)),
      0,
    );
    textX = baseX + Math.max(0, (availableWidth - maxLineWidth) / 2);
  } else if (style.align === "right") {
    const maxLineWidth = Math.max(
      ...lines.map((line) => estimateTextWidth(line, size, font, bold)),
      0,
    );
    textX = baseX + Math.max(0, availableWidth - maxLineWidth);
  }
  const label = heading
    ? "Heading"
    : options.bullet
      ? "List item"
      : text.split("\n")[0]!.slice(0, 40) || "Paragraph";
  ctx.builder.addText(
    label,
    lines.join("\n"),
    textX,
    y,
    Math.max(60, availableWidth),
    size,
    { color, font, bold, wrap: false },
  );
  ctx.cursorY = y + blockHeight + marginBottom;
  ctx.pageHasContent = true;
  ctx.paragraphCount += 1;
}

function addWriterTable(ctx: WriterContext, table: XmlNode) {
  const rows = descendantsNamed(table, "table:table-row").filter(
    (row) => !row.name.includes("covered"),
  );
  if (!rows.length) return;
  const columnWidths: number[] = [];
  for (const col of descendantsNamed(table, "table:table-column")) {
    const repeat = Math.max(
      1,
      Math.min(
        30,
        Number(col.attributes["table:number-columns-repeated"] ?? 1) || 1,
      ),
    );
    const width = ctx.styles.resolve(
      col.attributes["table:style-name"],
    ).columnWidth;
    for (let i = 0; i < repeat; i++) columnWidths.push(width ?? 0);
  }
  const parsedRows: {
    cells: { text: string; col: number; style: StyleProps; span: number }[];
  }[] = [];
  let maxCols = 0;
  for (const row of rows) {
    const cells: {
      text: string;
      col: number;
      style: StyleProps;
      span: number;
    }[] = [];
    let col = 0;
    const rawCells = childElements(row).filter(
      (child) =>
        child.name === "table:table-cell" ||
        child.name === "table:covered-table-cell",
    );
    for (const cell of rawCells) {
      const repeat = Math.max(
        1,
        Math.min(
          40,
          Number(cell.attributes["table:number-columns-repeated"] ?? 1) || 1,
        ),
      );
      const span = Math.max(
        1,
        Math.min(
          20,
          Number(cell.attributes["table:number-columns-spanned"] ?? 1) || 1,
        ),
      );
      const text = childElements(cell)
        .filter(
          (child) =>
            child.name === "text:p" ||
            child.name === "text:h" ||
            child.name === "text:list",
        )
        .flatMap((child) =>
          child.name === "text:list"
            ? descendantsNamed(child, "text:p").map((p) => odfInlineText(p))
            : [odfInlineText(child)],
        )
        .map((part) => sanitizeText(part))
        .filter((part) => part.trim())
        .join("\n");
      const style = ctx.styles.resolve(cell.attributes["table:style-name"]);
      for (let r = 0; r < repeat; r++) {
        if (text.trim()) cells.push({ text, col, style, span });
        col += 1;
        if (col > 24) break;
      }
      col += span - 1;
    }
    maxCols = Math.max(maxCols, col);
    if (cells.length) parsedRows.push({ cells });
  }
  if (!parsedRows.length) return;
  const columns = Math.min(6, maxCols);
  const fullWidth =
    ctx.builder.width - ctx.layout.marginLeft - ctx.layout.marginRight;
  const defaultWidth = fullWidth / columns;
  const widths = Array.from({ length: columns }, (_, i) => {
    const configured = columnWidths[i];
    return configured && configured > 8 ? configured : defaultWidth;
  });
  const totalWidth = widths.reduce((sum, width) => sum + width, 0);
  const scale = fullWidth / Math.max(1, totalWidth);
  const scaledWidths = widths.map((width) => width * scale);
  const starts = scaledWidths.map(
    (_, i) =>
      ctx.layout.marginLeft +
      scaledWidths.slice(0, i).reduce((sum, w) => sum + w, 0),
  );
  for (const row of parsedRows) {
    if (ctx.stopped) break;
    const rowSizes = row.cells.map((cell) =>
      clampNumber(cell.style.fontSize ?? 9.5, 6, 24),
    );
    const rowSize = rowSizes.length ? Math.max(...rowSizes) : 9.5;
    const rowHeight = rowSize * 1.35 + 3;
    ensureWriterSpace(ctx, rowHeight);
    if (ctx.stopped) return;
    if (ctx.stopped) break;
    for (const cell of row.cells) {
      if (cell.col >= columns) continue;
      const width = scaledWidths[cell.col]!;
      const rawText = cell.text.replace(/\n+/g, " ").trim();
      if (!rawText) continue;
      const font = mapFont(cell.style.fontFamily, "Arial");
      const size = clampNumber(cell.style.fontSize ?? 9.5, 6, 24);
      const bold = cell.style.bold ?? false;
      const color = cell.style.color ?? "#181818";
      const fitted = ctx.metrics.fitString(
        rawText,
        width - 3,
        size,
        font,
        bold,
      );
      const x = starts[cell.col]! + 1;
      if (cell.style.background && cell.style.background !== "#ffffff") {
        ctx.builder.addRect(
          "Cell background",
          x,
          round(ctx.cursorY),
          round(width - 0.5),
          round(rowHeight - 1),
          cell.style.background,
        );
      }
      ctx.builder.addText(
        "Table cell",
        fitted,
        x,
        ctx.cursorY,
        Math.max(10, width - 2),
        size,
        { color, font, bold, wrap: false },
      );
    }
    ctx.cursorY += rowHeight;
    ctx.pageHasContent = true;
  }
  ctx.cursorY += 4;
}

function writeWriter(
  input: AdapterInput,
  pkg: OdfPackage,
  builder: ProjectBuilder,
  layout: PageLayout,
  styles: StyleSheet,
  meta: ReturnType<typeof metaInfo>,
) {
  void meta;
  const ctx: WriterContext = {
    input,
    styles,
    layout,
    builder,
    metrics: makeTextMetrics(),
    cursorY: layout.marginTop,
    pageHasContent: false,
    pagesStarted: 0,
    paragraphCount: 0,
    usedSpanFormatting: false,
    stopped: false,
  };
  newWriterPage(ctx);
  const body = firstDescendant(pkg.content, "office:text");
  if (!body) throw new Error("ODF Writer document has no office:text body.");
  const processBlocks = (parent: XmlNode, indent = 0, listDepth = 0) => {
    for (const node of childElements(parent)) {
      if (ctx.stopped) break;
      if (node.name === "text:p") {
        const style = styles.resolve(paragraphStyleName(node));
        if (
          node.attributes["text:style-name"] === "Footer" ||
          node.attributes["text:style-name"] === "Header"
        ) {
          continue;
        }
        const bottom = builder.height - layout.marginBottom;
        if (ctx.pageHasContent && style.breakBefore) newWriterPage(ctx);
        const rawText = odfInlineText(node);
        const savedLimit = builder.width;
        void savedLimit;
        addWriterParagraph(ctx, node, {
          indent,
          background: layout.background,
        });
        const softBreak = childElements(node).some(
          (child) => child.name === "text:soft-page-break",
        );
        const endsAtBottom = ctx.cursorY > bottom - 1;
        if (softBreak || endsAtBottom) {
          if (ctx.pageHasContent) newWriterPage(ctx);
        }
        if (rawText.length > 1500) {
          // The shared engine truncates text at 1500 characters per layer.
          builder.limitations.add(
            "Long paragraphs were truncated at 1,500 characters.",
          );
        }
      } else if (node.name === "text:h") {
        const level = Math.max(
          1,
          Math.min(6, Number(node.attributes["text:outline-level"] ?? 1) || 1),
        );
        addWriterParagraph(ctx, node, {
          headingLevel: level,
          indent,
          background: layout.background,
        });
      } else if (node.name === "text:list") {
        processBlocks(node, indent, listDepth + 1);
      } else if (node.name === "text:list-item") {
        const before = ctx.paragraphCount;
        // List item text is handled by its paragraphs; add bullets to the first.
        const paragraphs = childElements(node).filter(
          (child) => child.name === "text:p" || child.name === "text:h",
        );
        let first = true;
        for (const child of paragraphs) {
          if (first) {
            const style = styles.resolve(paragraphStyleName(child));
            const text = sanitizeText(odfInlineText(child));
            if (!text.trim()) continue;
            const bullet = "• ";
            const size = clampNumber(style.fontSize ?? 10.5, 6, 72);
            const rawHeight = size * 1.3 + size * 0.2;
            ensureWriterSpace(ctx, rawHeight + 12);
            // Use the paragraph function with explicit bullet instead of mutating content.
            addWriterParagraphWithBullet(
              ctx,
              child,
              bullet,
              indent + (listDepth - 1) * 14,
              layout.background,
            );
            first = false;
          } else {
            addWriterParagraph(ctx, child, {
              indent: indent + 12 + (listDepth - 1) * 14,
              background: layout.background,
            });
          }
        }
        for (const child of childElements(node)) {
          if (child.name === "text:list")
            processBlocks(child, indent + 14, listDepth + 1);
          else if (child.name === "text:p" && paragraphs.includes(child))
            continue;
          else if (child.name === "text:p")
            addWriterParagraph(ctx, child, {
              indent,
              background: layout.background,
            });
        }
        if (ctx.paragraphCount === before && listDepth > 0) {
          const style = styles.resolve(paragraphStyleName(node));
          void style;
        }
      } else if (node.name === "table:table") {
        addWriterTable(ctx, node);
      } else if (node.name === "text:section") {
        processBlocks(node, indent, listDepth);
      } else if (node.name === "draw:frame") {
        const textBox = firstNamed(node, "draw:text-box");
        const image = firstNamed(node, "draw:image");
        if (textBox) {
          for (const paragraph of descendantsNamed(textBox, "text:p")) {
            addWriterParagraph(ctx, paragraph, {
              indent,
              background: layout.background,
            });
          }
        }
        if (image) {
          const href = image.attributes["xlink:href"];
          const asset = assetFor(input, href);
          const x = lengthToPt(node.attributes["svg:x"], layout.marginLeft);
          const y = lengthToPt(node.attributes["svg:y"], ctx.cursorY);
          const w = lengthToPt(node.attributes["svg:width"], 120);
          const h = lengthToPt(node.attributes["svg:height"], 90);
          const anchor = node.attributes["text:anchor-type"];
          const abs =
            anchor === "page" || anchor === "char" || anchor === "paragraph";
          if (asset) {
            const ax = abs ? x : layout.marginLeft;
            const ay = abs ? y : ctx.cursorY;
            builder.addImage("Embedded image", asset, ax, ay, w, h);
            if (!abs) ctx.cursorY += h + 6;
          } else {
            builder.omittedImages += 1;
            builder.limitations.add(
              "An embedded Writer image was omitted because its format could not be converted.",
            );
          }
        }
      } else if (node.name === "text:soft-page-break") {
        if (ctx.pageHasContent) newWriterPage(ctx);
      }
    }
  };
  processBlocks(body);
  if (ctx.usedSpanFormatting)
    builder.limitations.add(
      "Inline character styling (bold/italic colours inside a paragraph) was normalized to paragraph-level styling.",
    );
  if (
    builder.pages.length >= 20 &&
    ctx.cursorY > builder.height - layout.marginBottom - 4
  )
    builder.limitations.add("Content beyond the first 20 pages was omitted.");
}

function addWriterParagraphWithBullet(
  ctx: WriterContext,
  node: XmlNode,
  bullet: string,
  indent: number,
  background: string,
) {
  const style = ctx.styles.resolve(paragraphStyleName(node));
  const raw = odfInlineText(node).replace(/\r/g, "");
  const text = sanitizeText(raw);
  if (!text.trim()) return;
  const heading = false;
  let size = clampNumber(style.fontSize ?? 10.5, 6, 72);
  if (heading) size = Math.max(size, 16);
  const bold = style.bold ?? false;
  const font = mapFont(style.fontFamily, "Arial");
  const color = style.color ?? "#181818";
  const marginLeft = Math.max(0, style.marginLeft ?? 0) + indent;
  const marginTop = Math.max(0, style.marginTop ?? 0);
  const marginBottom = Math.max(0, style.marginBottom ?? 4);
  const fullWidth =
    ctx.builder.width - ctx.layout.marginLeft - ctx.layout.marginRight;
  const availableWidth = Math.max(
    90,
    fullWidth - marginLeft - (style.marginRight ?? 0),
  );
  const prefix = bullet;
  const lines = wrapText(
    text,
    availableWidth - estimateTextWidth(prefix, size, font, bold),
    size,
    font,
    bold,
    40,
  );
  const blockHeight = lines.length * size * 1.3 + size * 0.2;
  ensureWriterSpace(ctx, blockHeight + marginTop + marginBottom, background);
  if (ctx.stopped) return;
  const y = ctx.cursorY + marginTop;
  ctx.builder.addText(
    "List bullet",
    prefix.trimEnd(),
    ctx.layout.marginLeft + marginLeft,
    y,
    Math.max(12, estimateTextWidth(prefix, size, font, bold)),
    size,
    { color, font, bold, wrap: false },
  );
  const textX =
    ctx.layout.marginLeft +
    marginLeft +
    estimateTextWidth(prefix, size, font, bold);
  ctx.builder.addText(
    "List item",
    lines.join("\n"),
    textX,
    y,
    Math.max(60, availableWidth - (textX - ctx.layout.marginLeft - marginLeft)),
    size,
    { color, font, bold, wrap: false },
  );
  ctx.cursorY = y + blockHeight + marginBottom;
  ctx.pageHasContent = true;
  ctx.paragraphCount += 1;
}

function writeCalc(
  input: AdapterInput,
  pkg: OdfPackage,
  builder: ProjectBuilder,
  layout: PageLayout,
  styles: StyleSheet,
) {
  const spreadsheet = firstDescendant(pkg.content, "office:spreadsheet");
  if (!spreadsheet)
    throw new Error("ODF spreadsheet has no office:spreadsheet body.");
  const tables = childrenNamed(spreadsheet, "table:table");
  if (!tables.length) throw new Error("ODF spreadsheet has no sheets.");
  let formulas = 0;
  let cellsTruncated = false;
  let rowsTruncated = false;
  let textWasTruncated = false;
  const metrics = makeTextMetrics();
  for (const table of tables.slice(0, 20)) {
    const sheetName = table.attributes["table:name"] ?? "Sheet";
    if (!builder.startPage("#ffffff")) break;
    // Column geometry (only widths for the columns that carry content).
    const colWidths: number[] = [];
    for (const col of descendantsNamed(table, "table:table-column")) {
      const repeat = Math.max(
        1,
        Math.min(
          40,
          Number(col.attributes["table:number-columns-repeated"] ?? 1) || 1,
        ),
      );
      const width =
        styles.resolve(col.attributes["table:style-name"]).columnWidth ?? 70;
      for (let i = 0; i < repeat && colWidths.length < 64; i++)
        colWidths.push(width);
    }
    type Cell = { text: string; style: StyleProps; col: number };
    type Row = { cells: Cell[] };
    const rows: Row[] = [];
    const rowNodes = descendantsNamed(table, "table:table-row");
    let maxCol = 0;
    for (const row of rowNodes) {
      const rawCells = childElements(row).filter(
        (child) =>
          child.name === "table:table-cell" ||
          child.name === "table:covered-table-cell",
      );
      const cells: Cell[] = [];
      let col = 0;
      for (const cell of rawCells) {
        const repeat = Math.max(
          1,
          Math.min(
            80,
            Number(cell.attributes["table:number-columns-repeated"] ?? 1) || 1,
          ),
        );
        const formula = cell.attributes["table:formula"];
        if (formula) formulas += 1;
        const type = cell.attributes["office:value-type"];
        let value = "";
        if (type === "float" || type === "percentage" || type === "currency") {
          const raw = cell.attributes["office:value"];
          const num = Number(raw);
          if (Number.isFinite(num)) value = raw ?? String(num);
          else value = plainText(cell).trim();
        } else if (type === "date") {
          value = cell.attributes["office:date-value"] ?? "";
        } else if (type === "time") {
          value = cell.attributes["office:time-value"] ?? "";
        } else if (type === "boolean") {
          value =
            cell.attributes["office:boolean-value"] === "true"
              ? "TRUE"
              : "FALSE";
        } else {
          const paragraphs = descendantsNamed(cell, "text:p");
          value = paragraphs.length
            ? paragraphs.map((p) => odfInlineText(p)).join(" ")
            : plainText(cell);
          if (!value && formula)
            value = "=" + formula.replace(/^of:=?/, "").slice(0, 80);
        }
        value = sanitizeText(value.replace(/\s+/g, " ").trim(), 240);
        if (!value && formula) {
          value = "=" + formula.replace(/^of:=?/, "").slice(0, 80);
          builder.limitations.add(
            "Spreadsheet formulas are shown as text and are not recalculated.",
          );
        }
        const style = styles.resolve(cell.attributes["table:style-name"]);
        for (let r = 0; r < repeat; r++) {
          if (value) {
            cells.push({ text: value, style, col });
            maxCol = Math.max(maxCol, col + 1);
          }
          col += 1;
          if (col >= 64) break;
        }
      }
      if (cells.length) rows.push({ cells });
      else if (rows.length > 0 && rows.length < 60) rows.push({ cells: [] });
      if (rows.length >= 60) {
        rowsTruncated = true;
        break;
      }
    }
    if (!rows.some((row) => row.cells.length)) continue;
    // Keep only columns with data, preserving their order.
    const activeCols: number[] = [];
    for (let c = 0; c < Math.min(64, maxCol); c++) {
      if (rows.some((row) => row.cells.some((cell) => cell.col === c)))
        activeCols.push(c);
    }
    const maxLayersForColumns = 14;
    const chosenCols = activeCols.slice(0, maxLayersForColumns);
    if (activeCols.length > chosenCols.length) cellsTruncated = true;
    const availableWidth =
      builder.width - layout.marginLeft - layout.marginRight;
    const baseSize = clampNumber(
      Math.min(
        10.5,
        ...rows.flatMap((row) =>
          row.cells.map((cell) => cell.style.fontSize ?? 9.5),
        ),
      ),
      6.5,
      10.5,
    );
    const lineHeight = baseSize * 1.3;
    const usableHeight =
      builder.height - layout.marginTop - layout.marginBottom;
    const maxRows = Math.max(
      4,
      Math.min(40, Math.floor(usableHeight / (lineHeight + 2.2))),
    );
    const rowSlice = rows.slice(0, maxRows);
    if (rows.length > rowSlice.length) rowsTruncated = true;
    // Compute a readable natural width for each chosen column.
    const rawWidths = chosenCols.map((col) => {
      let longest = "";
      for (const row of rowSlice) {
        const cell = row.cells.find((item) => item.col === col);
        if (cell && cell.text.length > longest.length) longest = cell.text;
      }
      const contentWidth =
        estimateTextWidth(longest, baseSize, "Arial", true) + 8;
      const declared = colWidths[col] ?? 70;
      return clampNumber(
        Math.max(declared, contentWidth, 34),
        30,
        availableWidth * 0.42,
      );
    });
    const totalWidth = rawWidths.reduce((sum, width) => sum + width, 0);
    const factor =
      totalWidth > availableWidth
        ? availableWidth / totalWidth
        : Math.min(1.35, availableWidth / totalWidth);
    const widths = rawWidths.map((width) => Math.max(24, width * factor));
    const starts = widths.map(
      (_, i) =>
        layout.marginLeft + widths.slice(0, i).reduce((s, w) => s + w, 0),
    );
    // Highlight the header row when a solid fill is declared on its cells.
    let headerIndex = 0;
    let bestHeaderCount = -1;
    rowSlice.forEach((row, index) => {
      if (row.cells.length > bestHeaderCount) {
        bestHeaderCount = row.cells.length;
        headerIndex = index;
      }
    });
    const headerRow = rowSlice[headerIndex];
    if (headerRow && headerRow.cells.length >= 2) {
      let fills = 0;
      for (const cell of headerRow.cells) {
        const target = chosenCols.indexOf(cell.col);
        if (target < 0) continue;
        const bg = cell.style.background;
        if (bg && bg !== "#ffffff" && bg !== "#000000" && fills < 14) {
          builder.addRect(
            "Header cell fill",
            starts[target]!,
            round(layout.marginTop + headerIndex * (lineHeight + 2.2) - 1),
            round(widths[target]! - 1),
            round(lineHeight + 2),
            bg,
          );
          fills += 1;
        }
      }
    }
    // Column-oriented text layers preserve row alignment and stay under the layer cap.
    for (let i = 0; i < chosenCols.length; i++) {
      const col = chosenCols[i]!;
      const columnLines: string[] = [];
      let boldCount = 0;
      let color = "#181818";
      for (const row of rowSlice) {
        const cell = row.cells.find((item) => item.col === col);
        if (cell) {
          if (cell.style.bold) boldCount += 1;
          if (cell.style.color) color = cell.style.color;
          const fitted = metrics.fitString(
            cell.text,
            widths[i]! - 4,
            baseSize,
            mapFont(cell.style.fontFamily, "Arial"),
            cell.style.bold,
          );
          if (fitted !== cell.text) textWasTruncated = true;
          columnLines.push(fitted);
        } else columnLines.push("");
      }
      if (!columnLines.some((line) => line.trim())) continue;
      builder.addText(
        `Column ${col + 1}`,
        columnLines.join("\n").replace(/\n+$/g, ""),
        starts[i]! + 1,
        layout.marginTop,
        Math.max(12, widths[i]! - 2),
        baseSize,
        {
          color,
          font: "Arial",
          bold: boldCount >= Math.max(1, Math.floor(rowSlice.length / 3)),
          wrap: false,
        },
      );
    }
    builder.addText(
      "Sheet name",
      sheetName,
      layout.marginLeft,
      Math.max(4, layout.marginTop - 14),
      availableWidth,
      9,
      { color: "#6b6b6b", font: "Arial", wrap: false },
    );
  }
  if (tables.length > 20)
    builder.limitations.add("Only the first 20 sheets were converted.");
  if (rowsTruncated)
    builder.limitations.add(
      "Spreadsheet rows beyond the printable page area were omitted.",
    );
  if (cellsTruncated)
    builder.limitations.add(
      "Spreadsheet columns beyond the first fourteen significant columns were omitted.",
    );
  if (textWasTruncated)
    builder.limitations.add(
      "Long cell values were clipped with an ellipsis to preserve the grid layout.",
    );
  void formulas;
}

function parseOdfTransform(raw: string | undefined): {
  x: number;
  y: number;
  angle: number;
} {
  if (!raw) return { x: 0, y: 0, angle: 0 };
  let x = 0;
  let y = 0;
  let angle = 0;
  for (const match of raw.matchAll(
    /(translate|rotate|scale|matrix|skewX|skewY)\s*\(([^)]*)\)/g,
  )) {
    const args = match[2]!.trim().split(/\s+/).filter(Boolean);
    const nums = args.map((v) => {
      const n = parseFloat(v);
      return Number.isFinite(n) ? n : 0;
    });
    switch (match[1]) {
      case "translate":
        x += nums[0] ?? 0;
        y += nums[1] ?? 0;
        break;
      case "rotate":
        angle += ((nums[0] ?? 0) * 180) / Math.PI;
        break;
      case "matrix":
        x += nums[4] ?? 0;
        y += nums[5] ?? 0;
        angle += (Math.atan2(nums[1] ?? 0, nums[0] ?? 1) * 180) / Math.PI;
        break;
      case "scale":
        // Scaling around the origin is approximated by transforming dimensions;
        // media boxes in ODF usually also carry svg:x/y/svg:width/svg:height.
        break;
      default:
        break;
    }
  }
  return { x, y, angle };
}

function geometry(
  node: XmlNode,
  styles: StyleSheet,
): { x: number; y: number; w: number; h: number; angle: number } {
  const transform = parseOdfTransform(node.attributes["draw:transform"]);
  const x = node.attributes["svg:x"]
    ? lengthToPt(node.attributes["svg:x"])
    : transform.x;
  const y = node.attributes["svg:y"]
    ? lengthToPt(node.attributes["svg:y"])
    : transform.y;
  let w = node.attributes["svg:width"]
    ? lengthToPt(node.attributes["svg:width"])
    : 0;
  let h = node.attributes["svg:height"]
    ? lengthToPt(node.attributes["svg:height"])
    : 0;
  const styleName =
    node.attributes["draw:style-name"] ??
    node.attributes["presentation:style-name"];
  if (!w || !h) {
    const style = styles.resolve(styleName);
    // Style-level min sizes are sometimes the only dimensions present.
    const styleNode = style;
    void styleNode;
  }
  if (!w) w = 80;
  if (!h) h = 40;
  return { x, y, w, h, angle: transform.angle };
}

function addOdfShapeFill(
  builder: ProjectBuilder,
  styles: StyleSheet,
  styleName: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
): StyleProps {
  const style = styles.resolve(styleName);
  if (style.display === "none" || style.visibility === "hidden") return style;
  const fill = style.fill ?? style.background;
  if (fill && fill !== "none" && fill !== "bitmap" && fill !== "gradient") {
    builder.addRect("Shape fill", x, y, w, h, fill, angle);
  }
  if (
    style.stroke &&
    style.stroke !== "none" &&
    style.strokeWidth &&
    style.strokeWidth > 0 &&
    style.strokeWidth < 12
  ) {
    const color = parseColor(style.stroke, "#181818") ?? "#181818";
    const sw = Math.min(4, style.strokeWidth);
    // Approximate a stroked rectangle with four thin rectangles under the 80-layer budget.
    builder.addRect("Shape border top", x, y, w, sw, color);
    builder.addRect("Shape border bottom", x, y + h - sw, w, sw, color);
    builder.addRect("Shape border left", x, y, sw, h, color);
    builder.addRect("Shape border right", x + w - sw, y, sw, h, color);
  }
  return style;
}

function addOdfTextBox(
  input: AdapterInput,
  builder: ProjectBuilder,
  styles: StyleSheet,
  frame: XmlNode,
  style: StyleProps,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  void input;
  const textBox = firstNamed(frame, "draw:text-box");
  if (!textBox) return;
  const paragraphs = descendantsNamed(textBox, "text:p");
  if (!paragraphs.length) return;
  const padLeft = style.paddingLeft ?? 4;
  const padRight = style.paddingRight ?? 4;
  const padTop = style.paddingTop ?? 4;
  const padBottom = style.paddingBottom ?? 4;
  const innerW = Math.max(20, w - padLeft - padRight);
  const innerH = Math.max(8, h - padTop - padBottom);
  const fragments: {
    raw: string;
    size: number;
    font: "Arial" | "Georgia" | "Courier New";
    color: string;
    bold: boolean;
    align: "left" | "center" | "right";
  }[] = [];
  for (const p of paragraphs) {
    const raw = sanitizeText(odfInlineText(p));
    const pStyle = styles.resolve(paragraphStyleName(p));
    fragments.push({
      raw,
      size: clampNumber(pStyle.fontSize ?? style.fontSize ?? 13, 6, 160),
      font: mapFont(pStyle.fontFamily ?? style.fontFamily, "Arial"),
      color: pStyle.color ?? style.color ?? "#181818",
      bold: pStyle.bold ?? style.bold ?? false,
      align: pStyle.align ?? style.align ?? "left",
    });
  }
  type Prepared = {
    text: string;
    size: number;
    font: "Arial" | "Georgia" | "Courier New";
    color: string;
    bold: boolean;
    align: "left" | "center" | "right";
    lines: string[];
    lineHeight: number;
  };
  const prepare = (scale = 1): Prepared[] =>
    fragments.map((fragment) => {
      const size = clampNumber(round(fragment.size * scale, 1), 6, 160);
      const raw = fragment.raw.trim();
      const lines = raw
        ? wrapText(raw, innerW, size, fragment.font, fragment.bold, 40)
        : [""];
      return {
        text: lines.join("\n"),
        size,
        font: fragment.font,
        color: fragment.color,
        bold: fragment.bold,
        align: fragment.align,
        lines,
        lineHeight: size * 1.3,
      };
    });
  const heightOf = (items: Prepared[]) =>
    items.reduce((sum, item) => sum + item.lines.length * item.lineHeight, 0);
  let prepared = prepare(1);
  let totalHeight = heightOf(prepared);
  // Fit oversized slide/frame text: shrink uniformly (minimum editor font 6),
  // prefer fitting inside the declared frame; if the frame itself is shorter
  // than the page allows, keep the frame height available and shift upward later.
  const pageAvailable = Math.max(8, builder.height - 2 - (y + padTop));
  const targetHeight = Math.min(innerH, pageAvailable);
  if (totalHeight > targetHeight && totalHeight > 0) {
    let scale = targetHeight / totalHeight;
    for (
      let attempt = 0;
      attempt < 4 && totalHeight > targetHeight;
      attempt++
    ) {
      prepared = prepare(scale);
      totalHeight = heightOf(prepared);
      if (scale <= 0.05) break;
      scale *= 0.88;
    }
    builder.limitations.add(
      "Text in an oversized drawing frame was scaled down to stay within page bounds.",
    );
  }
  // Drop lines that still do not fit the page after minimum font scaling.
  const maxPageHeight = Math.max(
    8,
    builder.height - 2 - Math.max(2, y + padTop),
  );
  while (
    heightOf(prepared) > maxPageHeight &&
    prepared.some((item) => item.lines.length > 1)
  ) {
    const longest = prepared.reduce((best, item) =>
      item.lines.length > best.lines.length ? item : best,
    );
    const idx = prepared.indexOf(longest);
    const lines = longest.lines.slice(0, -1);
    prepared[idx] = { ...longest, lines, text: lines.join("\n") };
    builder.limitations.add(
      "Overflowing text in a drawing frame was truncated at the 20-page editor bounds.",
    );
  }
  totalHeight = heightOf(prepared);
  const vertical = style.verticalAlign;
  let cursorY =
    vertical === "middle" || vertical === "center"
      ? y + padTop + Math.max(0, (innerH - totalHeight) / 2)
      : vertical === "bottom"
        ? y + padTop + Math.max(0, innerH - totalHeight)
        : y + padTop;
  if (cursorY + totalHeight > builder.height - 2)
    cursorY = Math.max(2, builder.height - 2 - totalHeight);
  for (const item of prepared) {
    if (!item.text.trim()) {
      cursorY += item.lineHeight;
      continue;
    }
    const maxLineWidth = Math.max(
      ...item.lines.map((line) =>
        estimateTextWidth(line, item.size, item.font, item.bold),
      ),
      0,
    );
    let textX = x + padLeft;
    if (item.align === "center")
      textX += Math.max(0, (innerW - maxLineWidth) / 2);
    else if (item.align === "right")
      textX += Math.max(0, innerW - maxLineWidth);
    const label =
      item.text
        .split("\n")
        .find((line) => line.trim())
        ?.slice(0, 40) ?? "Text";
    builder.addText(
      label,
      item.text,
      textX,
      cursorY,
      Math.max(20, innerW),
      item.size,
      {
        color: item.color,
        font: item.font,
        bold: item.bold,
        wrap: false,
      },
    );
    cursorY += item.lines.length * item.lineHeight;
  }
}

function writeDrawing(
  input: AdapterInput,
  pkg: OdfPackage,
  builder: ProjectBuilder,
  layout: PageLayout,
  styles: StyleSheet,
  kind: "presentation" | "drawing",
) {
  const body =
    firstDescendant(
      pkg.content,
      kind === "presentation" ? "office:presentation" : "office:drawing",
    ) ?? pkg.content;
  const pages = childElements(body).filter(
    (child) => child.name === "draw:page",
  );
  if (!pages.length) throw new Error("ODF drawing has no pages.");
  const masterPages = new Map<string, XmlNode>();
  for (const master of descendantsNamed(pkg.styles, "style:master-page")) {
    const name = master.attributes["style:name"];
    if (name) masterPages.set(name, master);
  }
  const notesSkipped = { count: 0 };
  for (const page of pages.slice(0, 20)) {
    const pageStyleName = page.attributes["draw:style-name"];
    const pageStyle = styles.resolve(pageStyleName);
    // Background bitmap from the drawing-page style or its master page.
    let backgroundAsset:
      { pngDataUrl: string; width: number; height: number } | undefined;
    let bgColor = layout.background ?? "#ffffff";
    const fillColor = parseColor(
      pageStyle.background ?? pageStyle.fill ?? "",
      undefined,
    );
    if (fillColor) bgColor = fillColor;
    const fillImageName = pageStyle.fillImage;
    if (fillImageName) {
      const href = styles.imageForFill(fillImageName);
      backgroundAsset = assetFor(input, href);
      if (!backgroundAsset) {
        builder.limitations.add(
          "A slide background image could not be converted and was replaced with a solid colour.",
        );
      }
    }
    if (!builder.startPage(bgColor)) break;
    if (backgroundAsset) {
      builder.addImage(
        "Page background",
        backgroundAsset,
        0,
        0,
        builder.width,
        builder.height,
      );
    }
    const master = masterPages.get(
      page.attributes["draw:master-page-name"] ?? "",
    );
    if (master && master.attributes["draw:style-name"]) {
      const masterStyle = styles.resolve(master.attributes["draw:style-name"]);
      if (!backgroundAsset && masterStyle.fillImage) {
        const href = styles.imageForFill(masterStyle.fillImage);
        const asset = assetFor(input, href);
        if (asset)
          builder.addImage(
            "Master background",
            asset,
            0,
            0,
            builder.width,
            builder.height,
          );
      }
    }
    const renderNode = (node: XmlNode) => {
      if (
        node.name === "presentation:notes" ||
        node.name === "office:forms" ||
        node.name === "presentation:settings" ||
        node.name.startsWith("anim:") ||
        node.name.startsWith("presentation:") ||
        node.name === "draw:page-thumbnail" ||
        node.name === "presentation:date-time" ||
        node.name === "presentation:footer" ||
        node.name === "presentation:page-number" ||
        node.name === "presentation:header"
      ) {
        if (node.name === "presentation:notes") notesSkipped.count += 1;
        return;
      }
      if (node.name === "draw:g") {
        for (const child of childElements(node)) renderNode(child);
        // Group transforms are not applied; document this limitation when present.
        if (node.attributes["draw:transform"])
          builder.limitations.add(
            "A grouped drawing object was flattened; its group transform was not applied.",
          );
        return;
      }
      if (node.name === "draw:frame") {
        const styleName =
          node.attributes["presentation:style-name"] ??
          node.attributes["draw:style-name"];
        const style = styles.resolve(styleName);
        if (style.display === "none" || style.visibility === "hidden") return;
        const geo = geometry(node, styles);
        const x = clamp(geo.x, 0, builder.width - 1);
        const y = clamp(geo.y, 0, builder.height - 1);
        const w = clamp(geo.w, 1, builder.width - x);
        const h = clamp(geo.h, 1, builder.height - y);
        const assetImage = firstNamed(node, "draw:image");
        if (assetImage) {
          const href = assetImage.attributes["xlink:href"];
          const asset = assetFor(input, href);
          if (asset) builder.addImage("Embedded image", asset, x, y, w, h);
          else if (href?.startsWith("data:")) {
            builder.omittedImages += 1;
            builder.limitations.add(
              "An embedded data-URI image was omitted by the ODF adapter.",
            );
          } else {
            builder.omittedImages += 1;
            builder.limitations.add(
              "An embedded drawing image could not be converted to PNG and was omitted.",
            );
          }
          return;
        }
        const hasFill =
          style.fill && style.fill !== "none" && style.fill !== "bitmap";
        if (hasFill) {
          if (style.fill && style.fill !== "solid")
            builder.addRect(
              "Frame background",
              x,
              y,
              w,
              h,
              style.fill,
              geo.angle,
            );
        }
        addOdfTextBox(input, builder, styles, node, style, x, y, w, h);
        // Stroke for frame when requested.
        if (style.stroke && style.stroke !== "none") {
          const color = parseColor(style.stroke, undefined);
          const sw = Math.min(3, Math.max(0.5, style.strokeWidth ?? 0.75));
          if (color) {
            builder.addRect("Frame border top", x, y, w, sw, color);
            builder.addRect("Frame border bottom", x, y + h - sw, w, sw, color);
            builder.addRect("Frame border left", x, y, sw, h, color);
            builder.addRect("Frame border right", x + w - sw, y, sw, h, color);
          }
        }
        return;
      }
      const shapeNames = new Set([
        "draw:rect",
        "draw:ellipse",
        "draw:circle",
        "draw:custom-shape",
        "draw:polygon",
        "draw:polyline",
        "draw:line",
        "draw:path",
        "draw:measure",
        "draw:connector",
      ]);
      if (shapeNames.has(node.name)) {
        const styleName = node.attributes["draw:style-name"];
        const style = styles.resolve(styleName);
        if (style.display === "none" || style.visibility === "hidden") return;
        const geo = geometry(node, styles);
        const x = clamp(geo.x, 0, builder.width - 1);
        const y = clamp(geo.y, 0, builder.height - 1);
        const w = clamp(geo.w, 1, builder.width - x);
        const h = clamp(geo.h, 1, builder.height - y);
        if (node.name === "draw:line" || node.name === "draw:polyline") {
          const color =
            parseColor(style.stroke ?? style.fill ?? "#181818", "#181818") ??
            "#181818";
          const isVertical = h > w;
          if (isVertical)
            builder.addRect(
              "Line",
              x,
              y,
              Math.max(1, Math.min(2, w)),
              h,
              color,
            );
          else
            builder.addRect(
              "Line",
              x,
              y,
              w,
              Math.max(1, Math.min(2, h)),
              color,
            );
          return;
        }
        if (node.name === "draw:ellipse" || node.name === "draw:circle") {
          const fill = style.fill ?? style.background;
          if (fill && fill !== "none" && fill !== "bitmap")
            builder.addEllipse("Ellipse", x, y, w, h, fill);
          else if (fill === "bitmap") {
            addOdfShapeFill(builder, styles, styleName, x, y, w, h, geo.angle);
          }
          return;
        }
        addOdfShapeFill(builder, styles, styleName, x, y, w, h, geo.angle);
        const textBox = firstNamed(node, "draw:text-box");
        if (textBox) {
          const wrapper: XmlNode = {
            name: "draw:frame",
            attributes: node.attributes,
            children: [textBox],
          };
          addOdfTextBox(input, builder, styles, wrapper, style, x, y, w, h);
        }
        return;
      }
      if (node.name === "draw:custom-shape") return;
      for (const child of childElements(node)) renderNode(child);
    };
    for (const child of childElements(page)) renderNode(child);
    if (!builder.current()?.layers.length) {
      builder.addText(
        "Page label",
        page.attributes["draw:name"] ?? "Slide",
        layout.marginLeft,
        layout.marginTop,
        200,
        16,
        { color: "#181818", font: "Arial" },
      );
      builder.limitations.add(
        "An empty layout-only master slide was converted with a single placeholder label.",
      );
    }
  }
  if (pages.length > 20)
    builder.limitations.add("Only the first 20 drawing pages were converted.");
  if (notesSkipped.count > 0)
    builder.warnings.add("Speaker notes were not converted.");
}

export const odfAdapter: ImportAdapter = {
  id: "odf",
  formats: ["odt", "ott", "ods", "ots", "odp", "otp", "odg", "otg"],
  convert(input) {
    const pkg = openOdf(input);
    const meta = metaInfo(pkg.meta);
    const styleRoots = [pkg.styles, pkg.content];
    const styles = new StyleSheet(styleRoots);
    styles.resolve(""); // warm default cache
    const kind: "text" | "spreadsheet" | "presentation" | "drawing" =
      pkg.mimetype.includes("spreadsheet")
        ? "spreadsheet"
        : pkg.mimetype.includes("presentation")
          ? "presentation"
          : pkg.mimetype.includes("graphics")
            ? "drawing"
            : input.format === "ods" || input.format === "ots"
              ? "spreadsheet"
              : input.format === "odp" || input.format === "otp"
                ? "presentation"
                : input.format === "odg" || input.format === "otg"
                  ? "drawing"
                  : "text";
    const layout = pageLayoutFor(pkg.styles, pkg.content, kind);
    const builder = new ProjectBuilder(layout.width, layout.height);
    if (kind === "text") writeWriter(input, pkg, builder, layout, styles, meta);
    else if (kind === "spreadsheet")
      writeCalc(input, pkg, builder, layout, styles);
    else
      writeDrawing(
        input,
        pkg,
        builder,
        layout,
        styles,
        kind === "presentation" ? "presentation" : "drawing",
      );
    const project = builder.finish(input.id);
    const limitations = [...builder.limitations];
    if (kind === "text") {
      limitations.push(
        "Flow layout is reconstructed from paragraph and table styles; headers, footers, automatic indices and fields are not reproduced.",
      );
      limitations.push(
        "Page size and margins are preserved; exact line breaks may differ from LibreOffice Writer.",
      );
    } else if (kind === "spreadsheet") {
      limitations.push(
        "Workbook formulas are not evaluated or recalculated; cached values and formulas are displayed as static editable text.",
      );
      limitations.push(
        "Spreadsheet grid lines, charts, pivot tables and cell merging are not reproduced.",
      );
    } else {
      limitations.push(
        "Slide or drawing animations, transitions, speaker notes and master placeholders are not reproduced.",
      );
      limitations.push(
        "Complex vector paths and gradients are approximated with editable rectangles, ellipses and PNG images.",
      );
    }
    if (builder.embeddedImages === 0 && builder.omittedImages === 0)
      limitations.push("Embedded images were not present or not required.");
    return baseImportResult(
      input,
      project,
      [...builder.editableFeatures],
      limitations,
      [...builder.warnings],
      {
        title: meta.title ?? input.title,
        author: meta.author,
        authorEvidence: meta.authorEvidence,
        licenseNotices: meta.licenseForms.map((f) => `${f.where}: ${f.text}`),
        language: meta.language ?? "en",
        pages: project.pages.length,
        embeddedImages: builder.embeddedImages,
        omittedImages: builder.omittedImages,
        originalPageSize: { width: layout.width, height: layout.height },
      },
    );
  },
};
