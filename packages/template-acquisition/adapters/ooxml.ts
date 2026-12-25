import { extractZip } from "@utilora/archive-engine";
import type { XmlNode } from "@utilora/text-engine";
import {
  ProjectBuilder,
  clamp,
  estimateTextWidth,
  fitWithin,
  lengthToPt,
  mapFont,
  parseColor,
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

type OoxmlPackage = {
  files: Map<string, Uint8Array>;
  xml: (
    path: string,
    options?: { maxNodes?: number; maxBytes?: number },
  ) => XmlNode | undefined;
  rels: (
    partPath: string,
  ) => Map<string, { target: string; external: boolean }>;
  coreMeta: {
    title?: string;
    author?: string;
    description?: string;
    subject?: string;
    keywords?: string;
    licenseForms: { where: string; text: string }[];
  };
  warnings: string[];
};

function normalizePartPath(basePart: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const parts = basePart.split("/");
  parts.pop();
  for (const segment of target.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") parts.pop();
    else parts.push(segment);
  }
  return parts.join("/");
}

function relsPathFor(part: string): string {
  const idx = part.lastIndexOf("/");
  const dir = idx >= 0 ? part.slice(0, idx + 1) : "";
  const file = idx >= 0 ? part.slice(idx + 1) : part;
  return `${dir}_rels/${file}.rels`;
}

function openOoxml(input: AdapterInput): OoxmlPackage {
  const extracted = extractZip(input.bytes, {
    maxInputBytes: 16 * 1024 * 1024,
    maxEntries: 1200,
    maxEntryBytes: 12 * 1024 * 1024,
    maxTotalBytes: 64 * 1024 * 1024,
    maxCompressionRatio: 1000,
    maxNesting: 1,
    allowNestedArchives: false,
    maxExtractedFiles: 1200,
  });
  const files = new Map(extracted.files.map((file) => [file.name, file.bytes]));
  for (const name of files.keys()) {
    const lower = name.toLowerCase();
    if (
      lower.includes("vbaproject.bin") ||
      lower.includes("vbadataproject") ||
      lower.includes("/activex/") ||
      lower.includes("activex.bin") ||
      /(^|\/)macros\//.test(lower) ||
      /\/embeddings\/oleobject/i.test(lower)
    )
      throw new Error(
        "Office macros, ActiveX controls and embedded OLE objects are not accepted.",
      );
  }
  const warnings: string[] = [];
  const relCache = new Map<
    string,
    Map<string, { target: string; external: boolean }>
  >();
  const xmlCache = new Map<string, XmlNode | undefined>();
  const xml = (
    path: string,
    options: { maxNodes?: number; maxBytes?: number } = {},
  ): XmlNode | undefined => {
    if (xmlCache.has(path)) return xmlCache.get(path);
    const bytes = files.get(path);
    if (!bytes) {
      xmlCache.set(path, undefined);
      return undefined;
    }
    const node = decodeXml(bytes, {
      maxBytes: options.maxBytes ?? 16 * 1024 * 1024,
      maxNodes: options.maxNodes ?? 500_000,
      maxDepth: 256,
    });
    xmlCache.set(path, node);
    return node;
  };
  const rels = (partPath: string) => {
    const path = relsPathFor(partPath);
    if (relCache.has(path)) return relCache.get(path)!;
    const map = new Map<string, { target: string; external: boolean }>();
    const root = xml(path);
    if (root) {
      for (const rel of descendantsNamed(root, "Relationship")) {
        const id = rel.attributes.Id;
        const target = rel.attributes.Target;
        if (!id || !target) continue;
        const external = rel.attributes.TargetMode === "External";
        if (external) {
          for (const value of Object.values(rel.attributes)) {
            if (
              /\b(?:externalLink|attachedTemplate|oleObject|frame|subDocument|hyperlink)\b/i.test(
                value,
              )
            )
              warnings.push(
                "External Office relationships were ignored and never fetched.",
              );
          }
          map.set(id, { target, external: true });
        } else {
          map.set(id, {
            target: normalizePartPath(partPath, target),
            external: false,
          });
        }
      }
    }
    relCache.set(path, map);
    return map;
  };
  const coreRoot = xml("docProps/core.xml", { maxNodes: 5000 });
  const value = (name: string) => {
    const node = coreRoot ? firstDescendant(coreRoot, name) : undefined;
    const text = plainText(node).trim();
    return text || undefined;
  };
  const licenseForms: { where: string; text: string }[] = [];
  for (const tag of [
    "dc:description",
    "dc:subject",
    "cp:keywords",
    "dc:rights",
  ]) {
    const text = value(tag);
    if (text) licenseForms.push({ where: `docProps/core.xml ${tag}`, text });
  }
  return {
    files,
    xml,
    rels,
    warnings,
    coreMeta: {
      title: value("dc:title"),
      author: value("dc:creator"),
      description: value("dc:description"),
      subject: value("dc:subject"),
      keywords: value("cp:keywords"),
      licenseForms,
    },
  };
}

function val(
  node: XmlNode | undefined,
  ...attrs: string[]
): string | undefined {
  if (!node) return undefined;
  for (const key of attrs)
    if (node.attributes[key] !== undefined) return node.attributes[key];
  return undefined;
}

type DocxTextProps = {
  fontFamily?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  align?: "left" | "center" | "right";
  marginLeft?: number;
  marginTop?: number;
  marginBottom?: number;
  background?: string;
  breakBefore?: boolean;
};

function readRunProps(
  rPr: XmlNode | undefined,
  fallback: DocxTextProps = {},
): DocxTextProps {
  if (!rPr) return fallback;
  const out: DocxTextProps = { ...fallback };
  const rFonts = firstNamed(rPr, "w:rFonts");
  const fontName = val(rFonts, "w:ascii", "w:hAnsi", "w:cs");
  if (fontName) out.fontFamily = fontName;
  const sz = firstNamed(rPr, "w:sz");
  if (sz && Number(sz.attributes["w:val"]) > 0)
    out.fontSize = Number(sz.attributes["w:val"]) / 2;
  if (firstNamed(rPr, "w:b"))
    out.bold = !/^0$|^false$/.test(val(firstNamed(rPr, "w:b"), "w:val") ?? "1");
  if (firstNamed(rPr, "w:i"))
    out.italic = !/^0$|^false$/.test(
      val(firstNamed(rPr, "w:i"), "w:val") ?? "1",
    );
  const color = val(firstNamed(rPr, "w:color"), "w:val");
  if (color && /^[0-9a-f]{6}$/i.test(color))
    out.color = "#" + color.toLowerCase();
  return out;
}

function readParagraphProps(
  pPr: XmlNode | undefined,
  fallback: DocxTextProps = {},
): DocxTextProps {
  if (!pPr) return fallback;
  const out: DocxTextProps = { ...fallback };
  const jc = val(firstNamed(pPr, "w:jc"), "w:val");
  if (jc === "center") out.align = "center";
  else if (jc === "right" || jc === "end") out.align = "right";
  else if (
    jc === "left" ||
    jc === "start" ||
    jc === "both" ||
    jc === "distribute"
  )
    out.align = "left";
  const spacing = firstNamed(pPr, "w:spacing");
  if (spacing) {
    const before = lengthToPt(val(spacing, "w:before"), NaN);
    if (Number.isFinite(before)) out.marginTop = before;
    const after = lengthToPt(val(spacing, "w:after"), NaN);
    if (Number.isFinite(after)) out.marginBottom = after;
  }
  const ind = firstNamed(pPr, "w:ind");
  if (ind) {
    const left = lengthToPt(val(ind, "w:left", "w:start"), NaN);
    if (Number.isFinite(left)) out.marginLeft = left;
  }
  const shd = firstNamed(pPr, "w:shd");
  const fill = val(shd, "w:fill", "w:val");
  if (fill && /^[0-9a-f]{6}$/i.test(fill))
    out.background = "#" + fill.toLowerCase();
  if (firstNamed(pPr, "w:pageBreakBefore")) out.breakBefore = true;
  return out;
}

function docxStyles(
  pkg: OoxmlPackage,
): Map<string, { name: string; basedOn?: string; props: DocxTextProps }> {
  const map = new Map<
    string,
    { name: string; basedOn?: string; props: DocxTextProps }
  >();
  const root = pkg.xml("word/styles.xml", { maxNodes: 100_000 });
  if (!root) return map;
  for (const style of descendantsNamed(root, "w:style")) {
    const id = style.attributes["w:styleId"];
    if (!id) continue;
    const name = val(firstNamed(style, "w:name"), "w:val") ?? id;
    const basedOn = val(firstNamed(style, "w:basedOn"), "w:val");
    let props: DocxTextProps = {};
    const pPr = firstNamed(style, "w:pPr");
    props = readParagraphProps(pPr, props);
    const rPr = firstNamed(style, "w:rPr");
    props = readRunProps(rPr, props);
    map.set(id, { name, basedOn, props });
  }
  return map;
}

function resolveDocxStyle(
  map: Map<string, { name: string; basedOn?: string; props: DocxTextProps }>,
  id: string | undefined,
): { props: DocxTextProps; name: string } {
  if (!id || !map.has(id)) return { props: {}, name: id ?? "" };
  const chain: { props: DocxTextProps; name: string }[] = [];
  const seen = new Set<string>();
  let current: string | undefined = id;
  while (current && map.has(current) && !seen.has(current)) {
    seen.add(current);
    const style: { name: string; basedOn?: string; props: DocxTextProps } =
      map.get(current)!;
    chain.unshift({ props: style.props, name: style.name });
    current = style.basedOn;
  }
  let props: DocxTextProps = {};
  for (const item of chain) props = { ...props, ...item.props };
  return { props, name: chain[chain.length - 1]?.name ?? "" };
}

function docxImageSize(node: XmlNode): {
  width?: number;
  height?: number;
  relId?: string;
} {
  const blip = firstDescendant(node, "a:blip");
  const relId = val(blip, "r:embed");
  const extent = firstDescendant(node, "wp:extent");
  return {
    relId,
    width: extent ? Number(extent.attributes.cx) / 12700 : undefined,
    height: extent ? Number(extent.attributes.cy) / 12700 : undefined,
  };
}

function docxImagePosition(
  node: XmlNode,
  fallbackX: number,
  fallbackY: number,
): { x: number; y: number; absolute: boolean } {
  const anchor = firstDescendant(node, "wp:anchor");
  if (!anchor) return { x: fallbackX, y: fallbackY, absolute: false };
  const posH = firstDescendant(
    firstNamed(anchor, "wp:positionH") ?? anchor,
    "wp:posOffset",
  );
  const posV = firstDescendant(
    firstNamed(anchor, "wp:positionV") ?? anchor,
    "wp:posOffset",
  );
  const emu = (n: XmlNode | undefined) =>
    n ? Number(plainText(n)) / 12700 : 0;
  return {
    x: fallbackX + (Number.isFinite(emu(posH)) ? emu(posH) : 0),
    y: fallbackY + (Number.isFinite(emu(posV)) ? emu(posV) : 0),
    absolute: true,
  };
}

function convertDocx(input: AdapterInput, pkg: OoxmlPackage) {
  const document = pkg.xml("word/document.xml", {
    maxNodes: 700_000,
    maxBytes: 24 * 1024 * 1024,
  });
  if (!document) throw new Error("DOCX package has no word/document.xml.");
  const body = firstDescendant(document, "w:body");
  if (!body) throw new Error("DOCX document has no body.");
  const sect = descendantsNamed(document, "w:sectPr").pop();
  const pgSz = sect ? firstNamed(sect, "w:pgSz") : undefined;
  const pgMar = sect ? firstNamed(sect, "w:pgMar") : undefined;
  const pageWidth = lengthToPt(val(pgSz, "w:w"), 12240) / 20;
  const pageHeight = lengthToPt(val(pgSz, "w:h"), 15840) / 20;
  const pageMarginTop = lengthToPt(val(pgMar, "w:top"), 1440) / 20;
  const pageMarginBottom = lengthToPt(val(pgMar, "w:bottom"), 1440) / 20;
  const pageMarginLeft = lengthToPt(val(pgMar, "w:left"), 1440) / 20;
  const pageMarginRight = lengthToPt(val(pgMar, "w:right"), 1440) / 20;
  const builder = new ProjectBuilder(pageWidth, pageHeight);
  const styles = docxStyles(pkg);
  const rels = pkg.rels("word/document.xml");
  let cursorY = 0;
  let pageHasContent = false;
  let textTruncated = false;
  let imageCount = 0;
  let headerFooterOmitted = false;
  const ensurePage = () => builder.startPage("#ffffff");
  const startPage = () => {
    if (!ensurePage()) return false;
    cursorY = pageMarginTop;
    pageHasContent = false;
    return true;
  };
  startPage();
  const contentWidth = pageWidth - pageMarginLeft - pageMarginRight;
  const bottom = pageHeight - pageMarginBottom;
  const ensureSpace = (needed: number) => {
    if (pageHasContent && cursorY + needed > bottom) startPage();
  };
  const paragraphInfo = (paragraph: XmlNode) => {
    const pPr = firstNamed(paragraph, "w:pPr");
    const styleId = val(firstNamed(pPr, "w:pStyle"), "w:val");
    const resolved = resolveDocxStyle(styles, styleId);
    let props = readParagraphProps(pPr, resolved.props);
    // First run formatting overrides style.
    const firstRun = firstDescendant(paragraph, "w:r");
    const runProps = firstRun
      ? readRunProps(firstNamed(firstRun, "w:rPr"))
      : {};
    props = { ...props, ...runProps };
    const textParts: string[] = [];
    let pageBreakInside = false;
    const images: {
      relId?: string;
      width?: number;
      height?: number;
      x: number;
      y: number;
      absolute: boolean;
    }[] = [];
    const walk = (node: XmlNode) => {
      for (const child of childElements(node)) {
        if (child.name === "w:t") textParts.push(plainText(child));
        else if (child.name === "w:tab") textParts.push("    ");
        else if (child.name === "w:br") {
          if (child.attributes["w:type"] === "page") pageBreakInside = true;
          else textParts.push("\n");
        } else if (child.name === "w:cr") textParts.push("\n");
        else if (child.name === "w:drawing") {
          const info = docxImageSize(child);
          const pos = docxImagePosition(child, pageMarginLeft, cursorY);
          images.push({ ...info, ...pos });
        } else if (
          child.name === "w:r" ||
          child.name === "w:hyperlink" ||
          child.name === "w:ins" ||
          child.name === "w:smartTag" ||
          child.name === "w:sdt" ||
          child.name === "w:sdtContent"
        )
          walk(child);
      }
    };
    walk(paragraph);
    const raw = textParts.join("");
    const headingLike =
      /heading\s*[1-6]|title|subtitle/i.test(resolved.name) ||
      /heading\s*[1-6]|title|subtitle/i.test(styleId ?? "");
    const outLevel = Number((styleId ?? "").match(/heading\s*(\d)/i)?.[1] ?? 0);
    const fontSize = clamp(
      props.fontSize ??
        (headingLike ? (outLevel ? Math.max(13, 24 - outLevel * 3) : 24) : 11),
      6,
      160,
    );
    return {
      text: sanitizeText(raw.replace(/\u00a0/g, " ")),
      props: { ...props, fontSize, bold: props.bold ?? headingLike },
      headingLike,
      pageBreakInside,
      images,
    };
  };
  const addParagraph = (paragraph: XmlNode, indent = 0) => {
    const info = paragraphInfo(paragraph);
    if (info.props.breakBefore && pageHasContent) startPage();
    const size = info.props.fontSize ?? 11;
    const font = mapFont(
      info.props.fontFamily,
      info.headingLike ? "Georgia" : "Arial",
    );
    const color = parseColor(info.props.color, "#181818") ?? "#181818";
    const bold = info.props.bold ?? false;
    const indentLeft = Math.max(0, info.props.marginLeft ?? 0) + indent;
    const offsetX = pageMarginLeft + indentLeft;
    const marginTop = Math.max(
      0,
      info.props.marginTop ?? (info.headingLike ? 8 : 0),
    );
    const marginBottom = Math.max(0, info.props.marginBottom ?? 4);
    if (info.text.trim()) {
      const wrapWidth = Math.max(60, contentWidth - indentLeft);
      const lines = wrapText(info.text, wrapWidth, size, font, bold, 40);
      if (lines.join("\n") !== info.text) textTruncated = true;
      const height = lines.length * size * 1.3 + size * 0.2;
      ensureSpace(height + marginTop + marginBottom);
      const y = cursorY + marginTop;
      if (info.props.background && info.props.background !== "#ffffff") {
        builder.addRect(
          "Paragraph shading",
          Math.max(0, offsetX - 2),
          y - 1,
          wrapWidth + 4,
          height + 2,
          info.props.background,
        );
      }
      let textX = offsetX;
      if (info.props.align === "center" || info.props.align === "right") {
        const maxW = Math.max(
          ...lines.map((line) => estimateTextWidth(line, size, font, bold)),
          0,
        );
        textX =
          info.props.align === "center"
            ? offsetX + Math.max(0, (wrapWidth - maxW) / 2)
            : offsetX + Math.max(0, wrapWidth - maxW);
      }
      builder.addText(
        info.headingLike ? "Heading" : "Paragraph",
        lines.join("\n"),
        textX,
        y,
        Math.max(60, wrapWidth),
        size,
        { color, font, bold, wrap: false },
      );
      cursorY = y + height + marginBottom;
      pageHasContent = true;
    } else if (!info.images.length) {
      cursorY += Math.min(10, size * 0.7);
    }
    for (const image of info.images) {
      if (!image.relId) continue;
      const rel = rels.get(image.relId);
      const asset =
        rel && !rel.external ? input.assets?.get(rel.target) : undefined;
      const w = clamp(image.width ?? 120, 4, contentWidth);
      const h = clamp(image.height ?? 90, 4, pageHeight);
      const x = image.absolute ? image.x : pageMarginLeft + indent;
      let y = image.absolute ? image.y : cursorY;
      if (!image.absolute) {
        ensureSpace(h + 6);
        y = cursorY;
        cursorY += h + 4;
        pageHasContent = true;
      }
      if (asset) {
        const fitted = fitWithin(w, h, asset.width, asset.height);
        builder.addImage(
          "Inline image",
          asset,
          x + fitted.dx,
          y + fitted.dy,
          fitted.width,
          fitted.height,
        );
        imageCount += 1;
      } else {
        builder.omittedImages += 1;
        builder.addRect("Image placeholder", x, y, w, h, "#f1f1ef");
        builder.limitations.add(
          "An embedded DOCX image could not be converted to PNG and was represented by a neutral placeholder.",
        );
      }
    }
    if (info.pageBreakInside && pageHasContent) startPage();
  };
  const addTable = (table: XmlNode) => {
    const grid = firstNamed(table, "w:tblGrid");
    const gridCols = childrenNamed(grid, "w:gridCol").map(
      (col) => lengthToPt(col.attributes["w:w"], 1440) / 20,
    );
    const rows = childrenNamed(table, "w:tr");
    if (!rows.length) return;
    const parsed: {
      text: string;
      span: number;
      background?: string;
      props: DocxTextProps;
    }[][] = rows.map((row) => {
      const cells: {
        text: string;
        span: number;
        background?: string;
        props: DocxTextProps;
      }[] = childrenNamed(row, "w:tc").map((cell) => {
        const tcPr = firstNamed(cell, "w:tcPr");
        const shd = firstNamed(tcPr, "w:shd");
        const fill = val(shd, "w:fill");
        const span =
          Number(val(firstNamed(tcPr, "w:gridSpan"), "w:val") ?? 1) || 1;
        const paragraphs = childrenNamed(cell, "w:p");
        const text = paragraphs
          .map((p) => paragraphInfo(p).text)
          .filter(Boolean)
          .join("\n");
        return {
          text,
          span: Math.max(1, Math.min(12, span)),
          background:
            fill && /^[0-9a-f]{6}$/i.test(fill)
              ? "#" + fill.toLowerCase()
              : undefined,
          props: paragraphs[0] ? paragraphInfo(paragraphs[0]!).props : {},
        };
      });
      return cells;
    });
    const maxCols = Math.min(
      8,
      Math.max(
        ...parsed.map((row) => row.reduce((sum, cell) => sum + cell.span, 0)),
        gridCols.length,
      ),
    );
    const rawCols = Array.from(
      { length: maxCols },
      (_, i) => gridCols[i] ?? contentWidth / maxCols,
    );
    const total = rawCols.reduce((sum, w) => sum + w, 0);
    const scale = contentWidth / Math.max(1, total);
    const widths = rawCols.map((w) => w * scale);
    const starts = widths.map(
      (_, i) => pageMarginLeft + widths.slice(0, i).reduce((s, w) => s + w, 0),
    );
    for (const row of parsed) {
      let maxSize = 9.5;
      const cells: {
        text: string;
        col: number;
        span: number;
        props: DocxTextProps;
        background?: string;
      }[] = [];
      let colIndex = 0;
      for (const cell of row) {
        const size = clamp(cell.props.fontSize ?? 10, 6, 24);
        maxSize = Math.max(maxSize, size);
        if (cell.text.trim() || cell.background)
          cells.push({
            text: cell.text,
            col: colIndex,
            span: cell.span,
            props: cell.props,
            background: cell.background,
          });
        colIndex += cell.span;
      }
      const rowSize = clamp(maxSize, 6, 24);
      const lineHeight = rowSize * 1.3;
      const wrappedCells = cells.map((cell) => {
        const width = widths
          .slice(cell.col, cell.col + cell.span)
          .reduce((s, w) => s + w, 0);
        const lines = cell.text
          ? wrapText(
              cell.text.replace(/\n+/g, " "),
              Math.max(20, width - 6),
              rowSize,
              mapFont(cell.props.fontFamily),
              cell.props.bold ?? false,
              8,
            )
          : [];
        return { ...cell, width, lines };
      });
      const maxLines = Math.max(
        1,
        ...wrappedCells.map((cell) => cell.lines.length),
      );
      const rowHeight = maxLines * lineHeight + 5;
      ensureSpace(rowHeight);
      const y = cursorY;
      for (const cell of wrappedCells) {
        const x = starts[cell.col] ?? pageMarginLeft;
        if (cell.background && cell.background !== "#ffffff")
          builder.addRect(
            "Cell shading",
            x,
            y,
            cell.width - 1,
            rowHeight - 1,
            cell.background,
          );
        if (cell.lines.length) {
          builder.addText(
            "Table cell",
            cell.lines.join("\n"),
            x + 2,
            y + 1,
            Math.max(20, cell.width - 4),
            rowSize,
            {
              color: parseColor(cell.props.color, "#181818") ?? "#181818",
              font: mapFont(cell.props.fontFamily),
              bold: cell.props.bold ?? false,
              wrap: false,
            },
          );
        }
      }
      cursorY += rowHeight;
      pageHasContent = true;
    }
  };
  for (const node of childElements(body)) {
    if (node.name === "w:p") addParagraph(node);
    else if (node.name === "w:tbl") addTable(node);
    else if (node.name === "w:sdt") {
      const content = firstNamed(node, "w:sdtContent");
      for (const child of childElements(content)) {
        if (child.name === "w:p") addParagraph(child);
        else if (child.name === "w:tbl") addTable(child);
      }
    } else if (node.name === "w:sectPr") {
      headerFooterOmitted = true;
    }
  }
  if (
    descendantsNamed(document, "w:headerReference").length ||
    descendantsNamed(document, "w:footerReference").length
  )
    headerFooterOmitted = true;
  const project = builder.finish(input.id);
  const limitations = [...builder.limitations];
  if (headerFooterOmitted)
    limitations.push(
      "DOCX headers, footers and section-specific page furniture were not converted.",
    );
  limitations.push(
    "DOCX flow layout is approximated from paragraph, run and table styles; columns, text boxes and floating objects may reposition.",
  );
  if (textTruncated)
    limitations.push(
      "Long paragraphs were wrapped or truncated to the editor's 40-line limit.",
    );
  if (imageCount)
    limitations.push(
      "Inline images are converted to PNG layers; Word effects are not applied.",
    );
  return baseImportResult(
    input,
    project,
    [...builder.editableFeatures],
    limitations,
    pkg.warnings,
    {
      title: pkg.coreMeta.title ?? input.title,
      author: pkg.coreMeta.author,
      authorEvidence: pkg.coreMeta.author
        ? "DOCX docProps/core.xml dc:creator"
        : undefined,
      licenseNotices: pkg.coreMeta.licenseForms.map(
        (form) => `${form.where}: ${form.text}`,
      ),
      language: "en",
      pages: project.pages.length,
      embeddedImages: builder.embeddedImages,
      omittedImages: builder.omittedImages,
      originalPageSize: { width: pageWidth, height: pageHeight },
    },
  );
}

function pptxColor(node: XmlNode | undefined): string | undefined {
  if (!node) return undefined;
  const srgb = firstDescendant(node, "a:srgbClr");
  if (srgb?.attributes.val && /^[0-9a-f]{6}$/i.test(srgb.attributes.val))
    return "#" + srgb.attributes.val.toLowerCase();
  const sys = firstDescendant(node, "a:sysClr");
  if (sys?.attributes.lastClr && /^[0-9a-f]{6}$/i.test(sys.attributes.lastClr))
    return "#" + sys.attributes.lastClr.toLowerCase();
  const scheme = firstDescendant(node, "a:schemeClr");
  if (scheme?.attributes.val) {
    const map: Record<string, string> = {
      tx1: "#181818",
      tx2: "#3b3b3b",
      bg1: "#ffffff",
      bg2: "#f1f1ef",
      accent1: "#d3fa72",
      accent2: "#52720f",
      accent3: "#06a8dc",
      accent4: "#f0a35e",
      accent5: "#9c7be8",
      accent6: "#e16b8c",
      dk1: "#181818",
      dk2: "#3b3b3b",
      lt1: "#ffffff",
      lt2: "#f1f1ef",
    };
    return map[scheme.attributes.val] ?? "#181818";
  }
  return undefined;
}

function pptxRunStyle(
  rPr: XmlNode | undefined,
  fallback: { size?: number; bold?: boolean; color?: string },
): { size: number; bold: boolean; color: string } {
  const sizeAttr = val(rPr, "sz");
  const size = sizeAttr ? Number(sizeAttr) / 100 : (fallback.size ?? 14);
  const boldAttr = val(rPr, "b");
  const bold = boldAttr
    ? boldAttr !== "0" && boldAttr !== "false"
    : (fallback.bold ?? false);
  const color =
    pptxColor(firstNamed(rPr, "a:solidFill")) ??
    pptxColor(firstNamed(rPr, "a:solidFill")) ??
    fallback.color ??
    "#181818";
  return {
    size: clamp(Number.isFinite(size) ? size : 14, 6, 160),
    bold,
    color,
  };
}

function pptxXfrm(
  node: XmlNode,
): { x: number; y: number; w: number; h: number; angle: number } | null {
  const xfrm = firstDescendant(node, "a:xfrm");
  if (!xfrm) return null;
  const off = firstNamed(xfrm, "a:off");
  const ext = firstNamed(xfrm, "a:ext");
  if (!off || !ext) return null;
  const x = Number(off.attributes.x ?? 0) / 12700;
  const y = Number(off.attributes.y ?? 0) / 12700;
  const w = Number(ext.attributes.cx ?? 0) / 12700;
  const h = Number(ext.attributes.cy ?? 0) / 12700;
  const rot = Number(xfrm.attributes.rot ?? 0) / 60000;
  if (![x, y, w, h].every(Number.isFinite)) return null;
  return { x, y, w, h, angle: Number.isFinite(rot) ? rot : 0 };
}

function pptxBodyProps(node: XmlNode): {
  anchor?: string;
  lIns?: number;
  rIns?: number;
  tIns?: number;
  bIns?: number;
} {
  const bodyPr = firstDescendant(node, "a:bodyPr");
  if (!bodyPr) return {};
  const num = (key: string, fallback: number) => {
    const value = Number(bodyPr.attributes[key]);
    return Number.isFinite(value) ? value / 12700 : fallback;
  };
  return {
    anchor: bodyPr.attributes.anchor,
    lIns: num("lIns", 7),
    rIns: num("rIns", 7),
    tIns: num("tIns", 4),
    bIns: num("bIns", 4),
  };
}

function convertPptx(input: AdapterInput, pkg: OoxmlPackage) {
  const presentation = pkg.xml("ppt/presentation.xml", { maxNodes: 50_000 });
  if (!presentation)
    throw new Error("PPTX package has no ppt/presentation.xml.");
  const sldSz = firstDescendant(presentation, "p:sldSz");
  const pageWidth = clamp(
    sldSz ? Number(sldSz.attributes.cx) / 12700 : 960,
    100,
    4096,
  );
  const pageHeight = clamp(
    sldSz ? Number(sldSz.attributes.cy) / 12700 : 540,
    100,
    4096,
  );
  const presRels = pkg.rels("ppt/presentation.xml");
  const slideList = descendantsNamed(presentation, "p:sldId");
  const slidePaths: string[] = [];
  for (const slide of slideList) {
    const rid = val(slide, "r:id");
    const rel = rid ? presRels.get(rid) : undefined;
    if (rel && !rel.external && rel.target.startsWith("ppt/slides/"))
      slidePaths.push(rel.target);
  }
  if (!slidePaths.length) {
    for (const name of [...pkg.files.keys()].sort())
      if (/^ppt\/slides\/slide\d+\.xml$/.test(name)) slidePaths.push(name);
  }
  if (!slidePaths.length) throw new Error("PPTX package contains no slides.");
  const builder = new ProjectBuilder(pageWidth, pageHeight);
  let chartsOmitted = 0;
  let groupsFlattened = 0;
  let notesOmitted = 0;
  const slideStyleCache = new Map<
    string,
    { size: number; bold: boolean; color: string; font?: string }
  >();
  const slideLayoutTextStyles = (
    slidePath: string,
  ): Map<
    string,
    { size: number; bold: boolean; color: string; font?: string }
  > => {
    if (slideStyleCache.size) return slideStyleCache;
    // Placeholder defaults from the slide layout/master text styles.
    const root = pkg.xml(slidePath, { maxNodes: 50_000 });
    const rels = pkg.rels(slidePath);
    void root;
    void rels;
    return slideStyleCache;
  };
  const extractTextParagraphs = (
    node: XmlNode,
    x: number,
    y: number,
    w: number,
    h: number,
    inherited: { size: number; bold: boolean; color: string },
    bodyProps: {
      anchor?: string;
      lIns?: number;
      rIns?: number;
      tIns?: number;
      bIns?: number;
    },
  ) => {
    const txBody = firstDescendant(node, "p:txBody");
    if (!txBody) return;
    const body = pptxBodyProps(txBody);
    const props = { ...body, ...bodyProps };
    const lIns = props.lIns ?? 7;
    const rIns = props.rIns ?? 7;
    const tIns = props.tIns ?? 4;
    const bIns = props.bIns ?? 4;
    const innerW = Math.max(20, w - lIns - rIns);
    const innerH = Math.max(12, h - tIns - bIns);
    const paragraphs = childrenNamed(txBody, "a:p");
    const prepared: {
      lines: string[];
      size: number;
      color: string;
      bold: boolean;
      align: string;
      lineHeight: number;
    }[] = [];
    for (const p of paragraphs) {
      const pPr = firstNamed(p, "a:pPr");
      const alignRaw = pPr?.attributes.algn ?? "l";
      const align =
        alignRaw === "ctr" ? "center" : alignRaw === "r" ? "right" : "left";
      let size = inherited.size;
      let bold = inherited.bold;
      let color = inherited.color;
      const runs: string[] = [];
      for (const run of childElements(p)) {
        if (run.name === "a:r" || run.name === "a:fld") {
          const rPr = firstNamed(run, "a:rPr");
          const style = pptxRunStyle(rPr, { size, bold, color });
          size = Math.max(size, style.size);
          bold = bold || style.bold;
          color = style.color;
          const textNode = firstNamed(run, "a:t");
          if (textNode) runs.push(plainText(textNode));
          const fontNode = firstNamed(
            firstNamed(run, "a:rPr") ?? run,
            "a:latin",
          );
          if (fontNode) {
            const f = fontNode.attributes.typeface;
            if (f)
              color =
                pptxColor(
                  firstNamed(firstNamed(run, "a:rPr") ?? run, "a:solidFill"),
                ) ?? color;
          }
        } else if (run.name === "a:br") runs.push("\n");
      }
      const raw = sanitizeText(runs.join(""));
      if (!raw.trim()) {
        prepared.push({
          lines: [""],
          size,
          color,
          bold,
          align,
          lineHeight: size * 1.3,
        });
        continue;
      }
      const lines = raw
        .split("\n")
        .flatMap((line) =>
          wrapText(line, innerW, size, mapFont(undefined), bold, 40),
        );
      prepared.push({
        lines,
        size,
        color,
        bold,
        align,
        lineHeight: size * 1.3,
      });
    }
    const totalHeight = prepared.reduce(
      (sum, item) => sum + item.lines.length * item.lineHeight,
      0,
    );
    let cursor =
      props.anchor === "ctr" || props.anchor === "middle"
        ? y + tIns + Math.max(0, (innerH - totalHeight) / 2)
        : props.anchor === "b"
          ? y + tIns + Math.max(0, innerH - totalHeight)
          : y + tIns;
    for (const item of prepared) {
      const nonEmpty = item.lines.filter((line) => line.trim());
      if (!nonEmpty.length) {
        cursor += item.lineHeight;
        continue;
      }
      const maxW = Math.max(
        ...item.lines.map((line) =>
          estimateTextWidth(line, item.size, mapFont(undefined), item.bold),
        ),
        0,
      );
      let textX = x + lIns;
      if (item.align === "center") textX += Math.max(0, (innerW - maxW) / 2);
      else if (item.align === "right") textX += Math.max(0, innerW - maxW);
      builder.addText(
        "Slide text",
        item.lines.join("\n"),
        clamp(textX, 0, builder.width - 1),
        clamp(cursor, 0, builder.height - 1),
        Math.max(20, innerW),
        item.size,
        {
          color: item.color,
          font: mapFont(undefined, "Arial"),
          bold: item.bold,
          wrap: false,
        },
      );
      cursor += item.lines.length * item.lineHeight;
    }
  };
  for (const slidePath of slidePaths.slice(0, 20)) {
    const slide = pkg.xml(slidePath, { maxNodes: 150_000 });
    if (!slide) continue;
    if (!builder.startPage("#ffffff")) break;
    const frameDefault = slideLayoutTextStyles(slidePath);
    void frameDefault;
    // Slide background colour or image.
    const bg = firstDescendant(slide, "p:bg");
    const bgPr = bg ? firstNamed(bg, "p:bgPr") : undefined;
    const bgColor = bg
      ? pptxColor(
          firstNamed(bg, "a:solidFill") ??
            firstNamed(bgPr ?? bg, "a:solidFill"),
        )
      : undefined;
    if (bgColor) builder.current()!.background = bgColor;
    const bgPic = bgPr ? firstDescendant(bgPr, "a:blip") : undefined;
    if (bgPic) {
      const rid = val(bgPic, "r:embed");
      const rel = rid ? pkg.rels(slidePath).get(rid) : undefined;
      const asset =
        rel && !rel.external ? input.assets?.get(rel.target) : undefined;
      if (asset)
        builder.addImage(
          "Slide background",
          asset,
          0,
          0,
          builder.width,
          builder.height,
        );
      else {
        builder.omittedImages += 1;
        builder.limitations.add(
          "A slide background image could not be converted and was omitted.",
        );
      }
    }
    const rels = pkg.rels(slidePath);
    const renderNode = (node: XmlNode, offsetX = 0, offsetY = 0) => {
      switch (node.name) {
        case "p:sp": {
          const xfrm = pptxXfrm(node);
          if (!xfrm) return;
          const x = xfrm.x + offsetX;
          const y = xfrm.y + offsetY;
          const w = xfrm.w;
          const h = xfrm.h;
          const spPr = firstNamed(node, "p:spPr");
          const fill = spPr
            ? firstNamed(spPr, "a:noFill")
              ? undefined
              : pptxColor(firstNamed(spPr, "a:solidFill"))
            : undefined;
          const geom = val(firstDescendant(node, "a:prstGeom"), "prst");
          if (fill && !/^(ellipse|oval)$/i.test(geom ?? ""))
            builder.addRect("Slide shape", x, y, w, h, fill, xfrm.angle);
          else if (fill) builder.addEllipse("Slide ellipse", x, y, w, h, fill);
          const bodyPr = firstDescendant(node, "p:txBody");
          const anchor = bodyPr ? pptxBodyProps(node) : {};
          extractTextParagraphs(
            node,
            x,
            y,
            w,
            h,
            { size: 16, bold: false, color: "#181818" },
            anchor,
          );
          break;
        }
        case "p:pic": {
          const xfrm = pptxXfrm(node);
          if (!xfrm) return;
          const blip = firstDescendant(node, "a:blip");
          const rid = val(blip, "r:embed");
          const rel = rid ? rels.get(rid) : undefined;
          const asset =
            rel && !rel.external ? input.assets?.get(rel.target) : undefined;
          if (asset) {
            const fitted = fitWithin(xfrm.w, xfrm.h, asset.width, asset.height);
            builder.addImage(
              "Picture",
              asset,
              xfrm.x + offsetX + fitted.dx,
              xfrm.y + offsetY + fitted.dy,
              fitted.width,
              fitted.height,
            );
          } else {
            builder.omittedImages += 1;
            builder.limitations.add(
              "A PPTX picture could not be converted to PNG and was omitted.",
            );
          }
          break;
        }
        case "p:graphicFrame": {
          const table = firstDescendant(node, "a:tbl");
          const xfrm = pptxXfrm(node);
          if (table && xfrm) {
            const rows = childrenNamed(table, "a:tr");
            const colWidths = childrenNamed(
              firstNamed(table, "a:tblGrid"),
              "a:gridCol",
            ).map((c) => Number(c.attributes.w ?? 0) / 12700);
            const totalW = colWidths.reduce((a, b) => a + b, 0) || xfrm.w;
            const widthK = xfrm.w / totalW;
            let rowY = xfrm.y + offsetY;
            for (const row of rows) {
              const rowH = Number(row.attributes.h ?? 0) / 12700 || 24;
              let colX = xfrm.x + offsetX;
              let colIndex = 0;
              for (const cell of childrenNamed(row, "a:tc")) {
                const cellW =
                  (colWidths[colIndex] ??
                    totalW / Math.max(1, childrenNamed(row, "a:tc").length)) *
                  widthK;
                const tcPr = firstNamed(cell, "a:tcPr");
                const fill = tcPr
                  ? pptxColor(firstNamed(tcPr, "a:solidFill"))
                  : undefined;
                if (fill)
                  builder.addRect(
                    "Table cell fill",
                    colX,
                    rowY,
                    cellW - 0.5,
                    rowH - 0.5,
                    fill,
                  );
                const textBody = firstNamed(cell, "a:txBody");
                if (textBody) {
                  const fake: XmlNode = {
                    name: "p:sp",
                    attributes: {},
                    children: [textBody],
                  };
                  extractTextParagraphs(
                    fake,
                    colX,
                    rowY,
                    cellW,
                    rowH,
                    { size: 11, bold: false, color: "#181818" },
                    { lIns: 3, rIns: 3, tIns: 2, bIns: 2 },
                  );
                }
                colX += cellW;
                colIndex += 1;
              }
              rowY += rowH;
            }
          } else if (
            firstDescendant(node, "c:chart") ||
            firstDescendant(node, "a:graphicData")?.attributes.uri?.includes(
              "chart",
            )
          ) {
            chartsOmitted += 1;
          } else {
            builder.limitations.add(
              "An unsupported PowerPoint graphic frame was omitted.",
            );
          }
          break;
        }
        case "p:grpSp": {
          groupsFlattened += 1;
          for (const child of childElements(node)) {
            if (child.name.startsWith("p:"))
              renderNode(child, offsetX, offsetY);
          }
          break;
        }
        case "p:cxnSp": {
          const xfrm = pptxXfrm(node);
          if (!xfrm) return;
          const spPr = firstNamed(node, "p:spPr");
          const lineColor =
            pptxColor(firstNamed(spPr ?? node, "a:solidFill")) ?? "#181818";
          const isVertical = xfrm.h > xfrm.w;
          if (isVertical)
            builder.addRect(
              "Connector",
              xfrm.x + offsetX,
              xfrm.y + offsetY,
              Math.max(1, Math.min(2, xfrm.w)),
              xfrm.h,
              lineColor,
            );
          else
            builder.addRect(
              "Connector",
              xfrm.x + offsetX,
              xfrm.y + offsetY,
              xfrm.w,
              Math.max(1, Math.min(2, xfrm.h)),
              lineColor,
            );
          break;
        }
        case "p:spTree":
          for (const child of childElements(node))
            renderNode(child, offsetX, offsetY);
          break;
        default:
          break;
      }
    };
    const spTree = firstDescendant(slide, "p:spTree");
    if (spTree) renderNode(spTree);
    const notes = pkg.files.has(
      slidePath.replace("slides/", "notesSlides/").replace(".xml", ".xml"),
    );
    void notes;
    if (!builder.current()!.layers.length) {
      builder.addText(
        "Slide label",
        `Slide ${builder.pages.length}`,
        pageWidth * 0.08,
        pageHeight * 0.08,
        260,
        18,
        { color: "#181818", font: "Arial" },
      );
    }
  }
  if (slidePaths.length > 20)
    builder.limitations.add("Only the first 20 slides were converted.");
  if (
    builder.pages.length > 1 &&
    slidePaths.some((path) =>
      pkg.files.has(
        path
          .replace("ppt/slides/", "ppt/notesSlides/")
          .replace("slide", "notesSlide"),
      ),
    )
  )
    notesOmitted += 1;
  const project = builder.finish(input.id);
  const limitations = [...builder.limitations];
  limitations.push(
    "Slide master and layout placeholders, theme fonts and inherited object styles were simplified; run text remains editable.",
  );
  if (chartsOmitted)
    limitations.push(
      `${chartsOmitted} chart(s) were omitted; slide text and shapes remain editable.`,
    );
  if (groupsFlattened)
    limitations.push(
      `${groupsFlattened} grouped shape(s) were flattened without group transforms.`,
    );
  if (notesOmitted) limitations.push("Speaker notes were not converted.");
  return baseImportResult(
    input,
    project,
    [...builder.editableFeatures],
    limitations,
    pkg.warnings,
    {
      title: pkg.coreMeta.title ?? input.title,
      author: pkg.coreMeta.author,
      authorEvidence: pkg.coreMeta.author
        ? "PPTX docProps/core.xml dc:creator"
        : undefined,
      licenseNotices: pkg.coreMeta.licenseForms.map(
        (form) => `${form.where}: ${form.text}`,
      ),
      language: "en",
      pages: project.pages.length,
      embeddedImages: builder.embeddedImages,
      omittedImages: builder.omittedImages,
      originalPageSize: { width: pageWidth, height: pageHeight },
    },
  );
}

type XlsxStyle = {
  fontSize: number;
  bold: boolean;
  color: string;
  background?: string;
  numFmt: number;
  date: boolean;
};

function convertXlsx(input: AdapterInput, pkg: OoxmlPackage) {
  const workbook = pkg.xml("xl/workbook.xml", { maxNodes: 50_000 });
  if (!workbook) throw new Error("XLSX package has no xl/workbook.xml.");
  const rels = pkg.rels("xl/workbook.xml");
  const sheets = descendantsNamed(workbook, "sheet");
  if (!sheets.length) throw new Error("XLSX workbook contains no sheets.");
  const sharedRoot = pkg.xml("xl/sharedStrings.xml", { maxNodes: 500_000 });
  const sharedStrings = sharedRoot
    ? childrenNamed(sharedRoot, "si").map((si) =>
        descendantsNamed(si, "t")
          .map((t) => plainText(t))
          .join(""),
      )
    : [];
  // Styles.
  const stylesRoot = pkg.xml("xl/styles.xml", { maxNodes: 100_000 });
  const fills: { pattern: string; fg?: string }[] = [];
  const fonts: { size: number; bold: boolean; color: string }[] = [];
  const numFmts = new Map<number, string>();
  const customXfs: XlsxStyle[] = [];
  if (stylesRoot) {
    for (const fmt of descendantsNamed(
      firstNamed(stylesRoot, "numFmts") ?? stylesRoot,
      "numFmt",
    )) {
      const id = Number(fmt.attributes.numFmtId);
      if (Number.isFinite(id)) numFmts.set(id, fmt.attributes.formatCode ?? "");
    }
    for (const fill of childrenNamed(firstNamed(stylesRoot, "fills"), "fill")) {
      const patternFill = firstNamed(fill, "patternFill");
      const fg = patternFill ? firstNamed(patternFill, "fgColor") : undefined;
      const rgb = fg?.attributes.rgb;
      fills.push({
        pattern: patternFill?.attributes.patternType ?? "none",
        fg:
          rgb && /^[0-9a-f]{8}$/i.test(rgb)
            ? "#" + rgb.slice(2).toLowerCase()
            : undefined,
      });
    }
    for (const font of childrenNamed(firstNamed(stylesRoot, "fonts"), "font")) {
      const sizeNode = firstNamed(font, "sz");
      const colorNode = firstNamed(font, "color");
      const rgb = colorNode?.attributes.rgb;
      fonts.push({
        size: Number(sizeNode?.attributes.val ?? 11) || 11,
        bold: Boolean(firstNamed(font, "b")),
        color:
          rgb && /^[0-9a-f]{8}$/i.test(rgb)
            ? "#" + rgb.slice(2).toLowerCase()
            : "#181818",
      });
    }
    const xfs = childrenNamed(firstNamed(stylesRoot, "cellXfs"), "xf");
    for (const xf of xfs) {
      const fontId = Number(xf.attributes.fontId ?? 0) || 0;
      const fillId = Number(xf.attributes.fillId ?? 0) || 0;
      const numFmtId = Number(xf.attributes.numFmtId ?? 0) || 0;
      const font = fonts[fontId] ?? { size: 11, bold: false, color: "#181818" };
      const fill = fills[fillId];
      const format = numFmts.get(numFmtId) ?? "";
      const date =
        [14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47].includes(numFmtId) ||
        /[ymd]/i.test(
          format.replace(/\[[^\]]*\]/g, "").replace(/"[^"]*"/g, ""),
        );
      customXfs.push({
        fontSize: font.size,
        bold: font.bold,
        color: font.color,
        background: fill && fill.pattern !== "none" ? fill.fg : undefined,
        numFmt: numFmtId,
        date,
      });
    }
  }
  const builder = new ProjectBuilder(842, 595);
  const metrics = {
    fitString: (
      text: string,
      width: number,
      size: number,
      _font: "Arial" | "Georgia" | "Courier New",
      bold = false,
    ) => {
      if (estimateTextWidth(text, size, "Arial", bold) <= width) return text;
      let lo = 1;
      let hi = text.length;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (
          estimateTextWidth(text.slice(0, mid) + "…", size, "Arial", bold) <=
          width
        )
          lo = mid;
        else hi = mid - 1;
      }
      return lo <= 1 ? "…" : text.slice(0, lo).trimEnd() + "…";
    },
  };
  let formulaCount = 0;
  let truncatedRows = false;
  let truncatedCols = false;
  let truncatedText = false;
  for (const sheet of sheets.slice(0, 20)) {
    const rid = val(sheet, "r:id");
    const rel = rid ? rels.get(rid) : undefined;
    const path = rel && !rel.external ? rel.target : undefined;
    const sheetRoot = path ? pkg.xml(path, { maxNodes: 700_000 }) : undefined;
    if (!sheetRoot) continue;
    if (!builder.startPage("#ffffff")) break;
    type Cell = { text: string; col: number; style: XlsxStyle };
    const rows: { cells: Cell[] }[] = [];
    let maxCol = 0;
    for (const row of descendantsNamed(sheetRoot, "row")) {
      const cells: Cell[] = [];
      for (const cell of childrenNamed(row, "c")) {
        const ref = cell.attributes.r ?? "";
        const letters = ref.match(/^[A-Z]+/i)?.[0] ?? "A";
        let col = 0;
        for (const ch of letters.toUpperCase())
          col = col * 26 + (ch.charCodeAt(0) - 64);
        col -= 1;
        const type = cell.attributes.t ?? "n";
        const v = firstNamed(cell, "v");
        const f = firstNamed(cell, "f");
        if (f) formulaCount += 1;
        let value = "";
        if (type === "s") {
          const idx = Number(plainText(v));
          value = sharedStrings[idx] ?? "";
        } else if (type === "inlineStr") {
          value = descendantsNamed(firstNamed(cell, "is") ?? cell, "t")
            .map((t) => plainText(t))
            .join("");
        } else if (type === "b")
          value = plainText(v) === "1" ? "TRUE" : "FALSE";
        else if (type === "str" || type === "e") value = plainText(v);
        else value = plainText(v) || (f ? "=" + plainText(f) : "");
        const styleIndex = Number(cell.attributes.s ?? 0) || 0;
        const style = customXfs[styleIndex] ?? {
          fontSize: 11,
          bold: false,
          color: "#181818",
          numFmt: 0,
          date: false,
        };
        if (style.date && Number.isFinite(Number(value)) && value) {
          const serial = Number(value);
          const date = new Date(Math.round((serial - 25569) * 86400000));
          if (!Number.isNaN(date.getTime()))
            value = Number.isInteger(serial)
              ? date.toISOString().slice(0, 10)
              : date.toISOString().slice(0, 16).replace("T", " ");
        }
        value = sanitizeText(value.replace(/\s+/g, " ").trim(), 240);
        if (value) {
          cells.push({ text: value, col, style });
          maxCol = Math.max(maxCol, col + 1);
        }
      }
      if (cells.length) rows.push({ cells });
      if (rows.length >= 60) {
        truncatedRows = true;
        break;
      }
    }
    if (!rows.length) continue;
    const activeCols: number[] = [];
    for (let c = 0; c < Math.min(64, maxCol); c++)
      if (rows.some((row) => row.cells.some((cell) => cell.col === c)))
        activeCols.push(c);
    const chosenCols = activeCols.slice(0, 14);
    if (activeCols.length > chosenCols.length) truncatedCols = true;
    const marginX = 24;
    const marginY = 24;
    const availableWidth = builder.width - marginX * 2;
    const availableHeight = builder.height - marginY * 2;
    const baseSize = 9.5;
    const lineHeight = baseSize * 1.3;
    const rowLine = lineHeight + 2.2;
    const maxRows = Math.max(
      4,
      Math.min(40, Math.floor(availableHeight / rowLine)),
    );
    const rowSlice = rows.slice(0, maxRows);
    if (rows.length > rowSlice.length) truncatedRows = true;
    const rawWidths = chosenCols.map((col) => {
      const texts = rowSlice
        .map((row) => row.cells.find((cell) => cell.col === col)?.text ?? "")
        .filter(Boolean);
      const longest = texts.reduce((a, b) => (b.length > a.length ? b : a), "");
      return clamp(
        estimateTextWidth(longest, baseSize, "Arial", false) + 10,
        36,
        availableWidth * 0.42,
      );
    });
    const totalWidth = rawWidths.reduce((sum, width) => sum + width, 0);
    const factor =
      totalWidth > availableWidth
        ? availableWidth / totalWidth
        : Math.min(1.3, availableWidth / totalWidth);
    const widths = rawWidths.map((width) => Math.max(24, width * factor));
    const starts = widths.map(
      (_, i) => marginX + widths.slice(0, i).reduce((s, w) => s + w, 0),
    );
    // header highlight: the row with most filled cells
    let headerIndex = 0;
    let best = -1;
    rowSlice.forEach((row, i) => {
      if (row.cells.length > best) {
        best = row.cells.length;
        headerIndex = i;
      }
    });
    const header = rowSlice[headerIndex];
    for (const cell of header?.cells ?? []) {
      const target = chosenCols.indexOf(cell.col);
      if (target >= 0 && cell.style.background && target < 14)
        builder.addRect(
          "Header cell fill",
          starts[target]!,
          marginY + headerIndex * rowLine - 1,
          widths[target]! - 1,
          lineHeight + 2,
          cell.style.background,
        );
    }
    for (let i = 0; i < chosenCols.length; i++) {
      const col = chosenCols[i]!;
      const lines: string[] = [];
      for (const row of rowSlice) {
        const cell = row.cells.find((item) => item.col === col);
        if (cell) {
          const fitted = metrics.fitString(
            cell.text,
            widths[i]! - 4,
            baseSize,
            "Arial",
            cell.style.bold,
          );
          if (fitted !== cell.text) truncatedText = true;
          lines.push(fitted);
        } else lines.push("");
      }
      builder.addText(
        `Column ${col + 1}`,
        lines.join("\n").replace(/\n+$/g, ""),
        starts[i]! + 1,
        marginY,
        Math.max(12, widths[i]! - 2),
        baseSize,
        { color: "#181818", font: "Arial", bold: false, wrap: false },
      );
    }
    builder.addText(
      "Sheet name",
      sheet.attributes.name ?? "Sheet",
      marginX,
      6,
      availableWidth,
      9,
      { color: "#6b6b6b", font: "Arial", wrap: false },
    );
  }
  if (sheets.length > 20)
    builder.limitations.add("Only the first 20 sheets were converted.");
  if (formulaCount)
    builder.limitations.add(
      "Workbook formulas are not evaluated; cached values and formula strings are converted to static text.",
    );
  if (truncatedRows)
    builder.limitations.add(
      "Worksheet rows beyond the printable page area were omitted.",
    );
  if (truncatedCols)
    builder.limitations.add(
      "Worksheet columns beyond the first fourteen significant columns were omitted.",
    );
  if (truncatedText)
    builder.limitations.add(
      "Long cell values were clipped with an ellipsis to preserve the grid layout.",
    );
  const project = builder.finish(input.id);
  return baseImportResult(
    input,
    project,
    [...builder.editableFeatures],
    [
      ...builder.limitations,
      "Spreadsheet grid lines, charts, conditional formatting and cell merging are not reproduced.",
    ],
    pkg.warnings,
    {
      title: pkg.coreMeta.title ?? input.title,
      author: pkg.coreMeta.author,
      authorEvidence: pkg.coreMeta.author
        ? "XLSX docProps/core.xml dc:creator"
        : undefined,
      licenseNotices: pkg.coreMeta.licenseForms.map(
        (form) => `${form.where}: ${form.text}`,
      ),
      language: "en",
      pages: project.pages.length,
      embeddedImages: builder.embeddedImages,
      omittedImages: builder.omittedImages,
    },
  );
}

export const ooxmlAdapter: ImportAdapter = {
  id: "ooxml",
  formats: ["docx", "pptx", "xlsx"],
  convert(input) {
    const pkg = openOoxml(input);
    if (input.format === "docx") return convertDocx(input, pkg);
    if (input.format === "pptx") return convertPptx(input, pkg);
    if (input.format === "xlsx") return convertXlsx(input, pkg);
    throw new Error(`Unsupported OOXML format: ${input.format}`);
  },
};
