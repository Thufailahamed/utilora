// Puts the Utilora look on the imported games: a tone per category, the shared
// skins and a readable "How to play" sheet. The importer calls it last; run it
// alone after changing a skin in sdk/. Safe to run again.
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "games");

/** Existing category tones from docs/DESIGN_SYSTEM.md. Lime is drawn deeper so
    that light text stays readable on it. */
export const tones = {
  puzzle: "#8656f5",
  brain: "#06a8dc",
  board: "#ff6937",
  card: "#da4b7d",
  arcade: "#bafa45",
  word: "#0eac81",
  sports: "#425bff",
  action: "#ec4799",
  strategy: "#565866",
};

/** The world a game is dressed in; see sdk/worlds.css. The site keeps the same
    rule in apps/web/lib/play/theme.ts. */
export function themeOf({ category, tags }) {
  if (tags.includes("dice") && !tags.includes("strategy")) return "slots";
  return {
    puzzle: "mat",
    brain: "blueprint",
    board: "table",
    card: "casino",
    arcade: "arcade",
    word: "chalk",
    sports: "stadium",
  }[category];
}

function edit(file, fn) {
  const before = readFileSync(file, "utf8");
  const after = fn(before);
  if (after !== before) writeFileSync(file, after);
}
/** Replace once; accept a file that already has the change. */
function swap(file, code, from, to) {
  if (code.includes(to)) return code;
  if (!code.includes(from))
    throw new Error(`skin no longer applies: ${file}: ${from}`);
  return code.replace(from, () => to);
}

export function skin() {
  for (const [from, to] of [
    ["skin.css", "wavde/skin.css"],
    ["pixel-skin.css", "pixel/skin.css"],
    ["pixel-host.js", "pixel/host.js"],
    ["wg-skin.css", "wg/skin.css"],
    ["worlds.css", "wavde/worlds.css"],
    ["worlds.css", "pixel/worlds.css"],
    ["worlds.css", "wg/worlds.css"],
    ["../../web/app/fonts/geist-latin.woff2", "wg/geist.woff2"],
  ])
    cpSync(join(root, "sdk", from), join(out, to));

  const manual = join(out, "wavde/manpage.js");
  edit(manual, (js) => {
    const one = (from, to) => (js = swap("manpage.js", js, from, to));
    one(
      `'<span>MAN <span class="man-id">' + escapeHtml(title) + '</span></span>'`,
      `'<span class="man-id">' + escapeHtml(document.title) + '</span>'`,
    );
    one(
      `'<span class="man-hint">' + escapeHtml(hint)`,
      `'<span class="man-hint" hidden>' + escapeHtml(hint)`,
    );
    one(
      `backdrop.setAttribute("aria-label", title);`,
      `backdrop.setAttribute("aria-label", "How to play " + document.title);`,
    );
    // The manual opens with a "Name" entry such as "chess: the classic game".
    one(
      `    const footer = document.createElement("div");`,
      `    const first = body.querySelector("h2");
    if (first && first.textContent.trim() === "Name") {
      const lead = first.nextElementSibling;
      first.remove();
      if (lead && lead.tagName === "P") {
        const text = lead.textContent.replace(/^[^:]{1,40}:\\s*/, "").trim();
        lead.className = "man-lead";
        lead.textContent = text.charAt(0).toUpperCase() + text.slice(1);
      }
    }

    const footer = document.createElement("div");`,
    );
    one(
      `footer.textContent = "GAMES · " + title.toLowerCase();`,
      `footer.innerHTML = '<button class="man-done" type="button">Got it</button>';
    footer.firstChild.addEventListener("click", close);`,
    );
    // Show the game first; the rules stay one tap away.
    one(
      `  function autoOpen(id, tplId) {
    if (!id) return;`,
      `  function autoOpen(id, tplId) {
    if (id) return; // Utilora: opened from the button only`,
    );
    return js;
  });

  const registry = JSON.parse(
    readFileSync(join(root, "../web/lib/play/registry.generated.json"), "utf8"),
  );
  for (const game of registry) {
    const family = game.entry.split("/")[0];
    if (!["wavde", "pixel", "wg"].includes(family)) continue;
    edit(join(out, game.entry), (html) => {
      html = html
        .replace(
          /<html(?: id="utilora" data-play="\w+")?([^>]*?) style="--tone:[^"]*"/,
          "<html$1",
        )
        .replace(
          /<html/,
          `<html id="utilora" data-play="${themeOf(game)}" style="--tone:${tones[game.category]}"`,
        );
      if (family === "wavde")
        html = html.replace(
          /(<span class="q">\?<\/span>) man\b/g,
          "$1 How to play",
        );
      if (family === "wg" && !html.includes('href="../skin.css"'))
        html = html.replace(
          "</head>",
          '<link rel="stylesheet" href="../skin.css">\n</head>',
        );
      if (!html.includes("worlds.css"))
        html = html.replace(
          /(<link rel="stylesheet" href="([^"]*)skin\.css" ?\/?>)/,
          '$1\n<link rel="stylesheet" href="$2worlds.css">',
        );
      if (!html.includes("worlds.css"))
        throw new Error(`no skin to theme: ${game.entry}`);
      return html;
    });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  skin();
  console.log("skins applied");
}
