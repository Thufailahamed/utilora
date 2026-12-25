import { lengthToPt, mapFont, parseColor } from "../project.ts";
import { renderFlow, type FlowBlock, type FlowOptions } from "./flow.ts";
import {
  baseImportResult,
  projectFeatures,
  type AdapterInput,
  type ImportAdapter,
} from "./common.ts";

function stripTypstComments(source: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  let i = 0;
  while (i < source.length) {
    const char = source[i]!;
    const next = source[i + 1];
    if (inString) {
      out += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      i++;
      continue;
    }
    if (char === '"') {
      inString = true;
      out += char;
      i++;
      continue;
    }
    if (char === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") i++;
      continue;
    }
    if (char === "/" && next === "*") {
      i += 2;
      let depth = 1;
      while (i < source.length && depth > 0) {
        if (source[i] === "/" && source[i + 1] === "*") {
          depth++;
          i += 2;
        } else if (source[i] === "*" && source[i + 1] === "/") {
          depth--;
          i += 2;
        } else i++;
      }
      out += " ";
      continue;
    }
    out += char;
    i++;
  }
  return out;
}

function findMatching(
  source: string,
  openIndex: number,
  open: string,
  close: string,
): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = openIndex; i < source.length; i++) {
    const char = source[i]!;
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === open) depth++;
    else if (char === close) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function splitTopLevel(source: string, separator: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (inString) {
      current += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      current += char;
      continue;
    }
    if ("([{".includes(char)) depth++;
    else if (")]}".includes(char)) depth = Math.max(0, depth - 1);
    if (char === separator && depth === 0) {
      parts.push(current);
      current = "";
    } else current += char;
  }
  if (current.trim()) parts.push(current);
  return parts;
}

function typstString(value: string, vars: Map<string, string>): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith('"') && trimmed.endsWith('"'))
    return trimmed
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\n/g, "\n")
      .replace(/\\\\/g, "\\");
  if (vars.has(trimmed)) return vars.get(trimmed)!;
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) return trimmed;
  if (trimmed.startsWith("[") && trimmed.endsWith("]"))
    return typstInline(trimmed.slice(1, -1), vars);
  // Nested call such as dates-helper(start-date: "...", end-date: "...")
  const call = trimmed.match(/^([A-Za-z0-9_-]+)\s*\(([\s\S]*)\)$/);
  if (call) {
    const args = parseTypstArgs(call[2]!, vars);
    if (args["start-date"] || args["end-date"]) {
      const start = args["start-date"] ?? "";
      const end = args["end-date"] ?? args["start"] ?? "";
      return start && end ? `${start} – ${end}` : start || end;
    }
    return Object.values(args).filter(Boolean).join(" · ");
  }
  if (trimmed.startsWith("(") && trimmed.endsWith(")")) {
    return splitTopLevel(trimmed.slice(1, -1), ",")
      .map((part) => typstString(part, vars))
      .filter(Boolean)
      .join(" · ");
  }
  return "";
}

function parseTypstArgs(
  body: string,
  vars: Map<string, string>,
): Record<string, string> {
  const args: Record<string, string> = {};
  let positional = 0;
  for (const part of splitTopLevel(body, ",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(":");
    if (colon > 0 && /^[A-Za-z0-9_-]+$/.test(trimmed.slice(0, colon).trim())) {
      const key = trimmed.slice(0, colon).trim();
      args[key] = typstString(trimmed.slice(colon + 1), vars);
    } else if (trimmed.startsWith("[")) {
      args[`content${positional || ""}`] = typstString(trimmed, vars);
      positional++;
    } else {
      const value = typstString(trimmed, vars);
      if (value) args[`arg${positional}`] = value;
      positional++;
    }
  }
  return args;
}

function typstInline(raw: string, vars: Map<string, string>): string {
  let text = raw;
  // Replace simple #link("url")[label] and content wrappers.
  text = text.replace(
    /#link\(\s*"([^"]*)"\s*\)\[([^\]]*)\]/g,
    (_match, url: string, label: string) =>
      `${label}${label && url ? ` (${url})` : url}`,
  );
  text = text.replace(
    /#(?:strong|emph|text|smallcaps|underline)\b(?:\([^)]*\))?\[([^\]]*)\]/g,
    "$1",
  );
  text = text.replace(/#(?:text|strong|emph|link)\([^)]*\)/g, "");
  text = text.replace(/#(?:h|v)\([^)]*\)/g, " ");
  text = text.replace(/#sym\.[A-Za-z0-9_.]+/g, (match) => {
    if (/dot\.c|bullet/.test(match)) return "•";
    if (/arrow\.r/.test(match)) return "→";
    if (/dash\./.test(match)) return "–";
    return "";
  });
  text = text.replace(/\$([^$]+)\$/g, (_match, math: string) =>
    math.replace(/[\\{}]/g, ""),
  );
  text = text.replace(/\*([^*\n]+)\*/g, "$1");
  text = text.replace(/_([^_\n]+)_/g, "$1");
  text = text.replace(/`([^`]+)`/g, "$1");
  text = text.replace(/\\([\\#_*\-\[\]()])/g, "$1");
  text = text.replace(/<[^>\n]+>/g, "");
  text = text.replace(
    /@([A-Za-z0-9_-]+)/g,
    (match, key: string) => vars.get(key) ?? match,
  );
  return text.replace(/[ \t]+/g, " ").trim();
}

function parseTypstPaper(
  source: string,
): { width: number; height: number } | null {
  const paper = source.match(/paper\s*:\s*"([^"]+)"/)?.[1]?.toLowerCase();
  if (paper === "us-letter" || paper === "letter")
    return { width: 612, height: 792 };
  if (paper === "a4") return { width: 595, height: 842 };
  if (paper === "a5") return { width: 420, height: 595 };
  if (paper === "presentation-16-9" || paper === "16-9")
    return { width: 960, height: 540 };
  const width = source.match(/width\s*:\s*([\d.]+\s*(?:pt|cm|mm|in))/)?.[1];
  const height = source.match(/height\s*:\s*([\d.]+\s*(?:pt|cm|mm|in))/)?.[1];
  if (width && height) {
    const w = lengthToPt(width, 595);
    const h = lengthToPt(height, 842);
    if (w >= 100 && h >= 100)
      return { width: Math.min(4096, w), height: Math.min(4096, h) };
  }
  return null;
}

function parseTypstDocument(source: string, titleHint: string) {
  const clean = stripTypstComments(source);
  const vars = new Map<string, string>();
  for (const match of clean.matchAll(
    /#let\s+([A-Za-z0-9_-]+)\s*=\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g,
  )) {
    const key = match[1]!;
    const value = match[2]!.slice(1, -1).replace(/\\"/g, '"');
    vars.set(key, value);
  }
  const config: Record<string, string> = {};
  const showMatch = clean.match(/#show:\s*[A-Za-z0-9_.-]+\.with\s*\(/);
  let body = clean;
  if (showMatch) {
    const open = clean.indexOf("(", showMatch.index!);
    const close = findMatching(clean, open, "(", ")");
    if (close > open) {
      Object.assign(config, parseTypstArgs(clean.slice(open + 1, close), vars));
      body = clean.slice(0, showMatch.index!) + clean.slice(close + 1);
    }
  }
  // Remove module-level declarations and settings before content parsing.
  body = body
    .replace(/^#(?:import|include|set|let|show)\b[^\n]*$/gm, "")
    .replace(/#(?:pagebreak|colbreak)\(\)/g, "\n\n");
  const titleVars = [
    vars.get("name"),
    vars.get("title"),
    config.author,
    config.title,
    config.name,
  ].filter(Boolean);
  const contactValues = [
    vars.get("location") ?? config.location ?? "",
    vars.get("email") ?? config.email ?? "",
    vars.get("phone") ?? config.phone ?? "",
    vars.get("website") ??
      vars.get("personal-site") ??
      config.website ??
      config["personal-site"] ??
      "",
    vars.get("github") ?? config.github ?? "",
    vars.get("linkedin") ?? config.linkedin ?? "",
    vars.get("orcid") ?? config.orcid ?? "",
  ]
    .map((value) => typstString(value, vars))
    .filter(Boolean);
  const blocks: FlowBlock[] = [];
  let title = titleVars[0] ?? "";
  const subtitle = titleVars.length > 1 ? titleVars.slice(1).join(" · ") : "";
  // Strip leading front-matter variable declarations from body.
  const content = body.replace(/#let\s+[A-Za-z0-9_-]+\s*=\s*[\s\S]*?\n/g, "");

  const lines = content.split(/\r?\n/);
  let index = 0;
  let paragraph: string[] = [];
  let listItems: string[] = [];
  let listOrdered = false;
  let helperCalls = 0;
  let imagesOmitted = 0;
  const flushParagraph = () => {
    const text = typstInline(paragraph.join(" "), vars);
    if (text) blocks.push({ type: "paragraph", text });
    paragraph = [];
  };
  const flushList = () => {
    if (listItems.length)
      blocks.push({ type: "list", items: listItems, ordered: listOrdered });
    listItems = [];
    listOrdered = false;
  };
  const addHelperCall = (name: string, bodyArgs: string) => {
    helperCalls++;
    const args = parseTypstArgs(bodyArgs, vars);
    const values = Object.entries(args)
      .filter(([, value]) => value && value.trim())
      .map(([key, value]) => ({ key, value: value.trim() }));
    if (!values.length) return;
    // Render semantic fields in a readable order.
    const priority = [
      "title",
      "position",
      "role",
      "degree",
      "name",
      "company",
      "organization",
      "institution",
      "issuer",
      "school",
      "activity",
      "project",
      "dates",
      "date",
      "start-date",
      "end-date",
      "location",
      "gpa",
      "score",
      "url",
      "website",
      "description",
      "summary",
    ];
    const ordered: string[] = [];
    const used = new Set<string>();
    for (const key of priority) {
      const found = values.find((item) => item.key === key);
      if (found && !used.has(found.value)) {
        ordered.push(found.value);
        used.add(found.value);
      }
    }
    for (const item of values)
      if (!used.has(item.value)) ordered.push(item.value);
    blocks.push({ type: "paragraph", text: ordered.join("  ·  ") });
  };

  while (index < lines.length) {
    const rawLine = lines[index]!;
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      flushList();
      flushParagraph();
      index++;
      continue;
    }
    const heading = line.match(/^\s*(={1,4})\s+(.+?)\s*=*\s*$/);
    if (heading) {
      flushList();
      flushParagraph();
      const level = heading[1]!.length;
      const text = typstInline(heading[2]!, vars);
      if (text) {
        if (level === 1 && !title && blocks.length === 0) title = text;
        else blocks.push({ type: "heading", text, level: Math.min(4, level) });
      }
      index++;
      continue;
    }
    const bullet = line.match(/^\s*([-+])\s+(.+)$/);
    if (bullet) {
      flushParagraph();
      if (bullet[1] === "+") listOrdered = true;
      listItems.push(typstInline(bullet[2]!, vars));
      index++;
      continue;
    }
    // Function call that spans one or more lines.
    const callMatch = rawLine.match(/^\s*#([A-Za-z][A-Za-z0-9_-]*)\(/);
    if (callMatch) {
      const start = rawLine.indexOf("(", rawLine.indexOf("#" + callMatch[1]!));
      // Reconstruct from the current line onward until balanced.
      let combined = rawLine;
      let nextIndex = index + 1;
      const openRel = start;
      let close = findMatching(combined, openRel, "(", ")");
      while (close < 0 && nextIndex < lines.length) {
        combined += "\n" + lines[nextIndex]!;
        nextIndex++;
        close = findMatching(combined, openRel, "(", ")");
      }
      if (close > 0) {
        flushList();
        flushParagraph();
        const name = callMatch[1]!;
        const argsBody = combined.slice(openRel + 1, close);
        addHelperCall(name, argsBody);
        index = nextIndex;
        continue;
      }
    }
    if (/^#(?:figure|image)\(/.test(line.trim())) {
      imagesOmitted++;
      index++;
      continue;
    }
    if (/^#(?:table|grid)\(/.test(line.trim())) {
      blocks.push({
        type: "paragraph",
        text: typstInline(line.replace(/^#/, ""), vars),
        small: true,
      });
      index++;
      continue;
    }
    // Plain text paragraph line.
    if (/^\s*#(?:import|set|let|show)\b/.test(line)) {
      index++;
      continue;
    }
    const text = typstInline(line.trim().replace(/^#/, ""), vars);
    if (text) paragraph.push(text);
    index++;
  }
  flushList();
  flushParagraph();
  if (!title) {
    const firstHeading = blocks.find((block) => block.type === "heading");
    if (firstHeading && firstHeading.type === "heading") {
      title = firstHeading.text;
      blocks.splice(blocks.indexOf(firstHeading), 1);
    }
  }
  const allBlocks: FlowBlock[] = [
    {
      type: "title",
      text: title || "Untitled template",
      subtitle: subtitle || undefined,
    },
  ];
  if (contactValues.length)
    allBlocks.push({ type: "contact", text: contactValues.join("  ·  ") });
  allBlocks.push(...blocks);
  const accentRaw =
    config["accent-color"] ??
    config.accent ??
    vars.get("accent") ??
    [...clean.matchAll(/#let\s+accent\s*=\s*rgb\(\s*"([^"]+)"/g)][0]?.[1];
  const accent = parseColor(accentRaw, "#181818") ?? "#181818";
  const font = mapFont(config.font ?? vars.get("font"), "Arial");
  const page =
    parseTypstPaper(clean) ??
    (/slide|presentation|deck|poster/i.test(titleHint)
      ? { width: 960, height: 540 }
      : { width: 595, height: 842 });
  return {
    blocks: allBlocks,
    accent,
    font,
    page,
    helperCalls,
    imagesOmitted,
  };
}

export function typstAdapter(options: FlowOptions = {}): ImportAdapter {
  return {
    id: "typst",
    formats: ["typ"],
    convert(input: AdapterInput) {
      const source = new TextDecoder("utf-8", { fatal: false }).decode(
        input.bytes,
      );
      if (source.length > 500_000)
        throw new Error("Typst source is too large.");
      if (!source.trim()) throw new Error("Typst source is empty.");
      let parsed: ReturnType<typeof parseTypstDocument>;
      try {
        parsed = parseTypstDocument(source, `${input.title} ${input.filename}`);
      } catch (error) {
        throw new Error(
          `Typst content could not be reconstructed: ${error instanceof Error ? error.message : "parse error"}`,
        );
      }
      const contentBlocks = parsed.blocks.filter(
        (block) => block.type !== "title" || block.text.trim().length > 0,
      );
      const hasContent = contentBlocks.some(
        (block) =>
          block.type === "paragraph" ||
          block.type === "list" ||
          block.type === "heading",
      );
      if (!hasContent)
        throw new Error(
          "Typst template does not contain extractable content in its sample entrypoint.",
        );
      const project = renderFlow(input.id, parsed.blocks, {
        ...options,
        width: parsed.page.width,
        height: parsed.page.height,
        font: parsed.font,
        titleFont: mapFont(parsed.font, "Arial"),
        accent: parsed.accent,
      });
      const detectedLimitations = [
        "The Typst compiler and layout engine were not run; sample content, headings, lists and named template fields were reconstructed into editable Utilora layers.",
        "Custom Typst functions, positioning, gradients, diagrams, math typesetting and exact fonts are not preserved.",
      ];
      if (parsed.imagesOmitted)
        detectedLimitations.push("Typst figures or images were omitted.");
      if (parsed.helperCalls)
        detectedLimitations.push(
          `${parsed.helperCalls} Typst helper call(s) were flattened into editable text entries.`,
        );
      return baseImportResult(
        input,
        project,
        projectFeatures(project),
        detectedLimitations,
        [],
        {
          title:
            parsed.blocks[0]?.type === "title"
              ? parsed.blocks[0].text
              : input.title,
          author: undefined,
          licenseNotices: [],
          language: "en",
          pages: project.pages.length,
          embeddedImages: 0,
          omittedImages: parsed.imagesOmitted,
          originalPageSize: parsed.page,
        },
      );
    },
  };
}
