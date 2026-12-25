import { formatBytes } from "./format";
import { formatPages } from "./pdf-pages";

export type Fact = [label: string, value: string];

const number = (value: unknown) => Number(value ?? 0).toLocaleString("en-US");
const pagesOf = (value: unknown) =>
  Array.isArray(value) ? formatPages(value as number[]) : "";

const COUNTS: [key: string, label: string][] = [
  ["sourceCount", "Files joined"],
  ["fileCount", "Files"],
  ["removedPages", "Pages removed"],
  ["insertedPages", "Pages added"],
  ["imageCount", "Images"],
  ["paragraphCount", "Paragraphs"],
  ["sheetCount", "Sheets"],
  ["rowCount", "Rows"],
  ["slideCount", "Slides"],
  ["wordCount", "Words"],
  ["totalChars", "Characters"],
  ["elementCount", "Items added"],
  ["annotationCount", "Marks added"],
  ["signatureCount", "Signatures"],
  ["regionCount", "Areas removed"],
  ["flattenedForms", "Fields flattened"],
  ["flattenedAnnotations", "Comments flattened"],
  ["recoveredPages", "Pages recovered"],
];

const LISTS: [key: string, label: string][] = [
  ["renderedPages", "Pages converted"],
  ["extractedPages", "Pages read"],
  ["processedPages", "Pages read"],
  ["numberedPages", "Pages numbered"],
  ["watermarkedPages", "Pages marked"],
  ["updatedPages", "Pages changed"],
  ["redactedPages", "Pages redacted"],
  ["duplicatedPages", "Pages copied"],
];

/** The headline of a finished run. Every number comes from the result. */
export function pdfHeadline(toolId: string, out: Record<string, unknown>) {
  const before = Number(out.originalSize);
  const after = Number(out.resultSize ?? out.size);
  if (toolId === "pdf_compress" || toolId === "pdf_compress_to_size") {
    if (out.targetMet === false)
      return {
        title: `${formatBytes(after)}`,
        note: `This is the closest it could get to ${formatBytes(Number(out.targetBytes))}.`,
      };
    if (out.keptOriginal || after >= before)
      return {
        title: "Already small",
        note:
          toolId === "pdf_compress"
            ? "No smaller version was found, so you get your original back."
            : "Your file is under that size, so nothing was changed.",
      };
    return {
      title: `${Math.round((1 - after / before) * 100)}% smaller`,
      note: `From ${formatBytes(before)} to ${formatBytes(after)}.`,
    };
  }
  if (toolId === "pdf_compare") {
    const count = new Set(
      ["changedPages", "addedPages", "removedPages"].flatMap(
        (key) => (out[key] as number[] | undefined) ?? [],
      ),
    ).size;
    const pages = `${count} ${count === 1 ? "page" : "pages"}`;
    return count
      ? {
          title: `${pages} differ`.replace("1 page differ", "1 page differs"),
          note: "",
        }
      : {
          title: "No differences found",
          note: "Within what you asked to compare.",
        };
  }
  if (toolId === "pdf_extract_images" && !Number(out.imageCount))
    return { title: "No images found", note: "" };
  if (toolId === "pdf_to_text" && !Number(out.totalChars))
    return {
      title: "No text found",
      note: "This looks like a scan. OCR PDF can read it.",
    };
  return { title: "Done", note: "" };
}

export function pdfFacts(toolId: string, out: Record<string, unknown>): Fact[] {
  const facts: Fact[] = [];
  if (toolId === "pdf_compare") {
    for (const [key, label] of [
      ["textDifferentPages", "Words differ on"],
      ["visuallyDifferentPages", "Looks differ on"],
      ["addedPages", "Only in the new one"],
      ["removedPages", "Only in the original"],
    ] as const) {
      const pages = pagesOf(out[key]);
      if (pages) facts.push([label, `Page ${pages}`]);
    }
    return facts;
  }
  if (out.pageCount && toolId !== "pdf_extract_images")
    facts.push([
      toolId.startsWith("pdf_to_") || toolId === "pdf_split"
        ? "Pages in the PDF"
        : "Pages",
      number(out.pageCount),
    ]);
  for (const [key, label] of COUNTS)
    if (Number(out[key]) > 0) facts.push([label, number(out[key])]);
  for (const [key, label] of LISTS) {
    const pages = pagesOf(out[key]);
    if (pages) facts.push([label, pages]);
  }
  if (toolId === "pdf_ocr" && Number(out.averageConfidence))
    facts.push([
      "OCR confidence",
      `${Math.round(Number(out.averageConfidence))}%`,
    ]);
  if (
    toolId === "pdf_crop" &&
    Array.isArray(out.cropBoxes) &&
    out.cropBoxes[0]
  ) {
    const box = out.cropBoxes[0] as { width: number; height: number };
    facts.push([
      "New size",
      `${Math.round(box.width)} × ${Math.round(box.height)} pt`,
    ]);
  }
  if (toolId === "pdf_resize")
    facts.push([
      "New size",
      `${Math.round(Number(out.width))} × ${Math.round(Number(out.height))} pt`,
    ]);
  if (toolId === "pdf_fill_forms")
    facts.push(["Fields filled", number((out.filledFields as []).length)]);
  if (toolId === "pdf_edit_metadata" && Array.isArray(out.appliedFields))
    facts.push(["Changed", (out.appliedFields as string[]).join(", ")]);
  if (out.algorithm) facts.push(["Encryption", String(out.algorithm)]);
  if (out.rasterized) facts.push(["Pages", "Turned into images"]);
  if (Array.isArray(out.attempts) && out.attempts.length)
    facts.push(["Attempts", number(out.attempts.length)]);
  return facts;
}

export function pdfNotes(out: Record<string, unknown>): string[] {
  return [
    ...(Array.isArray(out.repairs) ? out.repairs.map(String) : []),
    ...(Array.isArray(out.warnings) ? out.warnings.map(String) : []),
    ...(typeof out.warning === "string" ? [out.warning] : []),
  ];
}
