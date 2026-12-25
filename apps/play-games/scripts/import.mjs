// Importer: fetches each approved source at its pinned commit and produces a
// self-contained bundle. It only copies and rewrites static files; it never
// runs scripts from a downloaded repository.
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { games } from "../catalog/games.mjs";
import { picks, renames } from "../catalog/pixel.mjs";
import { skin } from "./skin.mjs";
import { mashukui, replaced, singles } from "../catalog/extra.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cache = process.env.UTILORA_PLAY_CACHE ?? join(root, ".cache");
const out = join(root, "games");
const { approved, reviewDate } = JSON.parse(
  readFileSync(join(root, "catalog/sources.json"), "utf8"),
);

const git = (cwd, ...args) =>
  execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" }).trim();

function checkout(source) {
  const dir = join(
    cache,
    source.repo.replace("https://github.com/", "").replace("/", "__"),
  );
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    git(dir, "init", "-q");
    git(dir, "remote", "add", "origin", source.repo);
  }
  let head = "";
  try {
    head = git(dir, "rev-parse", "HEAD");
  } catch {
    /* empty clone */
  }
  if (head !== source.commit) {
    git(dir, "fetch", "-q", "--depth", "1", "origin", source.commit);
    git(dir, "checkout", "-q", "--detach", "FETCH_HEAD");
  }
  if (git(dir, "rev-parse", "HEAD") !== source.commit)
    throw new Error(`commit mismatch: ${source.id}`);
  return dir;
}

const edit = (file, fn) => writeFileSync(file, fn(readFileSync(file, "utf8")));
const inject = (html, head) => {
  if (!html.includes("</head>")) throw new Error("no </head>");
  return html.replace("</head>", `${head}\n</head>`);
};
const stripScripts = (html, pattern) =>
  html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (tag) =>
    pattern.test(tag) ? "" : tag,
  );
const stripRemoteLinks = (html) =>
  html.replace(/<link\b[^>]*href=['"](?:https?:)?\/\/fonts\.[^>]*>/gi, "");
const sdk = '<script defer src="../_sdk/utilora-sdk.js"></script>';

// Rules, controls and strategy are taken from the game's own in-game manual.
function manual(html) {
  const tpl =
    html.match(/<template id="man-[^"]*">([\s\S]*?)<\/template>/)?.[1] ?? "";
  const text = (s) =>
    s
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\s+/g, " ")
      .trim();
  return tpl
    .split(/<h2>/)
    .slice(1)
    .flatMap((part) => {
      const [title, body = ""] = part.split("</h2>");
      if (text(title) === "Name") return [];
      const items = [...body.matchAll(/<(li|p)\b[^>]*>([\s\S]*?)<\/\1>/g)]
        .map((m) => text(m[2]))
        .filter(Boolean);
      return items.length ? [[text(title), items]] : [];
    });
}

const dirs = Object.fromEntries(approved.map((s) => [s.id, checkout(s)]));
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "_sdk"), { recursive: true });
mkdirSync(join(out, "licenses"), { recursive: true });
cpSync(join(root, "sdk/utilora-sdk.js"), join(out, "_sdk/utilora-sdk.js"));
for (const s of approved)
  cpSync(join(dirs[s.id], s.licenseFile), join(out, "licenses", `${s.id}.txt`));

// wavde/games shares files at its root, so it is one bundle with many entries.
const w = join(out, "wavde");
mkdirSync(w, { recursive: true });
const wsrc = dirs["wavde-games"];
const wgames = games.filter((g) => g.source === "wavde-games");
for (const f of [
  "LICENSE",
  "gamekit.js",
  "net.js",
  "manpage.js",
  "manpage.css",
  "shared.css",
  "soft.css",
  "favicon.svg",
  "fonts",
])
  cpSync(join(wsrc, f), join(w, f), { recursive: true });
for (const g of wgames)
  cpSync(join(wsrc, g.src), join(w, g.src), { recursive: true });
cpSync(
  join(root, "../web/app/fonts/geist-latin.woff2"),
  join(w, "geist.woff2"),
);
edit(join(w, "gamekit.js"), (js) => {
  const needle = 'if (!me || !("serviceWorker" in navigator)) return;';
  if (!js.includes(needle))
    throw new Error("service worker patch no longer applies");
  return js.replace(
    needle,
    "return; // Utilora: offline caching is handled by the host",
  );
});

const registry = [];
// Report daily solves and wins to the site, and point invite links at it.
cpSync(join(root, "sdk/sw.js"), join(out, "sw.js"));
const patch = (file, from, to) =>
  edit(join(w, file), (code) => {
    if (!code.includes(from))
      throw new Error(`patch no longer applies: ${file}: ${from}`);
    return code.replace(from, to);
  });
patch(
  "gamekit.js",
  "if (!date || date !== todayISO()) return;",
  'if (!date || date !== todayISO()) return;\n    if (window.Utilora) window.Utilora.emit("daily", { diff: String(diff), date: date });',
);
patch(
  "gamekit.js",
  "const s = secs(), b = opts.store",
  'if (window.Utilora) window.Utilora.emit("result", { won: true, seconds: secs() });\n        const s = secs(), b = opts.store',
);
patch(
  "net.js",
  "const link = location.origin + location.pathname +",
  "const link = (global.UtiloraShare || location.origin + location.pathname) +",
);

for (const g of games) {
  const source = approved.find((s) => s.id === g.source);
  let entry;
  let sections = g.man;
  if (g.source === "wavde-games") {
    const file = join(w, g.src, "index.html");
    sections = manual(readFileSync(file, "utf8"));
    edit(file, (html) => {
      html = html
        .replace(
          /<link rel="(canonical|manifest|apple-touch-icon)"[^>]*>\n?/g,
          "",
        )
        .replace(/<meta (property="og:|name="twitter:)[^>]*>\n?/g, "")
        .replace(/<title>[^<]*<\/title>/, `<title>${g.title}</title>`)
        .replace(
          /<h1>[^<]*<\/h1>/,
          `<h1>${g.title.replace("&", "&amp;")}</h1>`,
        );
      return inject(
        html,
        `<link rel="stylesheet" href="../skin.css">\n<script src="../../_sdk/utilora-sdk.js"></script>`,
      );
    });
    entry = `wavde/${g.src}/index.html`;
  } else {
    const dest = join(out, g.slug);
    cpSync(dirs[g.source], dest, {
      recursive: true,
      filter: (p) =>
        !/\/(\.git|\.github|package\.zip|replays\/.*\.zip|CNAME|a\.js|meta|Rakefile)(\/|$)/.test(
          p.slice(dirs[g.source].length),
        ),
    });
    edit(join(dest, "index.html"), (html) => {
      html = stripRemoteLinks(
        stripScripts(
          html,
          /googlesyndication|googletagmanager|google-analytics|_gaq|adsbygoogle/i,
        ),
      );
      html = html
        .replace(/<ins class="adsbygoogle"[\s\S]*?<\/ins>/g, "")
        .replace(/<link rel=["']manifest["'][^>]*>/g, "");
      if (g.slug === "hextris")
        html = inject(
          html,
          "<style>#socialShare,#buttonCont,#androidBadge,#iOSBadge{display:none!important}</style>",
        );
      if (g.slug === "2048") {
        html = html.replace("<html>", '<html data-utilora-best="bestScore">');
        html = inject(
          html,
          "<style>.above-game .restart-button{display:inline-block}.game-explanation~*,.game-explanation+hr{display:none}</style>",
        );
      }
      if (g.slug === "hexgl")
        html = html.replace(
          /<(meta property="og:|link rel="(shortcut )?icon")[^>]*hexgl\.bkcore\.com[^>]*>\n?/g,
          "",
        );
      return inject(html, sdk);
    });
    if (g.slug === "hextris") {
      // Remove the remote ad loader and Google Analytics from the game code.
      edit(join(dest, "js/main.js"), (js) => {
        const out = js.replace(
          /\(function\(\)\{\s*var script = document\.createElement\('script'\);[\s\S]*?\}\)\(\)/,
          "",
        );
        if (out === js)
          throw new Error("hextris loader patch no longer applies");
        return out;
      });
      edit(join(dest, "js/initialization.js"), (js) => {
        const out = js.replace(
          /\(function\(i, s, o, g, r, a, m\) \{[\s\S]*?analytics\.js', 'ga'\);/,
          "window.ga = function () {};",
        );
        if (out === js)
          throw new Error("hextris analytics patch no longer applies");
        return out;
      });
    }
    entry = `${g.slug}/index.html`;
  }
  if (!sections?.length) throw new Error(`no instructions for ${g.slug}`);
  const meta = { ...g };
  delete meta.src;
  delete meta.man;
  registry.push({
    ...meta,
    entry,
    sections,
    capabilities: {
      highScore: g.slug === "2048",
      daily: g.daily,
      online:
        g.source === "wavde-games" &&
        readFileSync(join(w, g.src, "index.html"), "utf8").includes(
          'value="online"',
        ),
    },
    license: source.license,
    source: source.id,
    developer: source.developer,
    repo: source.repo,
    commit: source.commit,
    attribution: source.attribution,
    assets: source.assets,
    modifications: source.modifications,
    sourceRequired: source.sourceRequired,
    reviewDate,
    status: "published",
  });
}
// Pixel Arcade: one host page per selected game module.
const pa = approved.find((s) => s.id === "pixel-arcade");
const psrc = dirs[pa.id];
const p = join(out, "pixel");
mkdirSync(join(p, "games"), { recursive: true });
for (const f of [
  "LICENSE",
  "css/themes.css",
  "css/base.css",
  "css/games.css",
  "js/registry.js",
  "js/storage.js",
  "js/audio.js",
])
  cpSync(join(psrc, f), join(p, f.split("/").pop()));
cpSync(
  join(root, "../web/app/fonts/geist-latin.woff2"),
  join(p, "geist.woff2"),
);
const catalogSource = readFileSync(join(psrc, "js/catalog.js"), "utf8");
const start = catalogSource.indexOf("var CATALOG = ") + "var CATALOG = ".length;
const upstream = new Map(
  JSON.parse(
    catalogSource.slice(start, catalogSource.indexOf("}];", start) + 2),
  ).map((g) => [g.id, g]),
);

// The rules are the string passed to showModal() inside help(). Read as text.
function helpText(source) {
  const at = source.search(/\bhelp\s*(:\s*function\s*)?\(\s*\)/);
  const call = at < 0 ? -1 : source.indexOf("showModal(", at);
  if (call < 0) return [];
  const literal =
    /\s*[,+]?\s*(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/y;
  literal.lastIndex = call + "showModal(".length;
  const parts = [];
  for (let m = literal.exec(source); m; m = literal.exec(source))
    parts.push(m[1].slice(1, -1));
  return parts
    .slice(1)
    .join("")
    .replace(/\$\{[^}]*\}/g, "")
    .replace(/<br\s*\/?>|<\/(p|li|div|ul|ol|h\d)>|\n\s*(?=•)/gi, "\u0000")
    .replace(/<[^>]+>/g, "")
    .replace(/\\n/g, " ")
    .replace(/\\(.)/g, "$1")
    .split("\u0000")
    .map((line) =>
      line
        .replace(/\s+/g, " ")
        .replace(/^\s*•\s*/, "")
        .trim(),
    )
    .filter((line) => line.length > 2);
}

const difficulty = { easy: "Easy", medium: "Medium", hard: "Hard" };
const minutes = { quick: 2, medium: 7, long: 15 };
const skipped = [];
for (const { id, category } of picks) {
  if (replaced.includes(id)) continue;
  const info = upstream.get(id);
  const file = join(psrc, `js/games/${id}.js`);
  const rules =
    info && existsSync(file) ? helpText(readFileSync(file, "utf8")) : [];
  if (!rules.length) {
    skipped.push(id);
    continue;
  }
  const title = renames[id] ?? info.name;
  const slug = title
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/['’()]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (registry.some((g) => g.slug === slug)) {
    skipped.push(`${id} (duplicate)`);
    continue;
  }
  cpSync(file, join(p, `games/${id}.js`));
  // Claim only the input the module actually listens for.
  const code = readFileSync(file, "utf8");
  const touch =
    /["'](click|touchstart|touchend|pointerdown|pointerup)["']|\.onclick|\.onpointerdown/.test(
      code,
    );
  const keys =
    /keydown|keyup|keypress|<button|<input|createElement\(["'](button|input)["']\)/.test(
      code,
    );
  writeFileSync(
    join(p, `${id}.html`),
    `<!doctype html>
<html lang="en" data-game="${id}" data-theme="minimal" data-mode="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title.replace(/&/g, "&amp;")}</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="themes.css">
<link rel="stylesheet" href="base.css">
<link rel="stylesheet" href="games.css">
<link rel="stylesheet" href="skin.css">
<script defer src="../_sdk/utilora-sdk.js"></script>
<script defer src="registry.js"></script>
<script defer src="storage.js"></script>
<script defer src="audio.js"></script>
<script defer src="host.js"></script>
<script defer src="games/${id}.js"></script>
</head>
<body>
<main class="host">
<div class="host-bar"><button class="btn" id="do-new">New game</button><span id="variants"></span><button class="btn" id="do-hint">Hint</button><button class="btn" id="do-solve">Solve</button><button class="btn" id="do-help">How to play</button></div>
<div id="game-stage"></div>
</main>
<div id="toast-area" aria-live="polite"></div>
<div id="modal" hidden><div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title"></h2><div id="modal-body"></div><div id="modal-actions"></div></div></div>
</body>
</html>
`,
  );
  registry.push({
    slug,
    title,
    category,
    description: `${info.description.replace(/[.\s]*$/, "")}.`,
    source: pa.id,
    input: `${keys ? "k" : ""}${touch ? "t" : ""}`,
    players: info.players === "single" ? 1 : 2,
    minutes: minutes[info.duration] ?? 7,
    difficulty: difficulty[info.difficulty] ?? "Medium",
    daily: false,
    tags: info.tags
      .filter((t) => !["puzzle", "popular", "keyboard", category].includes(t))
      .slice(0, 4),
    entry: `pixel/${id}.html`,
    sections: [["Rules", rules]],
    capabilities: { highScore: false, daily: false },
    license: pa.license,
    developer: pa.developer,
    repo: pa.repo,
    commit: pa.commit,
    attribution: pa.attribution,
    assets: pa.assets,
    modifications: pa.modifications,
    sourceRequired: pa.sourceRequired,
    reviewDate,
    status: "published",
  });
}
const entryFor = (g, source, extra) => {
  if (registry.some((r) => r.slug === g.slug))
    throw new Error(`duplicate slug ${g.slug}`);
  registry.push({
    slug: g.slug,
    title: g.title,
    category: g.category,
    description: g.description,
    source: source.id,
    input: g.input,
    players: 1,
    minutes: g.minutes,
    difficulty: g.difficulty ?? "Medium",
    daily: false,
    tags: [],
    ...extra,
    capabilities: { highScore: false, daily: false, ...extra.capabilities },
    license: source.license,
    developer: source.developer,
    repo: source.repo,
    commit: source.commit,
    attribution: source.attribution,
    assets: source.assets,
    modifications: source.modifications,
    sourceRequired: source.sourceRequired,
    reviewDate,
    status: "published",
  });
};
const plain = (html) =>
  html
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .split("\n")
    .map((t) => t.replace(/\s+/g, " ").trim())
    .filter(Boolean);

// mashukui/web-games: one HTML file per game.
const wg = approved.find((s) => s.id === "web-games");
const wgOut = join(out, "wg");
mkdirSync(wgOut, { recursive: true });
cpSync(join(dirs[wg.id], "i18n.js"), join(wgOut, "i18n.js"));
// The optional visit counter is not shipped and must not be requested.
edit(join(wgOut, "i18n.js"), (code) => {
  if (!code.includes("(function analytics() {"))
    throw new Error("i18n analytics patch no longer applies");
  return code.replace(
    "(function analytics() {",
    "(function analytics() {\n    return;",
  );
});
for (const g of mashukui) {
  cpSync(join(dirs[wg.id], g.id), join(wgOut, g.id), { recursive: true });
  let tip = [];
  let bestKey;
  edit(join(wgOut, g.id, "index.html"), (html) => {
    tip = plain(
      html.match(/<div class="tip"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "",
    );
    bestKey = html.match(/BEST_KEY\s*=\s*['"]([^'"]+)/)?.[1];
    html = html
      .replace(/<div class="footer">[\s\S]*?<\/div>\s*(?=<script)/, "")
      .replace(/<meta (name="(keywords|author)"|property="og:)[^>]*>\n?/g, "")
      .replace(/<link rel="canonical"[^>]*>\n?/g, "")
      .replace(
        /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g,
        "",
      )
      .replace(/<title[^>]*>[^<]*<\/title>/, `<title>${g.title}</title>`);
    if (bestKey)
      html = html.replace("<html ", `<html data-utilora-best="${bestKey}" `);
    return inject(
      html,
      `<style>.wg-home-btn,.footer{display:none!important}</style>\n<script src="../../_sdk/utilora-sdk.js"></script>`,
    );
  });
  entryFor(g, wg, {
    entry: `wg/${g.id}/index.html`,
    sections: [["How to play", tip.length ? tip : [g.description]]],
    capabilities: { highScore: Boolean(bestKey) },
  });
}

// Standalone repositories.
for (const g of singles) {
  const source = approved.find((s) => s.id === g.source);
  const dest = join(out, g.slug);
  cpSync(dirs[source.id], dest, {
    recursive: true,
    filter: (path) =>
      !/\/(\.git|\.github|node_modules|[^/]*\.zip)(\/|$)/.test(
        path.slice(dirs[source.id].length),
      ),
  });
  const up = "../".repeat(g.entry.split("/").length);
  edit(join(dest, g.entry), (html) => {
    const clean = html
      .replace(/<link[^>]+fonts\.googleapis[^>]*>\n?/g, "")
      .replace(
        /<script\b[^>]*>(?:(?!<\/script>)[\s\S])*?google-analytics(?:(?!<\/script>)[\s\S])*?<\/script>/g,
        "",
      );
    const sdk = `<link rel="icon" href="data:,"><script>window._gaq=[]</script><script src="${up}_sdk/utilora-sdk.js"></script>`;
    // Minified pages have no head element; a leading script still runs first.
    return clean.includes("</head>")
      ? inject(clean, sdk)
      : clean.replace(/^(<!doctype[^>]*>)?/i, `$1${sdk}`);
  });
  entryFor(g, source, { entry: `${g.slug}/${g.entry}`, sections: g.man });
}

// Space Huggers draws a debug watermark by default.
edit(join(out, "space-huggers/engine/engineDebug.js"), (code) => {
  if (!code.includes("showWatermark = 1"))
    throw new Error("watermark patch no longer applies");
  return code.replace("showWatermark = 1", "showWatermark = 0");
});

if (skipped.length)
  console.log(`skipped (no instructions or duplicate): ${skipped.join(", ")}`);
writeFileSync(
  join(root, "../web/lib/play/registry.generated.json"),
  `${JSON.stringify(registry, null, 1)}\n`,
);
skin();
await import("./headers.mjs");
console.log(
  `imported ${registry.length} games from ${approved.length} sources`,
);
