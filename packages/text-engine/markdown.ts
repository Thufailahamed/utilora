/**
 * Safe Markdown processing.
 *
 * Markdown is rendered to HTML by escaping all raw HTML first: raw HTML in the
 * source is shown as text, never executed. Link and image URLs pass a scheme
 * allowlist. Remote images are not embedded unless the caller opts in.
 */

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|[a-zA-Z][a-zA-Z0-9]{1,31});/g,
    (match, body: string) => {
      if (body.startsWith("#x") || body.startsWith("#X")) {
        const point = Number.parseInt(body.slice(2), 16);
        return validPoint(point) ? String.fromCodePoint(point) : match;
      }
      if (body.startsWith("#")) {
        const point = Number.parseInt(body.slice(1), 10);
        return validPoint(point) ? String.fromCodePoint(point) : match;
      }
      const named: Record<string, string> = {
        amp: "&",
        lt: "<",
        gt: ">",
        quot: '"',
        apos: "'",
        nbsp: "\u00a0",
      };
      return named[body] ?? match;
    },
  );
}

function validPoint(point: number) {
  return (
    Number.isFinite(point) &&
    point > 0 &&
    point <= 0x10ffff &&
    !(point >= 0xd800 && point <= 0xdfff)
  );
}

const SAFE_SCHEMES = new Set(["http", "https", "mailto", "tel"]);

/** Returns a safe URL or null. Rejects javascript:, data:, vbscript:, file:… */
export function sanitizeUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  // Strip control characters and whitespace used to disguise schemes.
  const cleaned = url.replace(/[\u0000-\u0020\u007f-\u009f]/g, "");
  const schemeMatch = cleaned.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (!schemeMatch) {
    // Relative URL or fragment.
    return url;
  }
  const scheme = (schemeMatch[1] ?? "").toLowerCase();
  return SAFE_SCHEMES.has(scheme) ? url : null;
}

export type MarkdownOptions = {
  allowRemoteImages?: boolean;
  headingIds?: boolean;
  breaks?: boolean;
};

export type MarkdownHeading = { level: number; text: string; id: string };

export type MarkdownRenderResult = {
  html: string;
  headings: MarkdownHeading[];
  links: string[];
  images: string[];
  blockedUrls: string[];
  warnings: string[];
};

function slugifyHeading(text: string): string {
  return text
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

type InlineContext = {
  options: MarkdownOptions;
  result: MarkdownRenderResult;
};

export function renderInline(text: string, context: InlineContext): string {
  let output = escapeHtml(text);
  const placeholders: string[] = [];
  const stash = (html: string) => {
    placeholders.push(html);
    return `\u0000${placeholders.length - 1}\u0000`;
  };
  // Code spans first, so their content is never formatted.
  output = output.replace(/`([^`]+)`/g, (_match, code: string) =>
    stash(`<code>${code}</code>`),
  );
  // Images.
  output = output.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g,
    (match, alt: string, url: string) => {
      const safe = sanitizeUrl(decodeEntities(url));
      if (!safe) {
        context.result.blockedUrls.push(decodeEntities(url));
        return escapeHtml(alt);
      }
      context.result.images.push(safe);
      if (context.options.allowRemoteImages)
        return stash(
          `<img src="${escapeHtml(safe)}" alt="${alt}" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`,
        );
      return stash(
        `<a href="${escapeHtml(safe)}" rel="noopener noreferrer nofollow">${alt || safe}</a>`,
      );
    },
  );
  // Links.
  output = output.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g,
    (match, label: string, url: string) => {
      const safe = sanitizeUrl(decodeEntities(url));
      if (!safe) {
        context.result.blockedUrls.push(decodeEntities(url));
        return label;
      }
      context.result.links.push(safe);
      return stash(
        `<a href="${escapeHtml(safe)}" rel="noopener noreferrer nofollow">${label}</a>`,
      );
    },
  );
  // GFM autolinks.
  output = output.replace(
    /&lt;((?:https?:\/\/|mailto:)[^\s&]+)&gt;/g,
    (match, url: string) => {
      const safe = sanitizeUrl(url);
      if (!safe) return match;
      context.result.links.push(safe);
      return stash(
        `<a href="${escapeHtml(safe)}" rel="noopener noreferrer nofollow">${escapeHtml(url)}</a>`,
      );
    },
  );
  output = output
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/~~([^~]+)~~/g, "<del>$1</del>")
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
    .replace(/(^|[^_\w])_([^_\s][^_]*)_(?!\w)/g, "$1<em>$2</em>");
  if (context.options.breaks) output = output.replace(/\n/g, "<br />\n");
  else output = output.replace(/ {2,}\n/g, "<br />\n");
  output = output.replace(/\n/g, "\n");
  return output.replace(
    /\u0000(\d+)\u0000/g,
    (_m, index: string) => placeholders[Number(index)] ?? "",
  );
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let current = "";
  for (let index = 0; index < trimmed.length; index += 1) {
    const char = trimmed[index];
    if (char === "\\" && trimmed[index + 1] === "|") {
      current += "|";
      index += 1;
    } else if (char === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

const TABLE_SEPARATOR = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/;

export function renderMarkdown(
  source: string,
  options: MarkdownOptions = {},
): MarkdownRenderResult {
  const result: MarkdownRenderResult = {
    html: "",
    headings: [],
    links: [],
    images: [],
    blockedUrls: [],
    warnings: [],
  };
  const context: InlineContext = { options, result };
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  const usedIds = new Set<string>();
  let index = 0;

  const headingId = (text: string) => {
    const base = slugifyHeading(text) || "section";
    let id = base;
    let suffix = 1;
    while (usedIds.has(id)) {
      suffix += 1;
      id = `${base}-${suffix}`;
    }
    usedIds.add(id);
    return id;
  };

  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (/^\s*$/.test(line)) {
      index += 1;
      continue;
    }
    const fence = line.match(/^\s*(`{3,}|~{3,})\s*([\w+-]*)\s*$/);
    if (fence) {
      const marker = fence[1] ?? "```";
      const language = (fence[2] ?? "").replace(/[^\w+-]/g, "");
      const body: string[] = [];
      index += 1;
      while (
        index < lines.length &&
        !(lines[index] ?? "").trimStart().startsWith(marker)
      ) {
        body.push(lines[index] ?? "");
        index += 1;
      }
      index += 1;
      out.push(
        `<pre><code${language ? ` class="language-${language}"` : ""}>${escapeHtml(body.join("\n"))}</code></pre>`,
      );
      continue;
    }
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading) {
      const level = (heading[1] ?? "#").length;
      const rawText = heading[2] ?? "";
      const id = headingId(rawText);
      result.headings.push({ level, text: rawText, id });
      const idAttribute = options.headingIds === false ? "" : ` id="${id}"`;
      out.push(
        `<h${level}${idAttribute}>${renderInline(rawText, context)}</h${level}>`,
      );
      index += 1;
      continue;
    }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push("<hr />");
      index += 1;
      continue;
    }
    if (/^\s{0,3}>/.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length && /^\s{0,3}>/.test(lines[index] ?? "")) {
        quoted.push((lines[index] ?? "").replace(/^\s{0,3}>\s?/, ""));
        index += 1;
      }
      const inner = renderMarkdown(quoted.join("\n"), options);
      out.push(`<blockquote>${inner.html}</blockquote>`);
      result.links.push(...inner.links);
      result.images.push(...inner.images);
      result.blockedUrls.push(...inner.blockedUrls);
      continue;
    }
    if (line.includes("|") && TABLE_SEPARATOR.test(lines[index + 1] ?? "")) {
      const header = splitTableRow(line);
      const body: string[][] = [];
      index += 2;
      while (
        index < lines.length &&
        (lines[index] ?? "").includes("|") &&
        !/^\s*$/.test(lines[index] ?? "")
      ) {
        body.push(splitTableRow(lines[index] ?? ""));
        index += 1;
      }
      const head = header
        .map((cell) => `<th>${renderInline(cell, context)}</th>`)
        .join("");
      const rows = body
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${renderInline(cell, context)}</td>`).join("")}</tr>`,
        )
        .join("");
      out.push(
        `<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`,
      );
      continue;
    }
    const listItem = line.match(/^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/);
    if (listItem) {
      const ordered = /\d/.test(listItem[2] ?? "");
      const items: string[] = [];
      while (index < lines.length) {
        const current = (lines[index] ?? "").match(
          /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/,
        );
        if (!current || /\d/.test(current[2] ?? "") !== ordered) break;
        let content = current[3] ?? "";
        index += 1;
        // Continuation lines indented under the item.
        while (
          index < lines.length &&
          /^\s{2,}\S/.test(lines[index] ?? "") &&
          !/^(\s*)([-*+]|\d{1,9}[.)])\s+/.test(lines[index] ?? "")
        ) {
          content += " " + (lines[index] ?? "").trim();
          index += 1;
        }
        const task = content.match(/^\[( |x|X)\]\s+(.*)$/);
        if (task) {
          const checked = (task[1] ?? "").toLowerCase() === "x";
          items.push(
            `<li><input type="checkbox" disabled${checked ? " checked" : ""} /> ${renderInline(task[2] ?? "", context)}</li>`,
          );
        } else {
          items.push(`<li>${renderInline(content, context)}</li>`);
        }
      }
      out.push(
        ordered ? `<ol>${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`,
      );
      continue;
    }
    // Paragraph: gather until blank line or block start.
    const paragraph: string[] = [line];
    index += 1;
    while (index < lines.length) {
      const next = lines[index] ?? "";
      if (
        /^\s*$/.test(next) ||
        /^\s*(#{1,6}\s|>|`{3,}|~{3,}|([-*+]|\d{1,9}[.)])\s)/.test(next) ||
        /^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(next)
      )
        break;
      paragraph.push(next);
      index += 1;
    }
    out.push(`<p>${renderInline(paragraph.join("\n"), context)}</p>`);
  }
  result.html = out.join("\n");
  return result;
}

/* ---------------------------------------------------------------------------
 * HTML → Markdown
 * ------------------------------------------------------------------------- */

const DROPPED_ELEMENTS = [
  "script",
  "style",
  "noscript",
  "template",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "head",
];

export type HtmlToMarkdownResult = {
  markdown: string;
  warnings: string[];
};

function attributesOf(source: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of source.matchAll(
    /([a-zA-Z_:][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g,
  )) {
    attributes[(match[1] ?? "").toLowerCase()] = decodeEntities(
      match[3] ?? match[4] ?? match[5] ?? "",
    );
  }
  return attributes;
}

/** Convert an HTML fragment to Markdown without a DOM or any network access. */
export function htmlToMarkdown(html: string): HtmlToMarkdownResult {
  const warnings: string[] = [];
  let source = html;
  for (const tag of DROPPED_ELEMENTS) {
    source = source
      .replace(
        new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, "gi"),
        "",
      )
      .replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi"), "");
  }
  source = source.replace(/<!--[\s\S]*?-->/g, "");
  const output: string[] = [];
  const stack: string[] = [];
  let orderedListDepth = 0;
  const orderedCounters: number[] = [];
  let inPre = false;
  let preBuffer: string[] = [];
  let tableRowIndex = 0;
  let tableRow: string[] = [];
  let inTable = false;
  const anchorStack: string[] = [];

  const push = (value: string) => output.push(value);
  const newline = (count = 1) => {
    const recent = output.join("").match(/\n*$/)?.[0].length ?? 0;
    if (recent < count) push("\n".repeat(count - recent));
    else if (recent === 0) push("\n");
  };
  const text = (value: string) => {
    if (inPre) {
      preBuffer.push(decodeEntities(value));
      return;
    }
    let decoded = decodeEntities(value).replace(/[ \t\r\n]+/g, " ");
    if (!decoded.trim()) {
      if (output.length > 0 && !/\s$/.test(output.join("").slice(-1)))
        push(" ");
      return;
    }
    if (inTable && tableRow.length > 0) {
      tableRow[tableRow.length - 1] += decoded.replace(/\|/g, "\\|");
      return;
    }
    decoded = decoded.replace(/\\([\\`*_{}[\]()#+.!-])/g, "\\$1");
    decoded = decoded.replace(/([*_`[\]])/g, "\\$1");
    push(decoded);
  };

  const token =
    /<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)\/?>|([^<]+)/g;
  for (const match of source.matchAll(token)) {
    if (match[4] !== undefined) {
      text(match[4]);
      continue;
    }
    const closing = match[1]?.toLowerCase();
    const opening = match[2]?.toLowerCase();
    const attrs = attributesOf(match[3] ?? "");
    if (closing) {
      switch (closing) {
        case "p":
        case "div":
        case "section":
        case "article":
        case "header":
        case "footer":
          newline(2);
          break;
        case "h1":
        case "h2":
        case "h3":
        case "h4":
        case "h5":
        case "h6":
          newline(2);
          break;
        case "strong":
        case "b":
          push("**");
          break;
        case "em":
        case "i":
          push("*");
          break;
        case "del":
        case "s":
          push("~~");
          break;
        case "code":
          if (!inPre) push("`");
          break;
        case "a": {
          const href = anchorStack.pop();
          if (href) push(`](${href})`);
          break;
        }
        case "li":
          newline(1);
          break;
        case "ul":
        case "ol":
          if (closing === "ol") {
            orderedListDepth = Math.max(0, orderedListDepth - 1);
            orderedCounters.pop();
          }
          newline(2);
          break;
        case "blockquote":
          newline(2);
          break;
        case "pre":
          inPre = false;
          push("```\n");
          push(preBuffer.join("").replace(/\n$/, ""));
          push("\n```\n\n");
          preBuffer = [];
          break;
        case "tr":
          if (tableRow.length > 0) {
            push(`| ${tableRow.join(" | ")} |\n`);
            if (tableRowIndex === 0)
              push(`| ${tableRow.map(() => "---").join(" | ")} |\n`);
            tableRowIndex += 1;
            tableRow = [];
          }
          break;
        case "td":
        case "th":
          break;
        case "table":
          inTable = false;
          tableRowIndex = 0;
          newline(2);
          break;
        case "img":
          break;
        default:
          break;
      }
      const position = stack.lastIndexOf(closing);
      if (position !== -1) stack.splice(position, 1);
      continue;
    }
    if (!opening) continue;
    stack.push(opening);
    switch (opening) {
      case "h1":
      case "h2":
      case "h3":
      case "h4":
      case "h5":
      case "h6":
        newline(2);
        push(`${"#".repeat(Number(opening[1]))} `);
        break;
      case "p":
      case "div":
      case "section":
      case "article":
      case "header":
      case "footer":
        newline(2);
        break;
      case "br":
        push("  \n");
        break;
      case "hr":
        newline(2);
        push("---\n\n");
        break;
      case "strong":
      case "b":
        push("**");
        break;
      case "em":
      case "i":
        push("*");
        break;
      case "del":
      case "s":
        push("~~");
        break;
      case "code":
        if (!inPre) push("`");
        break;
      case "pre":
        inPre = true;
        preBuffer = [];
        break;
      case "a": {
        const href = sanitizeUrl(attrs.href ?? "");
        if (href) {
          push("[");
          anchorStack.push(href);
        } else {
          warnings.push("Removed an unsafe link URL.");
        }
        break;
      }
      case "img": {
        const src = sanitizeUrl(attrs.src ?? "");
        if (src) push(`![${attrs.alt ?? ""}](${src})`);
        else warnings.push("Removed an unsafe image URL.");
        break;
      }
      case "ul":
        newline(2);
        break;
      case "ol":
        orderedListDepth += 1;
        orderedCounters.push(0);
        newline(2);
        break;
      case "li": {
        newline(1);
        if (orderedListDepth > 0) {
          const position = orderedCounters.length - 1;
          orderedCounters[position] = (orderedCounters[position] ?? 0) + 1;
          push(`${orderedCounters[position]}. `);
        } else push("- ");
        break;
      }
      case "blockquote":
        newline(2);
        push("> ");
        break;
      case "table":
        inTable = true;
        tableRowIndex = 0;
        newline(2);
        break;
      case "td":
      case "th":
        tableRow.push("");
        break;
      default:
        break;
    }
  }
  // Table cells were not captured per row; fall back to a plain pipe dump.
  let markdown = output
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
  if (inTable && tableRow.length > 0)
    markdown += `\n\n| ${tableRow.join(" | ")} |`;
  return { markdown: markdown + (markdown ? "\n" : ""), warnings };
}

export type MarkdownStats = {
  words: number;
  lines: number;
  headings: number;
  links: number;
  images: number;
  codeBlocks: number;
};

export function markdownStats(source: string): MarkdownStats {
  const lines = source.split(/\r?\n/);
  return {
    words: (source.match(/\S+/g) ?? []).length,
    lines: lines.length,
    headings: lines.filter((line) => /^\s{0,3}#{1,6}\s/.test(line)).length,
    links: (source.match(/(?<!!)\[[^\]]+\]\([^)]+\)/g) ?? []).length,
    images: (source.match(/!\[[^\]]*\]\([^)]+\)/g) ?? []).length,
    codeBlocks: Math.floor(
      lines.filter((line) => /^\s*(`{3,}|~{3,})/.test(line)).length / 2,
    ),
  };
}
