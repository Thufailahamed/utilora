/** PDF tools by task. The page keeps only ids the registry has published. */
export const PDF_GROUPS = [
  {
    id: "organize",
    title: "Organize",
    description: "Put pages in the right order, the right way up.",
    toolIds: [
      "pdf_merge",
      "pdf_split",
      "pdf_organize",
      "pdf_page_extractor",
      "pdf_delete_pages",
      "pdf_reorder_pages",
      "pdf_page_rotator",
      "pdf_reverse_pages",
      "pdf_duplicate_pages",
      "pdf_insert_pages",
      "pdf_crop",
      "pdf_resize",
    ],
  },
  {
    id: "convert-from-pdf",
    title: "Convert from PDF",
    description: "Images, text, or a rebuilt Word, Excel or PowerPoint file.",
    toolIds: [
      "pdf_to_word",
      "pdf_to_excel",
      "pdf_to_powerpoint",
      "pdf_to_jpg",
      "pdf_to_png",
      "pdf_to_webp",
      "pdf_to_text",
      "pdf_extract_images",
      "pdf_ocr",
    ],
  },
  {
    id: "convert-to-pdf",
    title: "Convert to PDF",
    description: "Photos, scans, text and HTML become clean pages.",
    toolIds: [
      "pdf_images_to_pdf",
      "pdf_jpg_to_pdf",
      "pdf_png_to_pdf",
      "pdf_webp_to_pdf",
      "pdf_tiff_to_pdf",
      "pdf_svg_to_pdf",
      "pdf_text_to_pdf",
      "pdf_html_to_pdf",
    ],
  },
  {
    id: "edit",
    title: "Edit and sign",
    description: "Add what is missing: text, numbers, notes, a signature.",
    toolIds: [
      "pdf_edit",
      "pdf_sign",
      "pdf_fill_forms",
      "pdf_annotate",
      "pdf_add_page_numbers",
      "pdf_add_watermark",
      "pdf_add_header_footer",
      "pdf_flatten",
      "pdf_edit_metadata",
    ],
  },
  {
    id: "optimize",
    title: "Make smaller",
    description: "Lighter files, with the real size shown.",
    toolIds: ["pdf_compress", "pdf_compress_to_size"],
  },
  {
    id: "protect",
    title: "Protect",
    description: "Lock it, unlock it, or remove what others must not read.",
    toolIds: ["pdf_protect", "pdf_unlock", "pdf_redact"],
  },
  {
    id: "inspect",
    title: "Check and repair",
    description: "See what is inside, fix damage, compare two versions.",
    toolIds: [
      "pdf_inspector",
      "pdf_page_previewer",
      "pdf_repair",
      "pdf_compare",
    ],
  },
] as const;

/** Tool facts the PDF page sends to the browser. */
export type PdfToolSummary = {
  id: string;
  name: string;
  slug: string;
  description: string;
  search: string;
};
export type PdfToolGroup = {
  id: string;
  title: string;
  description: string;
  tools: PdfToolSummary[];
};

export function filterPdfGroups(groups: PdfToolGroup[], query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return groups;
  return groups.flatMap((group) => {
    const tools = group.tools.filter((tool) =>
      words.every((word) => tool.search.includes(word)),
    );
    return tools.length ? [{ ...group, tools }] : [];
  });
}
