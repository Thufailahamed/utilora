import type { CandidateFormat } from "../types.ts";
import type { AdapterInput, ImportAdapter } from "./common.ts";
import { odfAdapter } from "./odf.ts";
import { ooxmlAdapter } from "./ooxml.ts";
import { svgAdapter } from "./svg.ts";
import { htmlAdapter } from "./html.ts";
import { markdownAdapter } from "./markup.ts";
import { jsonResumeAdapter } from "./json.ts";
import { latexAdapter } from "./latex.ts";
import { typstAdapter } from "./typst.ts";
import { cssAdapter, pdfAdapter, rasterAdapter } from "./formats.ts";

export const importAdapters: ImportAdapter[] = [
  odfAdapter,
  ooxmlAdapter,
  svgAdapter,
  htmlAdapter(),
  markdownAdapter(),
  jsonResumeAdapter,
  latexAdapter(),
  typstAdapter(),
  cssAdapter,
  rasterAdapter,
  pdfAdapter,
];

export function adapterFor(format: CandidateFormat): ImportAdapter | undefined {
  return importAdapters.find((adapter) => adapter.formats.includes(format));
}

export function formatFromFilename(filename: string): CandidateFormat {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  switch (ext) {
    case "odt":
    case "ott":
    case "ods":
    case "ots":
    case "odp":
    case "otp":
    case "odg":
    case "otg":
    case "docx":
    case "pptx":
    case "xlsx":
    case "pdf":
    case "svg":
    case "html":
    case "htm":
      return ext === "htm" ? "html" : ext;
    case "css":
    case "json":
    case "md":
    case "markdown":
      return ext === "markdown" ? "md" : ext;
    case "tex":
    case "latex":
      return "tex";
    case "typ":
      return "typ";
    case "png":
      return "png";
    case "jpg":
    case "jpeg":
      return "jpeg";
    case "xls":
    case "ppt":
    case "doc":
      return "unknown";
    default:
      return "unknown";
  }
}

export type { AdapterInput, ImportAdapter };
