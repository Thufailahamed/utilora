// Measure the design of captured Discover homepages with local Chrome.
// Usage: node scripts/discover/inspect.mjs <output-directory> [slug ...]
// Records computed styles, rendered fonts, detected libraries and page weight,
// and saves scrolled and phone views. Nothing is inferred beyond those signals.
// Review the output, then run design.mjs.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { catalog, each, hideCookieNotices, launch, open } from "./browser.mjs";

const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error("Pass an output directory.");
mkdirSync(out, { recursive: true });
const captured = JSON.parse(
  readFileSync(
    new URL(
      "../../packages/tool-registry/discover/captures.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const browser = await launch();

// Runs in the page.
function measure() {
  const canvas = new OffscreenCanvas(1, 1).getContext("2d", {
    willReadFrequently: true,
  });
  const rgba = (value) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = value;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data];
  };
  const hex = (value) => {
    const [r, g, b, a] = rgba(value);
    return a < 200
      ? null
      : "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (
      r.width > 4 &&
      r.height > 4 &&
      r.bottom > 0 &&
      r.top < innerHeight * 3 &&
      s.visibility === "visible" &&
      Number(s.opacity) > 0.3
    );
  };
  const add = (map, key, weight) =>
    key && map.set(key, (map.get(key) ?? 0) + weight);
  const ranked = (map) => {
    const total = [...map.values()].reduce((a, b) => a + b, 0) || 1;
    return [...map]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([value, weight]) => [value, Number((weight / total).toFixed(3))]);
  };
  const backgrounds = new Map();
  for (let x = 12; x < innerWidth; x += 32)
    for (let y = 12; y < innerHeight; y += 32) {
      let el = document.elementFromPoint(x, y);
      let color = null;
      while (el && !color) {
        color = hex(getComputedStyle(el).backgroundColor);
        el = el.parentElement;
      }
      add(backgrounds, color ?? "#ffffff", 1);
    }
  const text = new Map();
  const sizes = new Map();
  const radii = new Map();
  const elements = [...document.querySelectorAll("body *")].slice(0, 6000);
  let heading, buttonEl;
  let headingSize = 0;
  let buttonScore = 0;
  for (const el of elements) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent.trim())
      .join(" ")
      .trim();
    if (own.length > 1) {
      add(text, hex(s.color), own.length);
      const size = parseFloat(s.fontSize);
      if (own.length > 30) add(sizes, size, own.length);
      const weight = size + (/^H1$/.test(el.tagName) ? 6 : 0);
      if (r.top < innerHeight * 1.2 && own.length > 2 && weight > headingSize) {
        heading = el;
        headingSize = weight;
      }
    }
    const radius = parseFloat(s.borderTopLeftRadius);
    if (radius > 1 && r.width > 40 && r.height > 24)
      add(
        radii,
        Math.round(Math.min(radius, Math.min(r.width, r.height) / 2)),
        1,
      );
    const label = el.innerText?.trim() ?? "";
    if (
      (el.matches("button,a,[role=button],input[type=submit]") ||
        /btn|button/i.test(String(el.className))) &&
      hex(s.backgroundColor) &&
      label &&
      label.length < 32 &&
      !label.includes("\n") &&
      r.height >= 26 &&
      r.height <= 84 &&
      r.width >= 50 &&
      r.width <= 420 &&
      r.top < innerHeight * 1.5
    ) {
      const [red, green, blue] = rgba(s.backgroundColor);
      const chroma = Math.max(red, green, blue) - Math.min(red, green, blue);
      const contrast = hex(s.backgroundColor) !== "#ffffff" ? 60 : 0;
      const score = chroma + contrast + r.height;
      if (score > buttonScore) {
        buttonScore = score;
        buttonEl = el;
      }
    }
  }
  const type = (el) => {
    if (!el) return null;
    const s = getComputedStyle(el);
    const size = parseFloat(s.fontSize);
    return {
      size: Math.round(size * 10) / 10,
      weight: Number(s.fontWeight),
      line:
        s.lineHeight === "normal"
          ? null
          : Number((parseFloat(s.lineHeight) / size).toFixed(2)),
      tracking:
        s.letterSpacing === "normal"
          ? 0
          : Number((parseFloat(s.letterSpacing) / size).toFixed(3)),
    };
  };
  const reading = new Map([...sizes].filter(([v]) => v >= 11 && v <= 24));
  const bodySize = ranked(reading.size ? reading : sizes)[0]?.[0];
  const body = elements.find(
    (el) =>
      visible(el) &&
      parseFloat(getComputedStyle(el).fontSize) === bodySize &&
      [...el.childNodes].some(
        (n) => n.nodeType === 3 && n.textContent.trim().length > 30,
      ),
  );
  heading?.setAttribute("data-inspect", "heading");
  if (body && body !== heading) body.setAttribute("data-inspect", "body");
  const bs = buttonEl && getComputedStyle(buttonEl);
  const br = buttonEl?.getBoundingClientRect();
  const header = [...document.querySelectorAll("header,nav")].find(visible);
  let node = header;
  let pinned = false;
  while (node && node !== document.body) {
    if (["fixed", "sticky"].includes(getComputedStyle(node).position))
      pinned = true;
    node = node.parentElement;
  }
  const html = document.documentElement.outerHTML;
  const scripts = [...document.scripts].map((x) => x.src).join("\n");
  const w = window;
  const reactKey = elements
    .slice(0, 400)
    .some((el) => Object.keys(el).some((k) => k.startsWith("__react")));
  const generator =
    document.querySelector("meta[name=generator]")?.content ?? "";
  const tech = Object.entries({
    "Next.js": w.__NEXT_DATA__ || w.__next_f || /\/_next\/static/.test(html),
    Nuxt: w.__NUXT__ || w.useNuxtApp || /\/_nuxt\//.test(scripts),
    React: reactKey || w.React,
    Vue:
      w.__VUE__ ||
      elements.slice(0, 400).some((el) => el.__vue_app__ || el.__vue__),
    Svelte: elements
      .slice(0, 600)
      .some((el) => /\bsvelte-[a-z0-9]{5,}/.test(String(el.className))),
    Angular: document.querySelector("[ng-version]"),
    Astro: document.querySelector("astro-island") || /^Astro/.test(generator),
    Webflow: document.documentElement.dataset.wfSite,
    Framer: /^Framer/.test(generator),
    WordPress:
      /wp-content|wp-includes/.test(html) || /^WordPress/.test(generator),
    Drupal: w.Drupal || /^Drupal/.test(generator),
    MediaWiki: /^MediaWiki/.test(generator),
    Shopify: w.Shopify?.shop,
    "Three.js": w.__THREE__,
    GSAP: w.gsap || w.TweenMax || /gsap/i.test(scripts),
    Lenis: w.lenis || document.documentElement.classList.contains("lenis"),
    jQuery: w.jQuery?.fn?.jquery,
    D3: w.d3?.version,
    Leaflet: w.L?.version,
    Bootstrap: w.bootstrap || w.jQuery?.fn?.modal,
    "Tailwind CSS": [
      ...document.adoptedStyleSheets,
      ...document.styleSheets,
    ].some((sheet) => {
      try {
        return [...sheet.cssRules].some((rule) =>
          rule.cssText.includes("--tw-"),
        );
      } catch {
        return false;
      }
    }),
  })
    .filter(([, found]) => found)
    .map(([name]) => name);
  const nav = header
    ? [
        ...new Set(
          [
            ...document.querySelectorAll(
              "header a,header button,nav a,nav button",
            ),
          ]
            .filter((el) => visible(el) && el.getBoundingClientRect().top < 200)
            .map((el) => el.innerText?.trim() ?? "")
            .filter((t) => /^[\p{L}][\p{L}\d &’'\-/.]{1,21}$/u.test(t)),
        ),
      ].slice(0, 7)
    : [];
  return {
    backgrounds: ranked(backgrounds),
    text: ranked(text),
    heading: type(heading),
    body: type(body),
    radii: ranked(radii).slice(0, 3),
    button: buttonEl && {
      background: hex(bs.backgroundColor),
      color: hex(bs.color),
      radius: Math.round(
        Math.min(parseFloat(bs.borderTopLeftRadius) || 0, br.height / 2),
      ),
      height: Math.round(br.height),
      weight: Number(bs.fontWeight),
      size: parseFloat(bs.fontSize),
    },
    pinned,
    nav,
    tech,
    screens: Number(
      (document.documentElement.scrollHeight / innerHeight).toFixed(1),
    ),
    media: {
      images: [...document.images].filter((i) => i.naturalWidth > 40).length,
      video: document.querySelectorAll("video").length,
      canvas: [...document.querySelectorAll("canvas")].filter(visible).length,
    },
    animations: document
      .getAnimations()
      .filter((a) => a.playState === "running").length,
    contexts: w.__contexts ? [...w.__contexts] : [],
  };
}
const luminanceOf = () => {
  let el = document.elementFromPoint(innerWidth / 2, innerHeight - 40);
  while (el) {
    const color = getComputedStyle(el).backgroundColor;
    if (!/, 0\)$|transparent/.test(color)) return color;
    el = el.parentElement;
  }
  return getComputedStyle(document.documentElement).backgroundColor;
};

const results = {};
await each(
  catalog.filter(
    (s) => captured[s.slug] && (!only.length || only.includes(s.slug)),
  ),
  3,
  async (site) => {
    const result = { date: new Date().toISOString().slice(0, 10) };
    try {
      let bytes = 0;
      let requests = 0;
      let cdp;
      const { page, context } = await open(browser, site, {
        idle: 8000,
        settle: 3500,
        before: async (target, ctx) => {
          await target.addInitScript(() => {
            window.__contexts = new Set();
            const original = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
              window.__contexts.add(kind);
              return original.call(this, kind, ...rest);
            };
          });
          cdp = await ctx.newCDPSession(target);
          await cdp.send("Network.enable");
          cdp.on("Network.loadingFinished", (event) => {
            bytes += event.encodedDataLength;
            requests += 1;
          });
        },
      });
      Object.assign(result, await page.evaluate(measure), {
        kilobytes: Math.round(bytes / 1024),
        requests,
      });
      await cdp.send("DOM.enable");
      await cdp.send("CSS.enable");
      const { root } = await cdp.send("DOM.getDocument");
      result.fonts = {};
      for (const role of ["heading", "body"]) {
        // Pages that rebuild text while animating can drop the node.
        const fonts = await cdp
          .send("DOM.querySelector", {
            nodeId: root.nodeId,
            selector: '[data-inspect="' + role + '"]',
          })
          .then(({ nodeId }) =>
            cdp.send("CSS.getPlatformFontsForNode", { nodeId }),
          )
          .then((found) => found.fonts)
          .catch(() => []);
        const top = fonts.sort((a, b) => b.glyphCount - a.glyphCount)[0];
        if (top)
          result.fonts[role] = { name: top.familyName, web: top.isCustomFont };
      }
      const light = await page.evaluate(luminanceOf);
      await page.emulateMedia({ colorScheme: "dark" });
      await page.waitForTimeout(500);
      result.followsDark = (await page.evaluate(luminanceOf)) !== light;
      await page.emulateMedia({ colorScheme: "light" });
      if (result.screens >= 1.8) {
        const height = result.screens * 1080;
        const stops = [Math.min(1080, height - 1080)];
        if (height > 3400) stops.push(Math.round((height - 1080) * 0.5));
        for (const [index, stop] of stops.entries()) {
          // Step down the page so content revealed on scroll has appeared.
          const from = await page.evaluate(() => scrollY);
          for (let i = 1; i <= 6; i += 1) {
            await page.mouse.wheel(0, (stop - from) / 6);
            await page.waitForTimeout(120);
          }
          await page.waitForTimeout(1400);
          await hideCookieNotices(page);
          await page.screenshot({
            path: join(out, site.slug + "-" + (index + 1) + ".png"),
            timeout: 30000,
          });
        }
      }
      await context.close();
      const phone = await open(browser, site, {
        idle: 6000,
        settle: 3000,
        viewport: { width: 390, height: 844 },
        context: { deviceScaleFactor: 2, isMobile: true, hasTouch: true },
      });
      result.fitsPhone = await phone.page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth + 2 &&
          innerWidth < 500,
      );
      await phone.page.screenshot({
        path: join(out, site.slug + "-phone.png"),
        timeout: 30000,
      });
      await phone.context.close();
    } catch (error) {
      result.error = String(error.message).split("\n")[0];
    }
    results[site.slug] = result;
    writeFileSync(
      join(out, "design-" + site.slug + ".json"),
      JSON.stringify(result, null, 2),
    );
    console.log(site.slug, result.error ?? "ok");
  },
);
// A stuck page can also block a clean close.
process.exit();
