import { decodeEntities, stripHtmlTags } from "@utilora/text-engine";
import { renderFlow, type FlowBlock, type FlowOptions } from "./flow.ts";
import {
  baseImportResult,
  projectFeatures,
  type AdapterInput,
  type ImportAdapter,
} from "./common.ts";

function inlineMarkdown(raw: string): string {
  let text = raw;
  text = text.replace(/`([^`]+)`/g, "$1");
  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, "[Image: $1]");
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, "$1 ($2)");
  text = text.replace(/\*\*([^*]+)\*\*/g, "$1");
  text = text.replace(/__([^_]+)__/g, "$1");
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1$2");
  text = text.replace(/(^|[\s(])_([^_\n]+)_/g, "$1$2");
  text = text.replace(/~~([^~]+)~~/g, "$1");
  text = text.replace(/<br\s*\/?>/gi, "\n");
  text = stripHtmlTags(text, { decodeEntities: true });
  text = decodeEntities(text);
  return text.replace(/[ \t]+/g, " ").trim();
}

export type ParsedFrontMatter = {
  title?: string;
  author?: string;
  description?: string;
  license?: string;
  language?: string;
  body: string;
};

export function splitFrontMatter(source: string): ParsedFrontMatter {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { body: source };
  const fields: Record<string, string> = {};
  for (const line of match[1]!.split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (kv)
      fields[kv[1]!.toLowerCase()] = kv[2]!.trim().replace(/^['"]|['"]$/g, "");
  }
  return {
    title: fields.title,
    author: fields.author,
    description: fields.description,
    license: fields.license,
    language: fields.language,
    body: source.slice(match[0].length),
  };
}

export function markdownToBlocks(source: string): {
  blocks: FlowBlock[];
  headings: string[];
} {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: FlowBlock[] = [];
  const headings: string[] = [];
  let i = 0;
  const isBlockStart = (line: string) =>
    /^\s{0,3}#{1,6}\s+/.test(line) ||
    /^\s{0,3}([-*+]|\d+[.)])\s+/.test(line) ||
    /^\s{0,3}>\s?/.test(line) ||
    /^\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/.test(line) ||
    /^\s*```/.test(line);
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (/^\s*```/.test(line)) {
      i += 1;
      const code: string[] = [];
      while (i < lines.length && !/^\s*```/.test(lines[i]!)) {
        code.push(lines[i]!);
        i += 1;
      }
      i += 1;
      if (code.join("\n").trim()) {
        blocks.push({ type: "paragraph", text: code.join("\n"), small: true });
      }
      continue;
    }
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading) {
      const level = heading[1]!.length;
      const text = inlineMarkdown(heading[2]!);
      if (text) {
        headings.push(text);
        if (blocks.length === 0 && level === 1)
          blocks.push({ type: "title", text });
        else blocks.push({ type: "heading", text, level: Math.min(4, level) });
      }
      i += 1;
      continue;
    }
    if (/^\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push({ type: "rule" });
      i += 1;
      continue;
    }
    if (/^\s{0,3}>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i]!)) {
        quote.push(lines[i]!.replace(/^\s{0,3}>\s?/, ""));
        i += 1;
      }
      const text = inlineMarkdown(quote.join(" "));
      if (text) blocks.push({ type: "quote", text });
      continue;
    }
    if (/^\s{0,3}([-*+]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s{0,3}\d+[.)]\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length) {
        const listMatch = lines[i]!.match(/^\s{0,3}(?:[-*+]|\d+[.)])\s+(.*)$/);
        if (listMatch) {
          items.push(inlineMarkdown(listMatch[1]!));
          i += 1;
        } else if (lines[i]!.trim() && /^\s{2,}/.test(lines[i]!)) {
          items[items.length - 1] =
            (items[items.length - 1] ?? "") +
            " " +
            inlineMarkdown(lines[i]!.trim());
          i += 1;
        } else break;
      }
      blocks.push({ type: "list", items: items.filter(Boolean), ordered });
      continue;
    }
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{2,}/.test(lines[i + 1]!)
    ) {
      const split = (value: string) =>
        value
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((cell) => inlineMarkdown(cell.trim()));
      const rows: string[][] = [split(line)];
      i += 2;
      while (i < lines.length && lines[i]!.includes("|") && lines[i]!.trim()) {
        rows.push(split(lines[i]!));
        i += 1;
      }
      blocks.push({ type: "table", rows });
      continue;
    }
    // Paragraph: collect until blank line or another block.
    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() &&
      (paragraph.length === 0 || !isBlockStart(lines[i]!))
    ) {
      paragraph.push(lines[i]!);
      i += 1;
    }
    const text = paragraph
      .map((entry, index) => {
        const hardBreak = / {2,}$/.test(entry) || /\\$/.test(entry);
        const clean = inlineMarkdown(entry.replace(/\\$/, ""));
        return clean + (hardBreak && index < paragraph.length - 1 ? "\n" : "");
      })
      .join(" ")
      .replace(/[ \t]+\n/g, "\n")
      .trim();
    if (text) blocks.push({ type: "paragraph", text });
  }
  return { blocks, headings };
}

export function markdownAdapter(
  options: FlowOptions & { style?: string } = {},
): ImportAdapter {
  return {
    id: "markdown",
    formats: ["md"],
    convert(input: AdapterInput) {
      const raw = new TextDecoder("utf-8", { fatal: false }).decode(
        input.bytes,
      );
      if (raw.length > 400_000)
        throw new Error("Markdown document is too large.");
      const front = splitFrontMatter(raw);
      const parsed = markdownToBlocks(front.body);
      let blocks = parsed.blocks;
      if (front.title && !blocks.some((b) => b.type === "title")) {
        blocks = [{ type: "title", text: front.title }, ...blocks];
      }
      if (front.author) {
        const titleIndex = blocks.findIndex((b) => b.type === "title");
        const contact: FlowBlock = { type: "contact", text: front.author };
        if (titleIndex >= 0) blocks.splice(titleIndex + 1, 0, contact);
        else blocks.unshift(contact);
      }
      if (
        !blocks.some(
          (b) =>
            b.type === "title" ||
            b.type === "heading" ||
            b.type === "paragraph",
        )
      )
        throw new Error("Markdown document contains no convertible content.");
      const project = renderFlow(input.id, blocks, options);
      const notices: string[] = [];
      if (front.license) notices.push(`front matter license: ${front.license}`);
      return baseImportResult(
        input,
        project,
        projectFeatures(project),
        [
          "Markdown headings, paragraphs, lists and tables are converted into editable text and shape layers.",
          "Theme CSS, remote images and custom HTML layouts are not rendered or fetched.",
        ],
        [],
        {
          title: front.title ?? parsed.headings[0] ?? input.title,
          author: front.author,
          authorEvidence: front.author
            ? "Markdown front matter author"
            : undefined,
          licenseNotices: notices,
          language: front.language ?? "en",
          pages: project.pages.length,
          embeddedImages: 0,
          omittedImages: 0,
        },
      );
    },
  };
}
