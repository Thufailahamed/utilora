import { renderFlow, type FlowBlock, type FlowOptions } from "./flow.ts";
import {
  baseImportResult,
  projectFeatures,
  type AdapterInput,
  type ImportAdapter,
} from "./common.ts";

function stripComments(source: string): string {
  return source
    .split(/\r?\n/)
    .map((line) => {
      let out = "";
      for (let i = 0; i < line.length; i++) {
        if (line[i] === "%" && line[i - 1] !== "\\") break;
        out += line[i];
      }
      return out;
    })
    .join("\n");
}

function readBalancedGroup(
  source: string,
  start: number,
): { content: string; end: number } | null {
  let index = start;
  while (index < source.length && /\s/.test(source[index]!)) index++;
  if (source[index] !== "{") return null;
  let depth = 0;
  let content = "";
  for (let i = index; i < source.length; i++) {
    const char = source[i]!;
    if (char === "\\" && i + 1 < source.length) {
      content += char + source[i + 1];
      i++;
      continue;
    }
    if (char === "{") {
      depth++;
      if (depth === 1) continue;
    }
    if (char === "}") {
      depth--;
      if (depth === 0) return { content, end: i + 1 };
    }
    content += char;
  }
  return null;
}

function readOptionalArg(
  source: string,
  start: number,
): { content: string; end: number } | null {
  let index = start;
  while (index < source.length && /\s/.test(source[index]!)) index++;
  if (source[index] !== "[") return null;
  let depth = 0;
  let content = "";
  for (let i = index; i < source.length; i++) {
    const char = source[i]!;
    if (char === "[") {
      depth++;
      if (depth === 1) continue;
    }
    if (char === "]") {
      depth--;
      if (depth === 0) return { content, end: i + 1 };
    }
    content += char;
  }
  return null;
}

function inlineLatex(raw: string, depth = 0): string {
  if (depth > 20) return "";
  let out = "";
  let i = 0;
  const source = raw;
  while (i < source.length) {
    const char = source[i]!;
    if (char === "\\") {
      i++;
      if (i >= source.length) break;
      const next = source[i]!;
      if (!/[A-Za-z]/.test(next)) {
        i++;
        if (next === "\\") out += "\n";
        else if (
          next === "&" ||
          next === "%" ||
          next === "$" ||
          next === "#" ||
          next === "_" ||
          next === "{" ||
          next === "}"
        )
          out += next;
        else if (
          next === "," ||
          next === ";" ||
          next === ":" ||
          next === " " ||
          next === "!"
        )
          out += next === "!" ? "" : " ";
        else if (next === "-") {
          if (source[i] === "-") {
            out += "—";
            i++;
          } else out += "–";
        } else out += next;
        continue;
      }
      let name = "";
      while (i < source.length && /[A-Za-z@]/.test(source[i]!))
        name += source[i++];
      // Optional and required arguments.
      let optional: string | null = null;
      const group: string | null = null;
      const second: string | null = null;
      const consumeOptional = () => {
        const opt = readOptionalArg(source, i);
        if (opt) {
          optional = opt.content;
          i = opt.end;
          return true;
        }
        return false;
      };
      const consumeGroup = () => {
        const g = readBalancedGroup(source, i);
        if (g) {
          i = g.end;
          return g.content;
        }
        return null;
      };
      switch (name) {
        case "href": {
          const url = consumeGroup();
          const label = consumeGroup();
          out += `${inlineLatex(label ?? url ?? "", depth + 1)}${url ? ` (${url})` : ""}`;
          break;
        }
        case "url":
        case "email":
        case "homepage": {
          const value = consumeGroup();
          out += value ?? "";
          break;
        }
        case "textcolor": {
          consumeGroup();
          const value = consumeGroup();
          out += inlineLatex(value ?? "", depth + 1);
          break;
        }
        case "textcolor2": {
          consumeGroup();
          consumeGroup();
          const value = consumeGroup();
          out += inlineLatex(value ?? "", depth + 1);
          break;
        }
        case "colorbox": {
          consumeGroup();
          const value = consumeGroup();
          out += inlineLatex(value ?? "", depth + 1);
          break;
        }
        case "fcolorbox": {
          consumeGroup();
          consumeGroup();
          const value = consumeGroup();
          out += inlineLatex(value ?? "", depth + 1);
          break;
        }
        case "linkedin": {
          consumeOptional();
          const url = consumeGroup();
          out += url ?? "";
          break;
        }
        case "color":
          consumeGroup();
          break;
        case "vspace":
        case "hspace":
        case "vspace*":
        case "hspace*":
        case "setlength":
        case "addtolength":
        case "fontsize":
        case "linespread":
        case "usepackage":
        case "documentclass":
        case "definecolor":
        case "geometry":
        case "setmainfont":
        case "setsansfont":
        case "setmonofont":
        case "renewcommand":
        case "newcommand":
        case "providecommand":
        case "pagestyle":
        case "thispagestyle":
        case "pagenumbering":
        case "bibliographystyle":
        case "bibliography":
        case "includegraphics":
          consumeOptional();
          consumeGroup();
          while (consumeOptional()) {
            // skip extra optional args
          }
          break;
        case "begin":
        case "end": {
          consumeGroup();
          out += " ";
          break;
        }
        case "item":
          out += " ";
          break;
        case "par":
        case "newline":
        case "linebreak":
          out += "\n";
          break;
        case "quad":
        case "qquad":
          out += "   ";
          break;
        case "hfill":
        case "newpage":
        case "clearpage":
        case "pagebreak":
          out += name === "hfill" ? "   " : "\n";
          break;
        case "LaTeX":
          out += "LaTeX";
          break;
        case "TeX":
          out += "TeX";
          break;
        case "faIcon":
        case "faPhone":
        case "faEnvelope":
        case "faMapMarkerAlt":
        case "faGlobe":
        case "faLinkedin":
        case "faGithub":
          consumeOptional();
          consumeGroup();
          break;
        case "makebox":
        case "raisebox":
        case "parbox": {
          consumeOptional();
          const skip = consumeGroup();
          consumeOptional();
          const content = consumeGroup();
          if (name === "makebox") out += inlineLatex(skip ?? "", depth + 1);
          else out += inlineLatex(content ?? skip ?? "", depth + 1);
          break;
        }
        default: {
          // Text styling and unknown commands: keep the group content, drop the command.
          consumeOptional();
          const first = consumeGroup();
          if (first !== null) {
            out += inlineLatex(first, depth + 1);
            // Some resume macros take two arguments; keep the second as well.
            const secondGroup = readBalancedGroup(source, i);
            if (
              secondGroup &&
              /^(?:resume|text|bf|it|emph|texttt|small|large|Large|huge|Huge|section|subsection)/i.test(
                name,
              )
            ) {
              i = secondGroup.end;
              out += " " + inlineLatex(secondGroup.content, depth + 1);
            }
          } else if (name === " " || name === "\\") out += " ";
          break;
        }
      }
      void optional;
      void group;
      void second;
      continue;
    }
    if (char === "{") {
      const group = readBalancedGroup(source, i);
      if (group) {
        out += inlineLatex(group.content, depth + 1);
        i = group.end;
        continue;
      }
    }
    if (char === "}") {
      i++;
      continue;
    }
    if (char === "$") {
      if (source[i + 1] === "$") {
        const end = source.indexOf("$$", i + 2);
        if (end > i) {
          out += inlineLatex(source.slice(i + 2, end), depth + 1);
          i = end + 2;
          continue;
        }
      }
      const end = source.indexOf("$", i + 1);
      if (end > i && !source.slice(i + 1, end).includes("\n")) {
        out += inlineLatex(source.slice(i + 1, end), depth + 1);
        i = end + 1;
        continue;
      }
    }
    if (char === "~") {
      out += " ";
      i++;
      continue;
    }
    if (char === "&") {
      out += "   ";
      i++;
      continue;
    }
    out += char;
    i++;
  }
  return out
    .replace(/---/g, "—")
    .replace(/--/g, "–")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractCommandArg(
  source: string,
  command: string,
): string | undefined {
  const regex = new RegExp(`\\\\${command}\\*?\\s*\\{`, "g");
  const match = regex.exec(source);
  if (!match) return undefined;
  const group = readBalancedGroup(source, match.index + match[0].length - 1);
  return group ? inlineLatex(group.content) : undefined;
}

function replaceStructuralCommands(
  source: string,
  tables: string[][][],
): string {
  let out = source;
  // Convert tabular environments into table placeholders before stripping.
  out = out.replace(
    /\\begin\{tabular\*?\}(?:\{[^}]*\})?([\s\S]*?)\\end\{tabular\*?\}/g,
    (_match, body: string) => {
      const rows: string[][] = [];
      for (const rawRow of body.split(/\\\\/)) {
        const cleanRow = rawRow
          .replace(/\\(?:hline|toprule|midrule|bottomrule|cline\{[^}]*\})/g, "")
          .trim();
        if (!cleanRow) continue;
        const cells = cleanRow
          .split("&")
          .map((cell) => inlineLatex(cell.trim()));
        if (cells.some(Boolean)) rows.push(cells);
      }
      const index = tables.push(rows) - 1;
      return `\n@@TABLE${index}@@\n`;
    },
  );
  // Resume and CV helper macros from popular templates.
  for (const command of ["resumeSubheading", "cvevent"]) {
    out = out.replace(new RegExp(`\\\\${command}\\*?\\s*\\{`, "g"), () => {
      // handled below with balanced parsing
      return `\\${command}{`;
    });
  }
  const parseMultiArg = (
    command: string,
    count: number,
    render: (args: string[]) => string,
  ) => {
    let result = "";
    let index = 0;
    const token = `\\${command}`;
    while (index < out.length) {
      const found = out.indexOf(token, index);
      if (found < 0) {
        result += out.slice(index);
        break;
      }
      result += out.slice(index, found);
      let cursor = found + token.length;
      if (out[cursor] === "*") cursor++;
      const args: string[] = [];
      while (args.length < count) {
        const group = readBalancedGroup(out, cursor);
        if (!group) break;
        args.push(group.content);
        cursor = group.end;
      }
      if (args.length === count) result += render(args);
      else result += out.slice(found, cursor);
      index = cursor;
    }
    out = result;
  };
  parseMultiArg("resumeSubheading", 4, (args) => {
    const [title, dates, org, location] = args.map((arg) => inlineLatex(arg));
    return `\n@@ENTRY@@${[title, org, dates, location].filter(Boolean).join("  ·  ")}\n`;
  });
  parseMultiArg(
    "resumeSubSubheading",
    2,
    (args) =>
      `\n@@ENTRY@@${args
        .map((a) => inlineLatex(a))
        .filter(Boolean)
        .join("  ·  ")}\n`,
  );
  parseMultiArg(
    "resumeProjectHeading",
    2,
    (args) =>
      `\n@@ENTRY@@${args
        .map((a) => inlineLatex(a))
        .filter(Boolean)
        .join("  ·  ")}\n`,
  );
  parseMultiArg(
    "resumeItem",
    1,
    (args) => `\n@@LI@@${inlineLatex(args[0]!)}\n`,
  );
  parseMultiArg(
    "cvevent",
    4,
    (args) =>
      `\n@@ENTRY@@${args
        .map((a) => inlineLatex(a))
        .filter(Boolean)
        .join("  ·  ")}\n`,
  );
  parseMultiArg(
    "cvitem",
    2,
    (args) => `\n@@LI@@${inlineLatex(args[0]!)}: ${inlineLatex(args[1]!)}\n`,
  );
  // Remove list/environment scaffolding macros.
  out = out.replace(
    /\\(?:resumeSubHeadingListStart|resumeSubHeadingListEnd|resumeItemListStart|resumeItemListEnd|resumeSubHeadingListStart|resumeListStart|resumeListEnd)\b/g,
    "",
  );
  for (const [command, marker] of [
    ["section", "@@H1@@"],
    ["subsection", "@@H2@@"],
    ["subsubsection", "@@H3@@"],
    ["paragraph", "@@H3@@"],
  ] as const) {
    let result = "";
    const regex = new RegExp(
      `\\\\${command}\\*?(?:\\[[^\\]]*\\])?\\s*\\{`,
      "g",
    );
    let match: RegExpExecArray | null;
    let cursor = 0;
    const pieces: string[] = [];
    while ((match = regex.exec(out))) {
      pieces.push(out.slice(cursor, match.index));
      const group = readBalancedGroup(out, match.index + match[0].length - 1);
      if (group) {
        pieces.push(`\n${marker}${inlineLatex(group.content)}\n`);
        cursor = group.end;
        regex.lastIndex = group.end;
      } else {
        pieces.push(match[0]);
        cursor = match.index + match[0].length;
      }
    }
    pieces.push(out.slice(cursor));
    result = pieces.join("");
    out = result;
  }
  out = out.replace(/\\item\b(?:\s*\[[^\]]*\])?/g, "\n@@LI@@");
  out = out.replace(
    /\\(?:begin|end)\{(?:itemize|enumerate|description|center|flushleft|flushright|quote|quotation|minipage|multicols|document)\}(?:\{[^}]*\})?/g,
    "\n",
  );
  out = out.replace(
    /\\(?:small|footnotesize|scriptsize|tiny|normalsize|large|Large|LARGE|huge|Huge|bfseries|itshape|mdseries|upshape|centering|raggedright|raggedleft|noindent|indent|selectfont)\b/g,
    "",
  );
  return out;
}

function parseLatexBlocks(source: string, tables: string[][][]): FlowBlock[] {
  const blocks: FlowBlock[] = [];
  const lines = source.split(/\r?\n/);
  let paragraph: string[] = [];
  let listItems: string[] = [];
  let pendingTable: number | null = null;
  const flushParagraph = () => {
    const text = inlineLatex(paragraph.join(" "));
    if (text) blocks.push({ type: "paragraph", text });
    paragraph = [];
  };
  const flushList = () => {
    if (listItems.length) blocks.push({ type: "list", items: listItems });
    listItems = [];
  };
  const flushTable = () => {
    if (pendingTable !== null) {
      const rows = tables[pendingTable];
      if (rows?.length) blocks.push({ type: "table", rows });
      pendingTable = null;
    }
  };
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      flushParagraph();
      flushTable();
      continue;
    }
    const tableMatch = line.match(/^@@TABLE(\d+)@@$/);
    if (tableMatch) {
      flushList();
      flushParagraph();
      flushTable();
      pendingTable = Number(tableMatch[1]);
      continue;
    }
    if (
      line.startsWith("@@H1@@") ||
      line.startsWith("@@H2@@") ||
      line.startsWith("@@H3@@")
    ) {
      flushList();
      flushParagraph();
      flushTable();
      const level = Number(line[4]) as 1 | 2 | 3;
      blocks.push({ type: "heading", text: line.slice(6).trim(), level });
      continue;
    }
    if (line.startsWith("@@LI@@")) {
      flushParagraph();
      flushTable();
      listItems.push(line.slice(6).trim());
      continue;
    }
    if (line.startsWith("@@ENTRY@@")) {
      flushList();
      flushParagraph();
      flushTable();
      paragraph.push(line.slice(9).trim());
      continue;
    }
    // A line may have embedded markers such as "text @@LI@@ item".
    if (line.includes("@@LI@@")) {
      const parts = line.split("@@LI@@");
      if (parts[0]?.trim()) {
        flushList();
        paragraph.push(parts[0].trim());
      }
      for (const item of parts.slice(1)) {
        const clean = item.trim();
        if (!clean) continue;
        flushParagraph();
        listItems.push(clean);
      }
      continue;
    }
    paragraph.push(line);
  }
  flushList();
  flushParagraph();
  flushTable();
  return blocks;
}

export function latexAdapter(options: FlowOptions = {}): ImportAdapter {
  return {
    id: "latex",
    formats: ["tex"],
    convert(input: AdapterInput) {
      const source = new TextDecoder("utf-8", { fatal: false }).decode(
        input.bytes,
      );
      if (source.length > 500_000)
        throw new Error("LaTeX source is too large.");
      const withoutComments = stripComments(source);
      const name = extractCommandArg(withoutComments, "name");
      const docTitle = extractCommandArg(withoutComments, "title");
      const title = name || docTitle;
      const contactParts = [
        extractCommandArg(withoutComments, "email"),
        extractCommandArg(withoutComments, "phone"),
        extractCommandArg(withoutComments, "address"),
        extractCommandArg(withoutComments, "location"),
        extractCommandArg(withoutComments, "homepage"),
        extractCommandArg(withoutComments, "github"),
        extractCommandArg(withoutComments, "linkedin"),
      ].filter((part): part is string => Boolean(part && part.trim()));
      const colorMatch = withoutComments.match(
        /\\definecolor\{[^}]+\}\{(?:HTML|html)\}\{([0-9A-Fa-f]{6})\}/,
      );
      const accent = colorMatch
        ? "#" + colorMatch[1]!.toLowerCase()
        : "#181818";
      const docMatch = withoutComments.match(
        /\\begin\{document\}([\s\S]*?)\\end\{document\}/,
      );
      let body = docMatch ? docMatch[1]! : withoutComments;
      if (!docMatch) {
        body = body
          .split(/\r?\n/)
          .filter(
            (line) =>
              !/^\s*\\(?:documentclass|usepackage|newcommand|renewcommand|providecommand|definecolor|setlength|geometry|setmainfont|setsansfont|setmonofont|pagestyle|thispagestyle|title|author|date|name|address|email|phone|homepage|github|linkedin|social|hypersetup|graphicspath|bibliographystyle|bibliography)\b/.test(
                line,
              ),
          )
          .join("\n");
      }
      // Remove macro definitions and personal metadata commands from the body.
      body = body.replace(
        /\\(?:newcommand|renewcommand|providecommand|def)\b[\s\S]*?(?=\n\s*\n|\n\\(?:begin|section|subsection|name|address|email|phone|homepage|[A-Za-z]+\{))/g,
        "",
      );
      for (const command of [
        "name",
        "address",
        "email",
        "phone",
        "homepage",
        "github",
        "linkedin",
        "social",
        "title",
        "author",
        "date",
      ]) {
        body = body.replace(
          new RegExp(
            `\\\\${command}\\*?\\s*\\{[^{}]*(?:\\{[^{}]*\\}[^{}]*)*\\}`,
            "g",
          ),
          "",
        );
      }
      body = body.replace(/\\maketitle\b/g, "\n");
      const tables: string[][][] = [];
      const marked = replaceStructuralCommands(body, tables);
      let blocks = parseLatexBlocks(marked, tables);
      if (!blocks.length)
        throw new Error("LaTeX document contains no extractable content.");
      if (title) {
        blocks = [{ type: "title", text: title }, ...blocks];
        if (contactParts.length)
          blocks.splice(1, 0, {
            type: "contact",
            text: contactParts.join("  ·  "),
          });
      } else if (contactParts.length) {
        blocks.unshift({ type: "contact", text: contactParts.join("  ·  ") });
      }
      const project = renderFlow(input.id, blocks, { ...options, accent });
      const limitations = [
        "LaTeX is not compiled; headings, lists, tables and text were reconstructed into an editable Utilora flow layout.",
        "Custom classes, packages, exact spacing, figures, diagrams, math typesetting and colors beyond the primary accent are not reproduced.",
        "Macro definitions and document preamble commands are omitted; local or remote \\input files are never loaded.",
      ];
      if (/\\includegraphics\b/.test(withoutComments))
        limitations.push("Included figures or logos were omitted.");
      if (
        /\\begin\{(?:tikzpicture|pgfpicture|circuitikz)\}/.test(withoutComments)
      )
        limitations.push("TikZ/PGF drawings were omitted.");
      return baseImportResult(
        input,
        project,
        projectFeatures(project),
        limitations,
        [],
        {
          title: title || input.title,
          author: undefined,
          licenseNotices: [],
          language: "en",
          pages: project.pages.length,
          embeddedImages: 0,
          omittedImages: 0,
        },
      );
    },
  };
}
