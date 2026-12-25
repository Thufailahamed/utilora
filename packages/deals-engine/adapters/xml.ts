import { decodeEntities } from "../normalize.ts";

/** Reads flat elements from a feed. Declarations that define entities are refused. */
export function blocks(xml: string, tag: string) {
  if (/<!(DOCTYPE|ENTITY)/i.test(xml.slice(0, 5000)))
    throw new Error("Feed contains a document type declaration");
  return xml.match(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`, "g")) ?? [];
}
export function field(block: string, tag: string) {
  const found = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(
    block,
  )?.[1];
  if (found === undefined) return null;
  const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(found);
  return (cdata ? cdata[1]! : decodeEntities(found)).trim() || null;
}
export function attributes(block: string, tag: string) {
  return (block.match(new RegExp(`<${tag}\\s[^>]*>`, "g")) ?? []).map((el) =>
    Object.fromEntries(
      [...el.matchAll(/([\w:]+)="([^"]*)"/g)].map((m) => [
        m[1]!,
        decodeEntities(m[2]!),
      ]),
    ),
  );
}
