// Turns the chosen demos into finished pages and writes collected.json.
//   node scripts/effects/collect/import.mjs <clones> <kit>
// See README.md in this folder. Run build.ts and posters.ts afterwards.
import { dirname } from "node:path";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  existsSync,
  globSync,
} from "node:fs";
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
const [SRC, KIT] = process.argv.slice(2);
if (!KIT) throw Error("usage: import.mjs <clones> <kit>");
const HERE = import.meta.dirname + "/",
  U = HERE + "../../../",
  PUB = U + "apps/web/public/design/effects/";
const J = (p) => JSON.parse(readFileSync(p, "utf8"));
// For demos whose own description only repeats the name.
const SUMMARIES = {
  "magicui-bento":
    "A grid of feature tiles with moving content inside each tile.",
  "animata-arrow-button":
    "A pill button whose arrow slides in when the pointer is over it.",
  "animata-reminder-widget":
    "A checklist tile in the style of a home screen widget.",
  "smoothui-faq-1": "Questions and answers with category tabs.",
  "smoothui-faq-2": "Questions that open and close to show the answer.",
  "smoothui-faq-3": "Questions that open and close, with a search field.",
  "smoothui-header-5":
    "A light page header with a title, a text and two buttons.",
  "smoothui-island-ruler":
    "A dark weather island that opens to a ruler for setting a timer.",
  "smoothui-split-activity": "A status pill that splits into two parts.",
  "fancy-animated-gradient": "Colour cards with a gradient that keeps moving.",
  "fancy-element-along-svg-path": "A picture that travels along a curved line.",
  "eldoraui-holographic-card":
    "A card with a holographic shine that follows the pointer.",
  "eldoraui-holographic-card-2":
    "A second version of the card with a holographic shine.",
  "eldoraui-holographic-card-3":
    "A third version of the card with a holographic shine.",
  "motionprimitives-animated-tabs-hover":
    "Tabs with a highlight that slides to the one under the pointer.",
  "magicui-meteors": "Meteors that fall across the background.",
};

rmSync(PUB + "code", { recursive: true, force: true });
for (const d of ["pages", "code", "vendor", "licenses"])
  mkdirSync(PUB + d, { recursive: true });
const req = createRequire(U + "package.json");
const prettier = req("prettier");
const LIB = {
  uiverse: [
    "Uiverse",
    "uiverse-io_galaxy",
    "https://github.com/uiverse-io/galaxy",
    "MIT",
  ],
  magicui: [
    "Magic UI",
    "magicuidesign_magicui",
    "https://github.com/magicuidesign/magicui",
    "MIT",
  ],
  smoothui: [
    "SmoothUI",
    "educlopez_smoothui",
    "https://github.com/educlopez/smoothui",
    "MIT",
  ],
  kokonutui: [
    "KokonutUI",
    "kokonut-labs_kokonutui",
    "https://github.com/kokonut-labs/kokonutui",
    "MIT",
  ],
  animata: [
    "Animata",
    "codse_animata",
    "https://github.com/codse/animata",
    "MIT",
  ],
  cultui: [
    "Cult UI",
    "nolly-studio_cult-ui",
    "https://github.com/nolly-studio/cult-ui",
    "MIT",
  ],
  fancy: [
    "Fancy Components",
    "danielpetho_fancy",
    "https://github.com/danielpetho/fancy",
    "MIT",
  ],
  motionprimitives: [
    "Motion Primitives",
    "ibelick_motion-primitives",
    "https://github.com/ibelick/motion-primitives",
    "MIT",
  ],
  eldoraui: [
    "Eldora UI",
    "karthikmudunuri_eldoraui",
    "https://github.com/karthikmudunuri/eldoraui",
    "MIT",
  ],
  yui540: [
    "yui540",
    "yui540_css-animations",
    "https://github.com/yui540/css-animations",
    "MIT",
  ],
  aos: ["AOS", "michalsnik_aos", "https://github.com/michalsnik/aos", "MIT"],
};
const sources = {};
for (const [k, [title, dir, repo, license]] of Object.entries(LIB)) {
  const f = globSync("LICEN[SC]E*", { cwd: SRC + "/" + dir })[0];
  const text = readFileSync(`${SRC}/${dir}/${f}`, "utf8").trim();
  if (!/Permission is hereby granted, free of charge/.test(text))
    throw Error("licence " + k);
  writeFileSync(`${PUB}licenses/${k}.txt`, text + "\n");
  sources[k] = {
    title,
    repo,
    license,
    commit: execSync(`git -C ${SRC}/${dir} rev-parse HEAD`).toString().trim(),
    holder: text.match(/Copyright \(c\)[^\n]*/i)[0],
    text,
  };
}
const names = new Set(
  J(U + "packages/tool-registry/effects/catalog.json")
    .filter((e) => (!["utilora", "gl-transitions"].includes(e.source) ? 0 : 1))
    .map((e) => e.name.toLowerCase()),
);
const ids = new Set();
const fit = J(HERE + "data/fit.json");
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const items = [];
const uniq = (name, lib, more = "") => {
  let n = name;
  if (names.has(n.toLowerCase())) n = `${name} (${more || LIB[lib][0]})`;
  for (let i = 2; names.has(n.toLowerCase()); i++)
    n = `${name} (${LIB[lib][0]} ${i})`;
  names.add(n.toLowerCase());
  return n;
};
const notice = (it, s, deps = []) => `<!--
${`${it.name} by ${it.author}, from ${s.title}`.replace(/--/g, "- -")}
${it.url}
Demo pictures were replaced with public domain ones.${it.change ? " " + it.change : ""}
${deps.length ? `This page also contains ${deps.join(", ")}. Their notices: "/design/effects/licenses/packages.txt"\n` : ""}
${s.text.replace(/--/g, "- -")}
-->`;
const head = (it, cls = "") => `<!doctype html>
<html lang="en"${cls ? ` class="${cls}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(it.name)}</title>`;
const CALM = `@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`;
const add = (it, html, code) => {
  if (ids.has(it.id)) throw Error("id " + it.id);
  ids.add(it.id);
  delete it.change;
  items.push(it);
  writeFileSync(`${PUB}pages/${it.id}.html`, html);
  if (code) writeFileSync(`${PUB}code/${it.id}.json`, JSON.stringify(code));
};
const sent = (s) => s[0].toUpperCase() + s.slice(1).toLowerCase();

/* ---- Uiverse ---- */
{
  const s = sources.uiverse;
  /** Author, tags, markup and style of one Uiverse file. */
  const parse = (file) => {
    const t = readFileSync(`${SRC}/${LIB.uiverse[1]}/${file}`, "utf8");
    const c =
      t.match(
        /<!--\s*From Uiverse\.io by ([\w.-]+)\s*(?:-\s*(?:Tags:)?\s*([^>]*?))?\s*-->/,
      ) ||
      t.match(
        /\/\*\s*From Uiverse\.io by ([\w.-]+)\s*(?:-\s*Tags:\s*([\s\S]*?))?\*\//,
      );
    return {
      file,
      author: c[1],
      tags: (c[2] || "")
        .split(",")
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean),
      css: [...t.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
        .map((m) => m[1])
        .join("\n")
        .replace(/\/\*\s*From Uiverse[\s\S]*?\*\//, "")
        .trim(),
      html: t
        .replace(/<style[^>]*>[\s\S]*?<\/style>/g, "")
        .replace(/<!--\s*From Uiverse[\s\S]*?-->/, "")
        .trim(),
    };
  };
  const K = {
    buttons: ["button", "buttons"],
    cards: ["card", "cards"],
    loaders: ["loader", "loaders"],
    toggles: ["switch", "toggles"],
    forms: ["form", "forms"],
    inputs: ["input field", "forms"],
    notices: ["notification", "cards"],
    tooltips: ["tooltip", "components"],
  };
  for (const k of J(HERE + "data/uiverse.json")) {
    const x = parse(k.file);
    const slug = x.file
      .split("/")
      .at(-1)
      .replace(/\.html$/, "")
      .replace(/^[^_]*_/, "")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-");
    const id = ids.has("uiverse-" + slug)
      ? `uiverse-${slug}-${x.author.toLowerCase()}`
      : "uiverse-" + slug;
    const [word, subject] = K[k.kind];
    const nm =
      k.name ??
      sent(slug.replace(/-\d+$/, "").replaceAll("-", " ")) + " " + word;
    const skip = new Set([
      "button",
      "buttons",
      "hover",
      "animation",
      "card",
      "cards",
      "loader",
      "loaders",
      "switch",
      "switches",
      "checkbox",
      "input",
      "form",
      "simple",
      "html",
      "css",
      "animated",
      "tailwindcss",
      "cool",
      "new",
    ]);
    const tags = [...new Set(x.tags.map((t) => t.toLowerCase()))]
      .filter((t) => !skip.has(t) && t.length < 26 && /^[\w &/+-]+$/.test(t))
      .slice(0, 6);
    const trig = [];
    if (k.loop > 0.003) trig.push("loop");
    if (k.hov > 0.004) trig.push("pointer");
    if (k.clk > 0.004 || ["toggles", "forms", "inputs"].includes(k.kind))
      trig.push("click");
    if (!trig.length) trig.push(k.kind === "loaders" ? "loop" : "pointer");
    if (k.kind === "loaders")
      trig.sort((a, b) => (b === "loop") - (a === "loop"));
    else if (k.kind === "toggles")
      trig.sort((a, b) => (b === "click") - (a === "click"));
    else
      trig.sort(
        (a, b) =>
          ({ loop: k.loop, pointer: k.hov, click: k.clk * 0.8 })[b] -
          { loop: k.loop, pointer: k.hov, click: k.clk * 0.8 }[a],
      );
    const act = {
      loop: "It moves by itself",
      pointer: "Hover it",
      click: "Click it",
    }[trig[0]];
    const it = {
      id,
      name: uniq(nm, "uiverse", x.author),
      summary: `${sent(word)} in ${/<svg/.test(x.html) ? "HTML, CSS and SVG" : "HTML and CSS"}, no script. ${act}.${tags.length ? ` Style: ${tags.slice(0, 4).join(", ")}.` : ""}`,
      triggers: trig,
      subject,
      tech: /<svg/.test(x.html) ? ["CSS", "SVG"] : ["CSS"],
      tags: [word, ...tags],
      author: x.author,
      source: "uiverse",
      license: "MIT",
      autoplay:
        trig[0] === "loop" ? "none" : trig[0] === "pointer" ? "hover" : "click",
      url: `${s.repo}/blob/${s.commit}/${x.file.split("/").map(encodeURIComponent).join("/")}`,
    };
    const w = Math.max(k.w, 60),
      h = Math.max(k.h, 40);
    const z = Math.max(1, Math.min(3, 360 / w, 250 / h));
    const fmt = async (t, p) => {
      try {
        return (await prettier.format(t, { parser: p })).trim();
      } catch {
        return t.trim();
      }
    };
    let css = x.css
      .replace(/<\/style/gi, "")
      .replace(/@import\s+(url\([^)]*\)|"[^"]*"|'[^']*')[^;]*;/g, "");
    css = await fmt(css, "css");
    const body = await fmt(
      x.html
        .replace(/<style[\s\S]*?<\/style>/g, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/\son\w+="[^"]*"/g, "")
        .replace(/href="(?:https?:)?\/\/[^"]*"/g, 'href="#"'),
      "html",
    );
    const bg = k.dark ? "#212121" : "#e8e8e8";
    add(
      it,
      `${head(it)}
${notice(it, s)}
<style data-page>
* { box-sizing: border-box; }
html { background: ${bg}; color: #111; }
body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; font-family: system-ui, sans-serif; overflow-x: hidden; }
@media (min-width: 600px) { body { zoom: ${z.toFixed(2)}; min-height: ${(100 / z).toFixed(2)}vh; } }
${CALM}
</style>
<style>
${css}
</style>
</head>
<body>
${body}
</body>
</html>
`,
    );
  }
}

/* ---- yui540 ---- */
{
  const s = sources.yui540;
  for (const { file: f, name, summary } of J(HERE + "data/yui540.json")) {
    let t = readFileSync(`${SRC}/yui540_css-animations/${f}.html`, "utf8");
    // The drawings beside the page go into the page.
    t = t.replace(/\.\/([\w-]+)\.(svg|png)/g, (_, file, type) => {
      const data = readFileSync(
        `${SRC}/yui540_css-animations/${dirname(f)}/${file}.${type}`,
      );
      return `data:image/${type === "svg" ? "svg+xml" : type};base64,${data.toString("base64")}`;
    });
    const css = await prettier.format(
      [...t.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
        .map((m) => m[1])
        .join("\n")
        // Without web fonts: pages load nothing from other sites.
        .replace(/@import\s+url\([^)]*\);/g, ""),
      { parser: "css" },
    );
    let body = t.match(/<body[^>]*>([\s\S]*)<\/body>/)[1];
    const js = [...body.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => m[1])
      .join("\n");
    if (js) console.log("js in", f, js.length);
    const it = {
      id: "yui540-" + name.toLowerCase().replaceAll(" ", "-"),
      name: uniq(name, "yui540"),
      summary: `${summary} HTML and CSS only.`,
      triggers: ["loop"],
      subject: /icon|like|bookmark|flip/i.test(name)
        ? "components"
        : /wipe|sweep|zip/i.test(name)
          ? "layout"
          : "motion",
      tech: /<svg/.test(body) ? ["CSS", "SVG"] : ["CSS"],
      tags: [
        "css animation",
        ...(/wipe|sweep|zip/i.test(name)
          ? ["page transition", "wipe"]
          : ["motion graphic"]),
      ],
      author: "yui540",
      source: "yui540",
      license: "MIT",
      autoplay: "replay",
      url: `${s.repo}/blob/${s.commit}/${f}.html`,
      change: "The markup was formatted and drawings were embedded.",
    };
    add(
      it,
      `${head(it)}\n${notice(it, s)}\n<style data-page>\n* { box-sizing: border-box; }\nbody { margin: 0; }\n@media (min-width: 600px) { body { zoom: 1.35; } }\n${CALM}\n</style>\n<style>\n${css.trim()}\n</style>\n</head>\n<body>\n${(await prettier.format(body.replace(/<!--[\s\S]*?-->/g, ""), { parser: "html" })).trim()}\n</body>\n</html>\n`,
    );
  }
}

/* ---- AOS ---- */
{
  const s = sources.aos;
  const css = readFileSync(KIT + "/node_modules/aos/dist/aos.css", "utf8"),
    js = readFileSync(KIT + "/node_modules/aos/dist/aos.js", "utf8");
  writeFileSync(PUB + "vendor/aos.js", js);
  const pics = J(U + "scripts/effects/pictures.json");
  const list =
    "fade fade-up fade-down fade-right fade-left fade-up-right fade-up-left fade-down-right fade-down-left zoom-in zoom-in-up zoom-in-down zoom-in-right zoom-in-left zoom-out zoom-out-up zoom-out-down zoom-out-right zoom-out-left slide-up slide-down slide-right slide-left flip-left flip-right flip-up flip-down".split(
      " ",
    );
  list.forEach((a, n) => {
    const label = sent(a.replaceAll("-", " "));
    const it = {
      id: "aos-" + a,
      name: uniq(label + " on scroll", "aos"),
      summary: `Pictures ${a.split("-")[0] === "fade" ? "fade" : a.split("-")[0] === "zoom" ? "zoom" : a.split("-")[0] === "slide" ? "slide" : "flip"} into place${a.includes("-") ? ` (${a.replace(/^[a-z]+-/, "").replaceAll("-", " ")})` : ""} as they enter the window. Add data-aos="${a}" to any element.`,
      triggers: ["scroll"],
      subject: "images",
      tech: ["CSS", "JavaScript"],
      tags: ["scroll reveal", "on scroll", "aos", a],
      author: "Michał Sajnóg",
      source: "aos",
      license: "MIT",
      autoplay: "scroll",
      url: `${s.repo}/blob/${s.commit}/src/sass/_animations.scss`,
      change: "The library is unchanged; Utilora wrote the demo around it.",
      ownDemo: true,
    };
    const cards = Array.from({ length: 9 }, (_, i) => {
      const p = pics[(n * 2 + i) % pics.length];
      return `  <img data-aos="${a}"${i % 3 ? ` data-aos-delay="${(i % 3) * 100}"` : ""} src="/design/effects/img/${p.key}.webp" alt="">`;
    }).join("\n");
    add(
      it,
      `${head(it)}\n${notice(it, s)}\n<style>\n* { box-sizing: border-box; }\nhtml { background: #f7f7f7; color: #181818; }\nbody { margin: 0; overflow-x: hidden; font: 500 16px/1.2 system-ui, sans-serif; }\nh1 { display: grid; place-items: center; height: 60vh; margin: 0; font-size: clamp(2.5rem, 9vw, 6.5rem); font-weight: 540; letter-spacing: -0.05em; }\nmain { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 5vh 24px; max-width: 1100px; margin: auto; padding: 0 24px 30vh; }\nimg { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; border-radius: 20px; }\n</style>\n<style data-library>\n${css}\n</style>\n</head>\n<body>\n<h1>${label}</h1>\n<main>\n${cards}\n</main>\n<script src="/design/effects/vendor/aos.js"></script>\n<script>\nAOS.init({\n  duration: 900,\n  easing: "ease-out-quart",\n  disable: matchMedia("(prefers-reduced-motion: reduce)").matches,\n});\n</script>\n</body>\n</html>\n`,
    );
    delete it.ownDemo;
  });
}

/* ---- React ---- */
const pkg = (n) => J(`${KIT}/node_modules/${n}/package.json`);
const used = new Set([
  "react",
  "react-dom",
  "scheduler",
  "motion",
  "framer-motion",
  "motion-dom",
  "motion-utils",
  "tailwindcss",
  "tw-animate-css",
]);
for (const f of ["react", "motion"])
  writeFileSync(
    `${PUB}vendor/${f}.js`,
    readFileSync(`${KIT}/out/${f}.js`, "utf8").replace(
      /<\/script/g,
      "<\\/script",
    ),
  );
const ok = new Map(J(HERE + "data/react.json").map((x) => [x.lib + x.file, x]));
const DOC = {
  magicui: "apps/www/content/docs/**/*.mdx",
  animata: "content/docs/**/*.mdx",
  smoothui: "apps/docs/content/docs/**/*.mdx",
  fancy: "src/content/docs/**/*.mdx",
  cultui: "apps/www/content/docs/**/*.mdx",
  kokonutui: "content/docs/**/*.mdx",
  eldoraui: "apps/www/content/docs/**/*.mdx",
  motionprimitives: "app/docs/*/page.mdx",
};
const KIND = [
  [
    /chart|graph|sparkline|heatmap|-line$|gauge|waterfall|stream-funnel|metric|uptime/,
    "charts",
  ],
  [/loader|loading|skeleton|spinner|progress(?!ive)/, "loaders"],
  [/button|-lift$|cta(?!-\d)/, "buttons"],
  [/toggle|switch|checkbox/, "toggles"],
  [
    /background|aurora|particles|grid(?!-loader)|meteors|dot-field|flow-field|stars|terrain|dither(?!-(card|image|text))|ripple$|noise|beam$|prism|veil|wake|bokeh|surface$|tide|current-card|ember|dunes|loom|loupe|mesh|mist|wave|silk|orbit$|rain|halftone|cosmos|hills|jade|lagoon|liquid-metal|cluster|basin|pool|floor|coast|knot|pixel-flow|raster|solar-blinds|spectral|tunnel|window-light|fractal|bands|warp|globe|swell|core$|shader|vault|peak-halo|lunar|sector-scan|sdf|transition|echo-basin|blur-t|pearl|chroma|iris-folds|magnetic-field|allocation-halo|aperture-blur/,
    "background",
  ],
  [
    /text|type|letter|word|ticker|number|scramble|heading|title|digit|font|cut-reveal|counter|kinetic|gibberish|swap-text|underline|shimmer-sweep|roll|double-underline|micro-scale|fade-through|crossfade|ascii|ransom|meadow|short-slide|glyph|pixel-(heading|paragraph)|cycle|blur-out|soft-blur|spring-scale|split/,
    "text",
  ],
  [
    /image|photo|picture|gallery|carousel|lens|print|vhs|album|orbital|comparison|parallax|coverflow|lightbox|peelable|fanned|pinboard|parallax/,
    "images",
  ],
  [
    /input|form|field|select|combobox|textarea|otp|search|picker|slider|upload|prompt|composer|calendar|signature|amount|seat/,
    "forms",
  ],
  [/card|pass$|ticket|bento|widget|wallet|pricing/, "cards"],
  [
    /scroll|marquee|stack|css-box|motion-path|gravity|float$|screensaver|circling|along/,
    "layout",
  ],
];
for (const lib of Object.keys(DOC)) {
  const s = sources[lib];
  const docs = {};
  for (const f of globSync(DOC[lib], { cwd: SRC + "/" + LIB[lib][1] })) {
    const t = readFileSync(`${SRC}/${LIB[lib][1]}/${f}`, "utf8");
    const slug =
      lib === "motionprimitives"
        ? f.split("/").at(-2)
        : f.split("/").at(-1).replace(".mdx", "");
    const title = t
        .match(/title:\s*['"]?(.+?)['"]?,?\s*$/m)?.[1]
        .replace(/ - Motion-Primitives/i, ""),
      d = t.match(
        /description:\s*(?:>-?\s*\n\s*|\n?\s*)['"]?(.+?)['"]?,?\s*$/m,
      )?.[1];
    if (title) docs[slug] = { title, d };
  }
  writeFileSync(
    `${PUB}code/theme-${lib}.css`,
    readFileSync(`${KIT}/out/theme-${lib}.css`, "utf8"),
  );
  for (const x of J(`${KIT}/fin/${lib}.json`)) {
    const m = ok.get(lib + x.file);
    let base = x.file
      .split("/")
      .at(-1)
      .replace(/\.stories|\.tsx/g, "")
      .replace(/-demo(?=-|$)/, "")
      .replace(/-example$/, "");
    let doc,
      k = base;
    while (k && !(doc = docs[k]))
      k = k.includes("-") ? k.slice(0, k.lastIndexOf("-")) : "";
    if (!doc) {
      const g = Object.keys(docs)
        .filter((d) => base.includes(d))
        .sort((a, b) => b.length - a.length)[0];
      if (g) {
        doc = docs[g];
        k = g;
      }
    }
    let rest = doc
      ? base.replace(k, "").replace(/^-|-$/g, "").replaceAll("-", " ")
      : "";
    if (/^(basic|1)$/.test(rest)) rest = "";
    const title = (
      doc?.title && doc.title.length < 46
        ? doc.title
        : base.replaceAll("-", " ")
    ).replace(/ (Demo|Component)$/i, "");
    let name = sent(title)
      .replace(/\bai\b/gi, "AI")
      .replace(/\b3d\b/gi, "3D")
      .replace(/\bsvg\b/gi, "SVG")
      .replace(/\bcss\b/gi, "CSS")
      .replace(/\bsdf\b/gi, "SDF")
      .replace(/\bvhs\b/gi, "VHS")
      .replace(/\bvpn\b/gi, "VPN")
      .replace(/\bcta\b/gi, "CTA")
      .replace(/\bfaq\b/gi, "FAQ")
      .replace(/\bgif\b/gi, "GIF");
    if (rest) name += /^\d+$/.test(rest) ? ` ${rest}` : `, ${rest}`;
    let sum = (doc?.d ?? `${name}.`).replace(/\\?"/g, "'");
    if (sum.length > 210) {
      const c = sum.slice(0, 210);
      const at = c.lastIndexOf(". ");
      sum = at > 50 ? c.slice(0, at + 1) : c.slice(0, c.lastIndexOf(" ")) + ".";
    }
    sum = sum.replace(/\s*\.?$/, ".");
    const id =
      `${lib}-${lib === "motionprimitives" || lib === "animata" ? base : base}`
        .replace(/[^a-z0-9-]/gi, "-")
        .toLowerCase();
    const slug = base + " " + x.file.split("/").slice(-3, -1).join("/");
    let subject =
      lib === "kokonutui" && /^ai-/.test(base)
        ? /text-loading/.test(base)
          ? "text"
          : "components"
        : KIND.find(([r]) => r.test(base))?.[1];
    if (lib === "animata" || lib === "fancy" || lib === "motionprimitives") {
      const d = x.file.split("/").at(-2);
      subject =
        {
          background: "background",
          button: "buttons",
          card: "cards",
          "bento-grid": "cards",
          carousel: "images",
          image: "images",
          inputs: "forms",
          text: "text",
          scroll: "layout",
          widget: "cards",
          blocks: "layout",
          physics: "motion",
          filter: "motion",
          cursor: "cursor",
        }[d] ?? subject;
    }
    if (/cursor|pointer(?!-)|trail|cool-mode/.test(base)) subject = "cursor";
    if (/^stats|features|team|pricing|header|faq|hero/.test(base))
      subject = "layout";
    subject ??= "components";
    const trig = [];
    const scr =
      (m.scr > 0.02 && m.sc) ||
      /scroll(?!-area)|parallax-layers|lens-archive|stacking-cards|aperture-reveal/.test(
        base,
      ) ||
      (/scroll|css-box-scroll/.test(x.file.split("/").at(-2)) && m.sc);
    if (scr) trig.push("scroll");
    const cand = [
      ["loop", m.loop ?? 0],
      ["pointer", m.hov ?? 0],
      ["click", (m.clk ?? 0) * 0.9],
    ]
      .filter((c) => c[1] > 0.006)
      .sort((a, b) => b[1] - a[1]);
    if (
      /drag|swipe|slider|sortable|crop|unlock|peel|dial|kanban|comparison|scrub|draw|signature|trimmer/.test(
        base,
      )
    )
      trig.push("drag");
    if (subject === "background" && (m.loop ?? 0) > 0.006) trig.push("loop");
    for (const [c] of cand) if (!trig.includes(c)) trig.push(c);
    if (m.btn && !trig.includes("click")) trig.push("click");
    if (!trig.length) trig.push("pointer");
    const code = Object.values(x.src).join("\n");
    const tech = ["React"];
    if (
      /getContext\(.(webgl|experimental)|from "three|from "ogl|shaders-react|cobe/.test(
        code,
      )
    )
      tech.push("WebGL");
    else if (m.canvas) tech.push("Canvas");
    if (x.motion) tech.push("Motion");
    tech.push("Tailwind");
    const npm = [
      ...new Set(
        [...code.matchAll(/(?:from|import)\s*\(?["']([^."'][^"']*)["']/g)].map(
          (q) =>
            q[1].startsWith("@")
              ? q[1].split("/").slice(0, 2).join("/")
              : q[1].split("/")[0],
        ),
      ),
    ]
      .filter(
        (n) =>
          existsSync(`${KIT}/node_modules/${n}/package.json`) &&
          !["react", "react-dom", "tailwindcss", "next"].includes(n),
      )
      .sort();
    for (const d of x.deps) used.add(d);
    const auto = trig[0] === "loop" ? "none" : trig[0];
    const it = {
      id,
      name: uniq(name, lib),
      summary: SUMMARIES[id] ?? sum,
      triggers: trig,
      subject,
      tech,
      tags: [
        ...new Set([
          ...base.split("-").filter((w) => w.length > 2),
          ...(doc ? k.split("-") : []).filter((w) => w.length > 2),
          "react",
        ]),
      ],
      author: s.title,
      source: lib,
      license: "MIT",
      autoplay: auto,
      url: `${s.repo}/blob/${s.commit}/${x.file}`,
    };
    if (names.size < 0) console.log(slug);
    const F = fit[id] ?? {};
    const bg = F.bg ?? (m.dark ? "#0b0b0c" : "#ffffff");
    const deps = [
      "React" + (x.motion ? " and Motion" : ""),
      ...x.deps.filter(
        (d) =>
          !/^(react-dom|motion|framer-motion|motion-dom|motion-utils|@radix-ui\/.*|d3-.*|tslib)$/.test(
            d,
          ),
      ),
      ...(x.deps.some((d) => d.startsWith("@radix-ui")) ? ["Radix UI"] : []),
      ...(x.deps.some((d) => d.startsWith("d3-")) ? ["D3"] : []),
    ];
    add(
      it,
      `${head(it, m.dark ? "dark" : "")}
${notice({ ...it, change: "Bundled for the browser." }, s, deps)}
<style>${x.css.replace(/<\/style/gi, "")}</style>
<style>
html { background: ${bg}; color: ${m.dark ? "#fafafa" : "#111"}; }
body { margin: 0; background: none; overflow-x: hidden; }
#root { min-height: 100vh; display: grid; place-items: center; grid-template-columns: minmax(0, 1fr); }
${F.zoom > 1 ? `@media (min-width: 600px) { #root { zoom: ${F.zoom}; min-height: ${(100 / F.zoom).toFixed(2)}vh; } }\n` : ""}${CALM}
</style>
</head>
<body>
<div id="root"></div>
<script src="/design/effects/vendor/react.js"></script>
${x.motion ? '<script src="/design/effects/vendor/motion.js"></script>\n' : ""}<script>${x.js
        .replace(/<\/script/g, "<\\/script")
        .replace(/<\/body/g, "<\\/body")
        .trim()}</script>
</body>
</html>
`,
      { lib, demo: x.file, npm, files: x.src },
    );
  }
}
const lic = (n) => {
  const f = globSync("{LICEN[SC]E,licen[sc]e,License,COPYING,UNLICENSE}*", {
    cwd: KIT + "/node_modules/" + n,
  })[0];
  return f
    ? readFileSync(`${KIT}/node_modules/${n}/${f}`, "utf8").trim()
    : null;
};
const by = new Map();
for (const n of [...used].sort()) {
  const p = pkg(n);
  const t =
    lic(n) ??
    `${p.license}. The package has no licence file. Author: ${typeof p.author === "string" ? p.author : (p.author?.name ?? p.repository?.url ?? p.homepage)}`;
  const e = by.get(t) ?? [];
  e.push(`${n} ${p.version} (${p.license})`);
  by.set(t, e);
}
writeFileSync(
  `${PUB}licenses/packages.txt`,
  "Software that is part of the collected React demos on this site.\n\n" +
    [...by]
      .map(([t, n]) => `${"=".repeat(70)}\n${n.join("\n")}\n\n${t}\n`)
      .join("\n"),
);
for (const k in sources) delete sources[k].text;
writeFileSync(HERE + "../collected.json", JSON.stringify({ sources, items }));
const c = (f) =>
  Object.entries(
    items.reduce((o, x) => {
      for (const v of [].concat(f(x))) o[v] = (o[v] || 0) + 1;
      return o;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .map((e) => e.join(" "))
    .join(", ");
console.log(
  items.length,
  "|",
  c((x) => x.source),
  "|",
  c((x) => x.subject),
  "|",
  c((x) => x.triggers),
  "| first",
  c((x) => x.triggers[0]),
);
