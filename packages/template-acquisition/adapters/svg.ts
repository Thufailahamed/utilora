import type { XmlNode } from "@utilora/text-engine";
import {
  ProjectBuilder,
  clamp,
  estimateTextWidth,
  fitWithin,
  lengthToPt,
  mapFont,
  parseColor,
  pngDimensions,
  round,
  sanitizeText,
} from "../project.ts";
import {
  baseImportResult,
  childElements,
  decodeXml,
  descendantsNamed,
  firstDescendant,
  plainText,
  safeDecodeBase64,
  type ImportAdapter,
} from "./common.ts";

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function parseTransform(raw: string | undefined): Matrix {
  if (!raw) return IDENTITY;
  let result: Matrix = IDENTITY;
  for (const match of raw.matchAll(
    /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g,
  )) {
    const nums = match[2]!
      .split(/[\s,]+/)
      .map((value) => Number.parseFloat(value))
      .filter((value) => Number.isFinite(value));
    let next: Matrix = IDENTITY;
    switch (match[1]) {
      case "matrix":
        if (nums.length >= 6)
          next = [nums[0]!, nums[1]!, nums[2]!, nums[3]!, nums[4]!, nums[5]!];
        break;
      case "translate":
        next = [1, 0, 0, 1, nums[0] ?? 0, nums[1] ?? 0];
        break;
      case "scale":
        next = [nums[0] ?? 1, 0, 0, nums[1] ?? nums[0] ?? 1, 0, 0];
        break;
      case "rotate": {
        const rad = ((nums[0] ?? 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const rot: Matrix = [cos, sin, -sin, cos, 0, 0];
        if (nums.length >= 3) {
          const cx = nums[1]!;
          const cy = nums[2]!;
          next = multiply(multiply([1, 0, 0, 1, cx, cy], rot), [
            1,
            0,
            0,
            1,
            -cx,
            -cy,
          ]);
        } else next = rot;
        break;
      }
      case "skewX":
        next = [1, 0, Math.tan(((nums[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
        break;
      case "skewY":
        next = [1, Math.tan(((nums[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
        break;
    }
    result = multiply(result, next);
  }
  return result;
}

function svgLength(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const match = raw.trim().match(/^(-?[\d.]+)\s*(pt|px|in|cm|mm|pc)?$/);
  if (!match) return fallback;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return fallback;
  switch (match[2]) {
    case "in":
      return value * 96;
    case "cm":
      return (value * 96) / 2.54;
    case "mm":
      return (value * 96) / 25.4;
    case "pt":
      return (value * 96) / 72;
    case "pc":
      return value * 16;
    default:
      return value;
  }
}

function attr(node: XmlNode, ...names: string[]): string | undefined {
  for (const name of names) {
    if (node.attributes[name] !== undefined) return node.attributes[name];
  }
  return undefined;
}

function styleProp(node: XmlNode, key: string): string | undefined {
  const style = node.attributes.style;
  if (!style) return undefined;
  for (const part of style.split(";")) {
    const [name, ...rest] = part.split(":");
    if (name?.trim() === key) return rest.join(":").trim();
  }
  return undefined;
}

function paintValue(
  node: XmlNode,
  property: "fill" | "stroke" | "color",
): string | undefined {
  return attr(node, property) ?? styleProp(node, property);
}

function isHidden(node: XmlNode): boolean {
  const display = attr(node, "display") ?? styleProp(node, "display");
  const visibility = attr(node, "visibility") ?? styleProp(node, "visibility");
  const opacity = attr(node, "opacity") ?? styleProp(node, "opacity");
  return (
    display === "none" ||
    visibility === "hidden" ||
    (opacity !== undefined && Number(opacity) <= 0.001)
  );
}

function validateSvgText(text: string): string[] {
  const issues: string[] = [];
  if (/<!DOCTYPE|<!ENTITY/i.test(text))
    issues.push("DOCTYPE and ENTITY declarations are rejected.");
  if (/<script[\s>]/i.test(text))
    issues.push("SVG script elements are rejected.");
  if (/<foreignObject[\s>]/i.test(text))
    issues.push("SVG foreignObject elements are rejected.");
  if (/<(?:iframe|object|embed|audio|video|canvas)[\s>]/i.test(text))
    issues.push("Active or embedded content is rejected.");
  if (/\son[a-z]+\s*=/i.test(text))
    issues.push("SVG event handler attributes are rejected.");
  if (/javascript:/i.test(text)) issues.push("javascript: URLs are rejected.");
  if (/\b(?:href|src)\s*=\s*["']\s*(?:https?:|ftp:|file:|\/\/)/i.test(text))
    issues.push("External SVG references are rejected.");
  const styleBlocks = [
    ...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi),
  ].map((m) => m[1] ?? "");
  for (const css of styleBlocks) {
    if (/@import|url\s*\(|expression\s*\(|javascript:/i.test(css))
      issues.push("Unsafe SVG style block rejected.");
  }
  const styleAttrs = [...text.matchAll(/\bstyle\s*=\s*["']([^"']*)["']/gi)].map(
    (m) => m[1] ?? "",
  );
  for (const css of styleAttrs) {
    if (/url\s*\(|expression\s*\(|javascript:/i.test(css))
      issues.push("Unsafe CSS expression or external URL in an SVG attribute.");
  }
  return [...new Set(issues)];
}

function convertedSize(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const svgUnitless = /^[\d.]+$/.test(raw.trim());
  if (svgUnitless) return Number(raw) * 0.75;
  return lengthToPt(raw, fallback);
}

function textFromSvgText(node: XmlNode): string {
  // SVG text can contain nested tspans. Join tspan lines with a space when on
  // the same baseline; if a tspan sets y/dy, keep an explicit newline.
  const pieces: string[] = [];
  const children = node.children;
  let buffer = "";
  const flush = () => {
    if (buffer.trim()) pieces.push(buffer.replace(/\s+/g, " ").trim());
    buffer = "";
  };
  for (const child of children) {
    if (typeof child === "string") {
      buffer += child;
    } else if (child.name === "tspan") {
      const nested = plainText(child);
      if (attr(child, "y", "dy")) {
        if (buffer.trim()) pieces.push(buffer.trim());
        buffer = "";
        pieces.push(nested);
      } else buffer += nested;
    } else if (child.name === "textPath") {
      buffer += plainText(child);
    }
  }
  flush();
  return pieces.join("\n");
}

export const svgAdapter: ImportAdapter = {
  id: "svg",
  formats: ["svg"],
  convert(input) {
    const raw = new TextDecoder("utf-8", { fatal: false }).decode(input.bytes);
    const issues = validateSvgText(raw);
    if (issues.length)
      throw new Error(`Unsafe or unsupported SVG: ${issues[0]}`);
    const root = decodeXml(input.bytes, {
      maxBytes: 8 * 1024 * 1024,
      maxNodes: 250_000,
      maxDepth: 128,
    });
    if (root.name.toLowerCase() !== "svg")
      throw new Error("File does not contain an <svg> root element.");
    const viewBoxRaw = attr(root, "viewBox");
    const viewBox = viewBoxRaw
      ? viewBoxRaw
          .split(/[\s,]+/)
          .map(Number)
          .filter(Number.isFinite)
      : [];
    const rawWidth = attr(root, "width");
    const rawHeight = attr(root, "height");
    let pageWidth = rawWidth
      ? convertedSize(rawWidth, 0)
      : viewBox[2]
        ? viewBox[2]! * 0.75
        : 595;
    let pageHeight = rawHeight
      ? convertedSize(rawHeight, 0)
      : viewBox[3]
        ? viewBox[3]! * 0.75
        : 842;
    if (!pageWidth || !pageHeight) {
      pageWidth = viewBox[2] ? viewBox[2]! * 0.75 : 595;
      pageHeight = viewBox[3] ? viewBox[3]! * 0.75 : 842;
    }
    // Clamp to editor size range, preserving aspect ratio.
    const clampK = Math.min(1, 4096 / Math.max(pageWidth, pageHeight));
    pageWidth = clamp(round(pageWidth * clampK), 100, 4096);
    pageHeight = clamp(round(pageHeight * clampK), 100, 4096);
    const vbX = viewBox[0] ?? 0;
    const vbY = viewBox[1] ?? 0;
    const vbW = viewBox[2] || pageWidth / 0.75;
    const vbH = viewBox[3] || pageHeight / 0.75;
    const viewScaleX = pageWidth / vbW;
    const viewScaleY = pageHeight / vbH;
    const rootTransform: Matrix = [
      viewScaleX,
      0,
      0,
      viewScaleY,
      -vbX * viewScaleX,
      -vbY * viewScaleY,
    ];
    const builder = new ProjectBuilder(pageWidth, pageHeight);
    builder.startPage("#ffffff");
    const unsupported = new Map<string, number>();
    let textCount = 0;
    let shapeCount = 0;
    let omittedReferences = 0;
    const noteUnsupported = (kind: string) =>
      unsupported.set(kind, (unsupported.get(kind) ?? 0) + 1);

    const applyMatrix = (
      m: Matrix,
      x: number,
      y: number,
      w: number,
      h: number,
    ): { x: number; y: number; w: number; h: number; angle: number } => {
      const gx = m[0] * x + m[2] * y + m[4];
      const gy = m[1] * x + m[3] * y + m[5];
      const sx = Math.hypot(m[0], m[1]);
      const sy = Math.hypot(m[2], m[3]);
      const angle = (Math.atan2(m[1], m[0]) * 180) / Math.PI;
      return {
        x: gx,
        y: gy,
        w: Math.max(0.1, w * sx),
        h: Math.max(0.1, h * sy),
        angle: Math.abs(angle) < 0.01 ? 0 : angle,
      };
    };

    const renderNode = (
      node: XmlNode,
      parentMatrix: Matrix,
      inherited: {
        fill?: string;
        font?: string;
        size?: number;
        bold?: boolean;
        color?: string;
        anchor?: string;
      },
    ) => {
      if (isHidden(node)) return;
      const transformRaw = attr(node, "transform");
      const matrix = transformRaw
        ? multiply(parentMatrix, parseTransform(transformRaw))
        : parentMatrix;
      const incoming = {
        fill: paintValue(node, "fill") ?? inherited.fill,
        font:
          attr(node, "font-family") ??
          styleProp(node, "font-family") ??
          inherited.font,
        size:
          (attr(node, "font-size") ?? styleProp(node, "font-size"))
            ? svgLength(
                attr(node, "font-size") ?? styleProp(node, "font-size"),
                12,
              )
            : inherited.size,
        bold: (
          attr(node, "font-weight") ??
          styleProp(node, "font-weight") ??
          ""
        ).match(/bold|[6-9]00/i)
          ? true
          : inherited.bold,
        color: paintValue(node, "fill") ?? inherited.color,
        anchor:
          attr(node, "text-anchor") ??
          styleProp(node, "text-anchor") ??
          inherited.anchor,
      };
      switch (node.name.toLowerCase()) {
        case "svg":
        case "g":
        case "a":
          for (const child of childElements(node))
            renderNode(child, matrix, incoming);
          break;
        case "defs":
        case "symbol":
        case "clippath":
        case "mask":
        case "pattern":
        case "lineargradient":
        case "radialgradient":
        case "filter":
        case "metadata":
        case "title":
        case "desc":
        case "style":
          break;
        case "rect": {
          const x = svgLength(attr(node, "x"), 0);
          const y = svgLength(attr(node, "y"), 0);
          const w = svgLength(attr(node, "width"), 0);
          const h = svgLength(attr(node, "height"), 0);
          if (w <= 0 || h <= 0) break;
          const geo = applyMatrix(matrix, x, y, w, h);
          const fillRaw = incoming.fill ?? "#000000";
          const fill = parseColor(fillRaw, null);
          if (fill) {
            builder.addRect(
              "Background" in node.attributes ? "SVG rect" : "Rectangle",
              geo.x,
              geo.y,
              geo.w,
              geo.h,
              fill,
              geo.angle,
            );
            shapeCount += 1;
          } else if (attr(node, "stroke")) {
            const stroke = parseColor(attr(node, "stroke"), null);
            if (stroke) {
              const sw = Math.max(
                0.5,
                Math.min(
                  4,
                  svgLength(attr(node, "stroke-width"), 1) *
                    Math.hypot(matrix[0], matrix[1]),
                ),
              );
              builder.addRect(
                "Outline top",
                geo.x,
                geo.y,
                geo.w,
                sw,
                stroke,
                geo.angle,
              );
              builder.addRect(
                "Outline bottom",
                geo.x,
                geo.y + geo.h - sw,
                geo.w,
                sw,
                stroke,
                geo.angle,
              );
              builder.addRect(
                "Outline left",
                geo.x,
                geo.y,
                sw,
                geo.h,
                stroke,
                geo.angle,
              );
              builder.addRect(
                "Outline right",
                geo.x + geo.w - sw,
                geo.y,
                sw,
                geo.h,
                stroke,
                geo.angle,
              );
              shapeCount += 1;
            }
          }
          break;
        }
        case "circle":
        case "ellipse": {
          const cx = svgLength(attr(node, "cx"), 0);
          const cy = svgLength(attr(node, "cy"), 0);
          const rx =
            node.name.toLowerCase() === "circle"
              ? svgLength(attr(node, "r"), 0)
              : svgLength(attr(node, "rx"), 0);
          const ry =
            node.name.toLowerCase() === "circle"
              ? svgLength(attr(node, "r"), 0)
              : svgLength(attr(node, "ry"), 0);
          if (rx <= 0 || ry <= 0) break;
          const geo = applyMatrix(matrix, cx - rx, cy - ry, rx * 2, ry * 2);
          const fillRaw = incoming.fill ?? "#000000";
          const fill = parseColor(fillRaw, null);
          if (fill) {
            builder.addEllipse("SVG ellipse", geo.x, geo.y, geo.w, geo.h, fill);
            shapeCount += 1;
          }
          break;
        }
        case "line": {
          const x1 = svgLength(attr(node, "x1"), 0);
          const y1 = svgLength(attr(node, "y1"), 0);
          const x2 = svgLength(attr(node, "x2"), 0);
          const y2 = svgLength(attr(node, "y2"), 0);
          const stroke = parseColor(
            attr(node, "stroke") ?? styleProp(node, "stroke") ?? "#000000",
            null,
          );
          if (!stroke) break;
          const a = applyMatrix(matrix, x1, y1, 0, 0);
          const b = applyMatrix(matrix, x2, y2, 0, 0);
          const sw = Math.max(
            0.5,
            Math.min(
              8,
              svgLength(attr(node, "stroke-width"), 1) *
                Math.hypot(matrix[0], matrix[1]),
            ),
          );
          if (Math.abs(b.x - a.x) < sw)
            builder.addRect(
              "Line",
              a.x - sw / 2,
              Math.min(a.y, b.y),
              sw,
              Math.max(sw, Math.abs(b.y - a.y)),
              stroke,
            );
          else
            builder.addRect(
              "Line",
              Math.min(a.x, b.x),
              a.y - sw / 2,
              Math.max(sw, Math.abs(b.x - a.x)),
              sw,
              stroke,
            );
          shapeCount += 1;
          break;
        }
        case "text": {
          const content = sanitizeText(textFromSvgText(node));
          if (!content.trim()) break;
          const x = svgLength(attr(node, "x"), 0);
          const y = svgLength(attr(node, "y"), 0);
          const point = applyMatrix(matrix, x, y, 0, 0);
          const scale = Math.hypot(matrix[0], matrix[1]);
          const size = clamp((incoming.size ?? 12) * scale, 6, 500);
          const font = mapFont(incoming.font, "Arial");
          const color =
            parseColor(incoming.color ?? "#000000", "#000000") ?? "#000000";
          const lines = content.split("\n");
          const maxWidth = Math.max(
            ...lines.map((line) =>
              estimateTextWidth(line, size, font, incoming.bold),
            ),
          );
          let textX = point.x;
          if (incoming.anchor === "middle") textX -= maxWidth / 2;
          else if (incoming.anchor === "end") textX -= maxWidth;
          const top = point.y - size * 0.82;
          // SVG line breaks inside a text element are separated by ~1.2 em.
          const layerText = lines
            .map((line, i) => (i === 0 ? line : line))
            .join("\n");
          builder.addText(
            "SVG text",
            layerText,
            clamp(textX, 0, builder.width - 1),
            clamp(top, 0, builder.height - 1),
            Math.max(20, maxWidth + 8),
            size,
            {
              color,
              font,
              bold: incoming.bold ?? false,
              angle: point.angle,
              wrap: false,
            },
          );
          textCount += 1;
          break;
        }
        case "image": {
          const href = attr(node, "href", "xlink:href");
          if (!href) break;
          if (!/^data:image\/png;base64,/.test(href)) {
            omittedReferences += 1;
            noteUnsupported("non-PNG or linked image");
            break;
          }
          const base64 = href.slice("data:image/png;base64,".length);
          if (!safeDecodeBase64(base64)) {
            omittedReferences += 1;
            break;
          }
          const dims = pngDimensions(href);
          if (!dims || dims.width > 1600 || dims.height > 1600) {
            omittedReferences += 1;
            builder.limitations.add(
              "An SVG image exceeded embedded PNG limits and was omitted.",
            );
            break;
          }
          const x = svgLength(attr(node, "x"), 0);
          const y = svgLength(attr(node, "y"), 0);
          const w = svgLength(attr(node, "width"), dims.width);
          const h = svgLength(attr(node, "height"), dims.height);
          const geo = applyMatrix(matrix, x, y, w, h);
          const fitted = fitWithin(geo.w, geo.h, dims.width, dims.height);
          builder.addImage(
            "SVG image",
            { pngDataUrl: href, width: dims.width, height: dims.height },
            geo.x + fitted.dx,
            geo.y + fitted.dy,
            fitted.width,
            fitted.height,
          );
          break;
        }
        case "path":
        case "polygon":
        case "polyline":
        case "use":
          noteUnsupported(node.name.toLowerCase());
          break;
        default:
          for (const child of childElements(node))
            renderNode(child, matrix, incoming);
          break;
      }
    };

    // Optional pre-rasterized artwork layer supplied by the acquisition script
    // for SVGs whose paths cannot be represented as editable primitives.
    const bg = input.assets?.get("__svg_background__");
    if (bg) {
      builder.addImage(
        "Rasterized SVG artwork",
        bg,
        0,
        0,
        builder.width,
        builder.height,
      );
      builder.limitations.add(
        "Complex SVG paths were rasterized into a background image; text elements remain editable.",
      );
      // When a raster background is supplied, render only text and embedded images.
      const renderTextOnly = (
        node: XmlNode,
        parentMatrix: Matrix,
        inherited: Parameters<typeof renderNode>[2],
      ) => {
        if (isHidden(node)) return;
        const matrix = attr(node, "transform")
          ? multiply(parentMatrix, parseTransform(attr(node, "transform")))
          : parentMatrix;
        const incoming = {
          fill: paintValue(node, "fill") ?? inherited.fill,
          font:
            attr(node, "font-family") ??
            styleProp(node, "font-family") ??
            inherited.font,
          size:
            (attr(node, "font-size") ?? styleProp(node, "font-size"))
              ? svgLength(
                  attr(node, "font-size") ?? styleProp(node, "font-size"),
                  12,
                )
              : inherited.size,
          bold: /bold|[6-9]00/i.test(
            attr(node, "font-weight") ?? styleProp(node, "font-weight") ?? "",
          )
            ? true
            : inherited.bold,
          color: paintValue(node, "fill") ?? inherited.color,
          anchor:
            attr(node, "text-anchor") ??
            styleProp(node, "text-anchor") ??
            inherited.anchor,
        };
        if (node.name.toLowerCase() === "text") {
          renderNode(node, parentMatrix, inherited);
          return;
        }
        if (
          node.name.toLowerCase() === "defs" ||
          node.name.toLowerCase() === "metadata"
        )
          return;
        for (const child of childElements(node))
          renderTextOnly(child, matrix, incoming);
      };
      for (const child of childElements(root))
        renderTextOnly(child, rootTransform, {});
    } else {
      for (const child of childElements(root))
        renderNode(child, rootTransform, {});
    }
    if (shapeCount + textCount === 0 && !bg)
      builder.limitations.add(
        "No editable primitives were detected in the SVG.",
      );
    if (unsupported.size) {
      const detail = [...unsupported.entries()]
        .map(([kind, count]) => `${kind} × ${count}`)
        .join(", ");
      builder.limitations.add(
        `Unsupported SVG elements were omitted (${detail}). Convert them to PNG or use a simpler vector source.`,
      );
      if (!bg)
        builder.limitations.add(
          "The preview may differ from the original renderer.",
        );
    }
    if (omittedReferences)
      builder.limitations.add(
        `${omittedReferences} linked or non-PNG image reference(s) were omitted instead of fetched.`,
      );
    for (const styleNode of descendantsNamed(root, "style")) {
      if (plainText(styleNode).trim())
        builder.limitations.add(
          "Embedded SVG CSS styles were not applied to converted layers.",
        );
    }
    const project = builder.finish(input.id);
    const title = plainText(firstDescendant(root, "title")).trim();
    const creator =
      plainText(firstDescendant(root, "dc:creator")).trim() ||
      plainText(firstDescendant(root, "creator")).trim();
    const licenseForms: { where: string; text: string }[] = [];
    for (const tag of [
      "dc:rights",
      "rights",
      "dc:description",
      "description",
    ]) {
      const node = firstDescendant(root, tag);
      const value = plainText(node).trim();
      if (value)
        licenseForms.push({ where: `SVG ${tag}`, text: value.slice(0, 500) });
    }
    const metadataNode = firstDescendant(root, "metadata");
    if (metadataNode) {
      const value = plainText(metadataNode).replace(/\s+/g, " ").trim();
      if (value)
        licenseForms.push({ where: "SVG metadata", text: value.slice(0, 500) });
      for (const node of descendantsNamed(metadataNode, "dc:rights")) {
        const rights = plainText(node).trim();
        if (rights)
          licenseForms.push({
            where: "SVG metadata dc:rights",
            text: rights.slice(0, 500),
          });
      }
    }
    return baseImportResult(
      input,
      project,
      [...builder.editableFeatures],
      [...builder.limitations],
      [...builder.warnings],
      {
        title: title || input.title,
        author: creator || undefined,
        authorEvidence: creator ? "SVG dc:creator metadata" : undefined,
        licenseNotices: licenseForms.map(
          (form) => `${form.where}: ${form.text}`,
        ),
        pages: 1,
        embeddedImages: builder.embeddedImages,
        omittedImages: builder.omittedImages,
        originalPageSize: { width: pageWidth, height: pageHeight },
      },
    );
  },
};
