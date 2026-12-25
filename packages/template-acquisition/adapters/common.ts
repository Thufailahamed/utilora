import { parseXmlSafe, type XmlNode } from "@utilora/text-engine";
import type { CandidateFormat, ImageAsset, ImportResult } from "../types.ts";

export type PdfTextLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
};

export type PdfPageInput = {
  width: number;
  height: number;
  background?: ImageAsset;
  lines?: PdfTextLine[];
};

export type AdapterInput = {
  id: string;
  bytes: Uint8Array;
  filename: string;
  format: CandidateFormat;
  title: string;
  assets?: Map<string, ImageAsset>;
  /** Populated by the local PDF processing adapter; never fetched remotely. */
  pdfPages?: PdfPageInput[];
};

export type ImportAdapter = {
  id: string;
  formats: CandidateFormat[];
  convert: (input: AdapterInput) => ImportResult;
};

export function decodeXml(
  bytes: Uint8Array,
  options: { maxBytes?: number; maxDepth?: number; maxNodes?: number } = {},
): XmlNode {
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  return parseXmlSafe(text, {
    maxBytes: options.maxBytes ?? 16 * 1024 * 1024,
    maxDepth: options.maxDepth ?? 256,
    maxNodes: options.maxNodes ?? 400_000,
  });
}

export function childElements(node: XmlNode | undefined | null): XmlNode[] {
  if (!node) return [];
  return node.children.filter(
    (child): child is XmlNode => typeof child !== "string",
  );
}

export function childrenNamed(
  node: XmlNode | undefined | null,
  name: string,
): XmlNode[] {
  return childElements(node).filter((child) => child.name === name);
}

export function firstNamed(
  node: XmlNode | undefined | null,
  name: string,
): XmlNode | undefined {
  return childrenNamed(node, name)[0];
}

export function descendantsNamed(
  node: XmlNode | undefined | null,
  name: string,
): XmlNode[] {
  if (!node) return [];
  const out: XmlNode[] = [];
  const stack: XmlNode[] = [node];
  while (stack.length) {
    const current = stack.pop()!;
    if (current.name === name) out.push(current);
    const children = childElements(current);
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]!);
  }
  return out;
}

export function firstDescendant(
  node: XmlNode | undefined | null,
  name: string,
): XmlNode | undefined {
  return descendantsNamed(node, name)[0];
}

export function plainText(node: XmlNode | undefined | null): string {
  if (!node) return "";
  return node.children
    .map((child) => (typeof child === "string" ? child : plainText(child)))
    .join("");
}

export function baseImportResult(
  input: AdapterInput,
  project: ImportResult["project"],
  editableFeatures: string[],
  limitations: string[],
  warnings: string[] = [],
  metadata: Partial<ImportResult["metadata"]> = {},
): ImportResult {
  return {
    project,
    format: input.format,
    editableFeatures: [...new Set(editableFeatures)],
    limitations: [...new Set(limitations)],
    warnings: [...new Set(warnings)],
    metadata: {
      title: input.title,
      licenseNotices: [],
      pages: project.pages.length,
      embeddedImages: 0,
      omittedImages: 0,
      ...metadata,
    },
  };
}

export function safeDecodeBase64(data: string): Uint8Array | null {
  const clean = data.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 !== 0)
    return null;
  try {
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export function projectFeatures(project: {
  pages: { layers: { kind: string }[] }[];
}): string[] {
  const features = new Set<string>();
  for (const page of project.pages)
    for (const layer of page.layers) {
      if (layer.kind === "text" || layer.kind === "bill") features.add("text");
      if (layer.kind === "rect" || layer.kind === "ellipse")
        features.add("shapes");
      if (layer.kind === "image") features.add("images");
    }
  return [...features];
}

export function svgPointToPt(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const match = raw.trim().match(/^(-?[\d.]+)\s*(pt|px|in|cm|mm)?$/);
  if (!match) return fallback;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return fallback;
  switch (match[2]) {
    case "in":
      return value * 72;
    case "cm":
      return (value * 72) / 2.54;
    case "mm":
      return (value * 72) / 25.4;
    case "px":
      return value * 0.75;
    default:
      return value;
  }
}
