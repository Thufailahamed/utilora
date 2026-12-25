import {
  decodeEntities,
  htmlToMarkdown,
  stripHtmlTags,
} from "@utilora/text-engine";
import {
  markdownToBlocks,
  splitFrontMatter,
  markdownAdapter,
} from "./markup.ts";
import { renderFlow, type FlowOptions } from "./flow.ts";
import {
  baseImportResult,
  projectFeatures,
  type AdapterInput,
  type ImportAdapter,
} from "./common.ts";

function metaContent(html: string, name: string): string | undefined {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const key = tag
      .match(/\b(?:name|property)\s*=\s*["']([^"']+)["']/i)?.[1]
      ?.toLowerCase();
    if (key !== name.toLowerCase()) continue;
    const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1];
    if (content) return decodeEntities(content).trim();
  }
  return undefined;
}

function extractAccent(html: string): string | undefined {
  const styleText = [
    ...[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(
      (m) => m[1] ?? "",
    ),
    ...[...html.matchAll(/\bstyle\s*=\s*["']([^"']*)["']/gi)].map(
      (m) => m[1] ?? "",
    ),
  ].join("\n");
  const accent = styleText.match(
    /--(?:accent|primary|brand)(?:-color)?\s*:\s*(#[0-9a-f]{6}|#[0-9a-f]{3}|rgba?\([^)]+\))/i,
  )?.[1];
  if (accent)
    return accent.startsWith("#") && accent.length === 4
      ? "#" +
          accent
            .slice(1)
            .split("")
            .map((c) => c + c)
            .join("")
      : accent;
  const color = styleText.match(
    /--(?:accent|primary|brand)[^:]*:\s*(#[0-9a-f]{6})/i,
  )?.[1];
  return color;
}

export function htmlAdapter(options: FlowOptions = {}): ImportAdapter {
  return {
    id: "html",
    formats: ["html"],
    convert(input: AdapterInput) {
      const html = new TextDecoder("utf-8", { fatal: false }).decode(
        input.bytes,
      );
      if (html.length > 600_000) throw new Error("HTML document is too large.");
      const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
      const title = titleTag
        ? stripHtmlTags(titleTag, { decodeEntities: true })
        : input.title;
      const author = metaContent(html, "author");
      const licenseUrl =
        html.match(
          /<link\b[^>]*rel=["']license["'][^>]*href=["']([^"']+)["']/i,
        )?.[1] ??
        metaContent(html, "license") ??
        undefined;
      const converted = htmlToMarkdown(html);
      const parsedMarkdown = splitFrontMatter(converted.markdown);
      const parsed = markdownToBlocks(parsedMarkdown.body);
      let blocks = parsed.blocks;
      if (!blocks.length)
        throw new Error(
          "HTML document has no readable headings, paragraphs or lists.",
        );
      const firstIsTitle = blocks.some((block) => block.type === "title");
      if (!firstIsTitle)
        blocks = [{ type: "title", text: title || input.title }, ...blocks];
      const accent = extractAccent(html);
      const project = renderFlow(input.id, blocks, {
        ...options,
        accent: accent ?? options.accent,
      });
      const notices = licenseUrl
        ? [`HTML link rel=license: ${licenseUrl}`]
        : [];
      // Preserve any explicit license meta or Creative Commons link text.
      const licenseMeta = metaContent(html, "license");
      if (licenseMeta) notices.push(`HTML meta license: ${licenseMeta}`);
      const limitations = [
        "HTML content is converted through the safe text pipeline into an editable document flow.",
        "Site navigation, CSS layout, background images and remote assets are not rendered or fetched.",
      ];
      if (converted.warnings.length)
        limitations.push(...converted.warnings.slice(0, 5));
      return baseImportResult(
        input,
        project,
        projectFeatures(project),
        limitations,
        [],
        {
          title,
          author,
          authorEvidence: author ? "HTML meta author" : undefined,
          licenseNotices: notices,
          language:
            html.match(/<html[^>]*\blang=["']([^"']+)["']/i)?.[1] ?? "en",
          pages: project.pages.length,
          embeddedImages: 0,
          omittedImages: 0,
        },
      );
    },
  };
}

export { markdownAdapter };
