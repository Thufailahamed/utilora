// Allowlist check for SVG bodies from outside sources. It rejects instead of
// repairing, so a published file always equals what the check has read.

const TAGS = new Set(
  "path g circle rect line polyline polygon ellipse defs linearGradient radialGradient stop clipPath mask use pattern symbol filter feGaussianBlur feOffset feBlend feFlood feComposite feColorMatrix feMerge feMergeNode feMorphology feDropShadow title desc".split(
    " ",
  ),
);
const NAME = /^[a-zA-Z][a-zA-Z0-9-]*(:[a-zA-Z-]+)?$/;

export function svgProblem(body: string, max = 150_000): string | null {
  if (!body.trim()) return "empty";
  if (body.length > max) return "too large";
  if (/<!|<\?|&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(body))
    return "declaration or entity";
  const token =
    /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/g;
  const open: string[] = [];
  let end = 0;
  for (const m of body.matchAll(token)) {
    const between = body.slice(end, m.index);
    if (between.includes("<")) return "malformed markup";
    if (between.trim() && !["title", "desc"].includes(open.at(-1) ?? ""))
      return "unexpected text";
    end = m.index + m[0].length;
    const [, close, tag, attributes, self] = m;
    if (!TAGS.has(tag!)) return `element ${tag}`;
    if (close) {
      if (open.pop() !== tag) return "unbalanced markup";
      continue;
    }
    for (const a of attributes!.matchAll(
      /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    )) {
      const name = a[1]!;
      const value = (a[2] ?? a[3])!;
      if (!NAME.test(name) || /^on/i.test(name)) return `attribute ${name}`;
      if (/^(xlink:)?href$/i.test(name) && !/^#[\w.:-]+$/.test(value))
        return "external reference";
      if (
        /javascript:|expression\(|@import|&#/i.test(value) ||
        /url\(\s*(?!["']?#)/i.test(value)
      )
        return "unsafe value";
    }
    if (!self) open.push(tag!);
  }
  if (body.slice(end).trim() || open.length) return "unbalanced markup";
  return null;
}
