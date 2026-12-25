import type { Bindings } from "../index.ts";

export const siteOrigin = (env: Bindings) =>
  (env.WEB_ORIGIN ?? "http://localhost:3000").replace(/\/$/, "");
const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!,
  );
/** Plain lines in, text and simple HTML out. Lines that are links become links. */
export async function sendEmail(
  env: Bindings,
  to: string,
  subject: string,
  lines: string[],
  unsubscribe?: string,
) {
  if (!env.EMAIL || !env.DEALS_EMAIL_FROM) return false;
  const all = unsubscribe
    ? [...lines, `Stop these emails: ${unsubscribe}`]
    : lines;
  try {
    await env.EMAIL.send({
      from: env.DEALS_EMAIL_FROM,
      to,
      subject,
      text: all.join("\n\n"),
      html: all
        .map(
          (l) =>
            `<p>${escape(l).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`)}</p>`,
        )
        .join(""),
      headers: unsubscribe
        ? { "List-Unsubscribe": `<${unsubscribe}>` }
        : undefined,
    });
    return true;
  } catch {
    return false;
  }
}
