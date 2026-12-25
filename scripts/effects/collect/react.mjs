// Bundles the chosen React demos of one library, without React and Motion.
//   cd <kit> && node <this file> <lib> <clones>
// Writes fin/<lib>.json and out/theme-<lib>.css in the current folder.
import {
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  statSync,
  globSync,
} from "node:fs";
import { join, dirname, relative, resolve, extname } from "node:path";
import { createRequire } from "node:module";
const kit = createRequire(process.cwd() + "/package.json");
const { build } = kit("esbuild");
const { compile, optimize } = await import(kit.resolve("@tailwindcss/node"));
const { Scanner } = kit("@tailwindcss/oxide");
const U = join(import.meta.dirname, "../../../");
const postcss = createRequire(
  U +
    globSync(
      "node_modules/.pnpm/postcss@8*/node_modules/postcss/package.json",
      { cwd: U },
    )[0],
)("postcss");
const S = resolve(process.argv[3]);
const pics = readdirSync(U + "apps/web/public/design/effects/img").filter((f) =>
  f.endsWith(".webp"),
);
const L = {
  magicui: {
    root: "magicuidesign_magicui/apps/www",
    css: "styles/globals.css",
    demos: "registry/example/*.tsx",
    alias: { "@/": "./" },
  },
  fancy: {
    root: "danielpetho_fancy",
    css: "src/app/globals.css",
    demos: "src/fancy/examples/**/*.tsx",
    alias: { "@/": "./src/" },
  },
  animata: {
    root: "codse_animata",
    css: "styles/theme.css",
    css0: "styles/globals.css",
    demos: "animata/**/*.stories.tsx",
    story: 1,
    alias: { "@/": "./" },
  },
  smoothui: {
    root: "educlopez_smoothui/apps/docs",
    css: "app/smoothui.css",
    css0: "app/global.css",
    demos: "examples/*.tsx",
    alias: {
      "@docs/": "./",
      "@repo/shadcn-ui/": "../../packages/shadcn-ui/",
      "@repo/": "../../packages/",
      "@smoothui/": "../../packages/",
      "@/components/": "../../packages/shadcn-ui/components/",
      "@/lib/": "../../packages/shadcn-ui/lib/",
      "@/": "./",
    },
  },
  kokonutui: {
    root: "kokonut-labs_kokonutui",
    css: "app/globals.css",
    demos: "components/kokonutui/*.tsx",
    alias: { "@/": "./" },
  },
  cultui: {
    root: "nolly-studio_cult-ui/apps/www",
    css: "styles/globals.css",
    demos: "registry/default/example/*-demo*.tsx",
    alias: { "@/": "./" },
  },
  eldoraui: {
    root: "karthikmudunuri_eldoraui/apps/www",
    css: "styles/globals.css",
    demos: "registry/example/*.tsx",
    alias: { "@/": "./" },
  },
  motionprimitives: {
    root: "ibelick_motion-primitives",
    css: "app/globals.css",
    demos: "app/docs/*/*.tsx",
    alias: { "@/": "./" },
  },
};
const name = process.argv[2],
  lib = L[name],
  root = join(S, lib.root);
const want = new Set(
  JSON.parse(readFileSync(join(import.meta.dirname, "data/react.json")))
    .filter((x) => x.lib === name)
    .map((x) => x.file),
);
const repo = lib.root.split("/")[0];
const EXT = [
  "",
  ".tsx",
  ".ts",
  ".jsx",
  ".js",
  "/index.tsx",
  "/index.ts",
  ".css",
];
const find = (p) => {
  for (const e of EXT) {
    const q = p + e;
    if (existsSync(q) && statSync(q).isFile()) return q;
  }
};
const GL =
  /^(react|react-dom|react-dom\/client|react\/jsx-runtime|motion\/react|framer-motion|motion|react\/jsx-dev-runtime)$/;
const stub = {
  "next/image": `import * as R from "react";export default function Image({src,fill,priority,quality,placeholder,blurDataURL,unoptimized,loader,style,...p}){return R.createElement("img",{src:src?.src??src,style:fill?{position:"absolute",inset:0,width:"100%",height:"100%",...style}:style,...p})}`,
  "next/link": `import * as R from "react";export default function Link({href,prefetch,replace,scroll,onClick,...p}){return R.createElement("a",{href:"#",...p,onClick:e=>{e.preventDefault();onClick?.(e)}})}`,
  "next-themes": `export const useTheme=()=>({theme:document.documentElement.classList.contains("dark")?"dark":"light",resolvedTheme:document.documentElement.classList.contains("dark")?"dark":"light",systemTheme:"light",setTheme:t=>document.documentElement.classList.toggle("dark",t==="dark")});export const ThemeProvider=p=>p.children;`,
  "next/dynamic": `import * as R from "react";export default f=>{const C=R.lazy(()=>Promise.resolve(f()).then(m=>m.default?m:{default:m}));return p=>R.createElement(R.Suspense,{fallback:null},R.createElement(C,p))}`,
  "next/navigation": `export const useRouter=()=>({push(){},replace(){},back(){}});export const usePathname=()=>"/";export const useSearchParams=()=>new URLSearchParams();`,
  process: `const p={env:{}};export default p;export const env=p.env;`,
  "demo-options": `export const DemoOptionsPanel=()=>null;export const DemoOptionSelect=()=>null;export const DemoOptionRange=()=>null;export const DemoOptionButton=()=>null;`,
  "posthog-js": `export default {capture(){}}`,
};
const picOf = (s) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return "/design/effects/img/" + pics[h % pics.length];
};
const clean = (t) => {
  t = t
    .replace(
      /(["'`(])((?:https?:)?\/\/[^"'`\s)\\]+?)(["'`)])/g,
      (m, a, u, b) => {
        if (/w3\.org/.test(u)) return m;
        if (
          /\.(png|jpe?g|webp|avif|gif)(\?|$)|unsplash|cosmos\.so|lummi\.ai|randomuser|placehold|scdn\.co|picsum|imagekit|cloudinary|pravatar|avatar|imgix|githubusercontent|pexels|dicebear|images?\./i.test(
            u,
          )
        )
          return a + picOf(u) + b;
        return m;
      },
    )
    .replace(
      /(["'`(])(\/[\w./@ -]+\.(?:png|jpe?g|webp|avif|gif))(["'`)])/g,
      (m, a, u, b) => (u.startsWith("/design/") ? m : a + picOf(u) + b),
    );
  return t;
};
const plugin = (files) => ({
  name: "lib",
  setup(b) {
    b.onResolve({ filter: GL }, (a) => ({ path: a.path, namespace: "g" }));
    b.onLoad({ filter: /.*/, namespace: "g" }, (a) => ({
      contents: `module.exports=window.fxLib[${JSON.stringify(/motion/.test(a.path) ? "motion/react" : a.path.replace("dev-", ""))}]`,
    }));
    b.onResolve(
      { filter: /^(next\/|next-themes$|process$|posthog-js$)/ },
      (a) => (stub[a.path] ? { path: a.path, namespace: "stub" } : undefined),
    );
    b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({
      contents: stub[a.path],
      resolveDir: process.cwd(),
    }));
    b.onResolve({ filter: /demo-options$/ }, () => ({
      path: "demo-options",
      namespace: "stub",
    }));
    for (const [k, v] of Object.entries(lib.alias))
      b.onResolve(
        { filter: new RegExp("^" + k.replace(/[/@]/g, "\\$&")) },
        (a) => {
          const p = find(join(root, v, a.path.slice(k.length)));
          return p ? { path: p } : undefined;
        },
      );
    b.onResolve({ filter: /^@repo\/smoothui-utils$/ }, () => ({
      path: find(join(S, "educlopez_smoothui/packages/smoothui-utils/index")),
    }));
    b.onResolve(
      { filter: /\.(png|jpe?g|webp|avif|gif|svg|mp4|woff2?)$/ },
      (a) => ({ path: a.path, namespace: "pic" }),
    );
    b.onLoad({ filter: /.*/, namespace: "pic" }, (a) => ({
      contents: `export default {src:${JSON.stringify(picOf(a.path))},width:1200,height:800}`,
    }));
    b.onResolve({ filter: /^[^./]/ }, (a) => {
      if (
        a.pluginData?.done ||
        a.namespace !== "file" ||
        a.importer.startsWith(process.cwd() + "/")
      )
        return;
      return b.resolve(a.path, {
        kind: a.kind,
        resolveDir: process.cwd(),
        pluginData: { done: 1 },
      });
    });
    b.onLoad({ filter: /\.[jt]sx?$/ }, (a) => {
      if (!a.path.startsWith(S)) return;
      const t = readFileSync(a.path, "utf8");
      files.add(a.path);
      return {
        contents: clean(t).replace(/^\s*(['"])use client\1;?/m, ""),
        loader: "tsx",
        resolveDir: dirname(a.path),
      };
    });
    b.onLoad({ filter: /\.css$/ }, (a) => {
      if (!a.path.startsWith(S)) return;
      files.add(a.path);
      return {
        contents: clean(readFileSync(a.path, "utf8")).replace(
          /@(import|reference|source)[^;]*;/g,
          "",
        ),
        loader: a.path.endsWith(".module.css") ? "local-css" : "css",
      };
    });
  },
});
// theme only: variables, keyframes, utilities
let theme = "";
for (const f of [lib.css0, lib.css].filter(Boolean)) {
  const ast = postcss.parse(readFileSync(join(root, f), "utf8"));
  for (const n of ast.nodes) {
    if (
      n.type === "atrule" &&
      /^(theme|custom-variant|utility|keyframes|property)$/.test(n.name)
    )
      theme += n + (n.nodes ? "" : ";") + "\n";
    else if (n.type === "atrule" && n.name === "layer" && n.nodes)
      for (const r of n.nodes)
        if (
          (r.type === "rule" &&
            /^(:root|\.dark|:root\.dark|\*[^{]*)$/.test(r.selector.trim())) ||
          (r.type === "atrule" && r.name === "keyframes")
        )
          theme += `@layer ${n.params}{${r}}\n`;
        else;
    else if (
      n.type === "rule" &&
      n.selectors.every((s) =>
        /^(:root|\.dark|html\.dark|:root\.dark|\.light|\*)$/.test(s),
      )
    )
      theme += n + "\n";
  }
}
if (!/custom-variant dark/.test(theme))
  theme = "@custom-variant dark (&:is(.dark *));\n" + theme;
theme = theme.replace(
  /@custom-variant dark[^;]*;/,
  "@custom-variant dark (&:is(.dark, .dark *));",
);
const head = `@import "tailwindcss";\n@import "tw-animate-css";\n@plugin "@tailwindcss/typography";\n${theme}\n@layer base{*,::before,::after{border-color:var(--border,currentColor)}}`;
await compile(head, { base: process.cwd(), onDependency() {} }).catch((e) => {
  console.log("THEME", e.message);
  process.exit(1);
});
const demos = globSync(lib.demos, { cwd: root })
  .filter((f) => want.has(relative(join(S, repo), join(root, f))))
  .filter(
    (f) =>
      !/test|layout|page\.tsx|index|shared|registry|installer/i.test(
        f.split("/").at(-1),
      ),
  )
  .sort();
const out = [],
  bad = {};
let k = 0;
const one = async (f) => {
  const files = new Set();
  const p = join(root, f);
  const entry = lib.story
    ? `import * as R from "react";import {createRoot} from "react-dom/client";import * as M from ${JSON.stringify(p)};
const meta=M.default||{};const key=Object.keys(M).find(k=>k!=="default");const s=M[key]||{};const args={...meta.args,...s.args};const ctx={args};const C=meta.component;const rd=s.render||(typeof s==="function"?s:0)||meta.render;
const App=()=>{const el=rd?rd(args,ctx):R.createElement(C,args);return el};let El=App;for(const d of [].concat(s.decorators||[],meta.decorators||[])){const In=El;El=()=>d(In,ctx)}
window.fxShow(R.createElement(El));`
    : `import * as R from "react";import {createRoot} from "react-dom/client";import * as M from ${JSON.stringify(p)};
const C=M.default||Object.entries(M).find(([k,v])=>/^[A-Z]/.test(k)&&typeof v!=="string")?.[1];window.fxShow(R.createElement(C));`;
  try {
    const r = await build({
      stdin: { contents: entry, resolveDir: process.cwd(), loader: "tsx" },
      bundle: true,
      minify: true,
      write: false,
      format: "iife",
      target: "es2022",
      jsx: "automatic",
      outdir: "/x",
      metafile: true,
      logLevel: "silent",
      legalComments: "none",
      define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
      plugins: [plugin(files)],
      loader: { ".glsl": "text" },
    });
    const deps = [
      ...new Set(
        Object.keys(r.metafile.inputs).flatMap((k) => {
          const m = [...k.matchAll(/node_modules\/((?:@[^/]+\/)?[^/]+)/g)].at(
            -1,
          );
          return m ? [m[1]] : [];
        }),
      ),
    ].sort();
    const js = r.outputFiles.find((o) => o.path.endsWith(".js")).text,
      own = r.outputFiles.find((o) => o.path.endsWith(".css"))?.text ?? "";
    const list = [...files];
    const c = await compile(head, { base: process.cwd(), onDependency() {} });
    const sc = new Scanner({});
    const cand = sc.scanFiles(
      list.map((x) => ({
        content: readFileSync(x, "utf8"),
        extension: extname(x).slice(1),
      })),
    );
    const css = optimize(c.build(cand), { minify: true }).code;
    const src = Object.fromEntries(
      list
        .filter((x) => !/demo-fixtures/.test(x))
        .map((x) => [
          relative(join(S, lib.root.split("/")[0]), x),
          clean(readFileSync(x, "utf8")),
        ]),
    );
    if (/demo-options"/.test(Object.values(src).join("")))
      src[relative(join(S, repo), join(root, "examples/demo-options.tsx"))] =
        "// The option controls of the original demo site are left out.\n" +
        ["Panel", "Select", "Range", "Button"]
          .map(
            (n) =>
              `export const DemoOption${n === "Panel" ? "sPanel" : n} = (_props: Record<string, unknown>) => null;`,
          )
          .join("\n") +
        "\n";
    out.push({
      deps,
      lib: name,
      file: relative(join(S, lib.root.split("/")[0]), p),
      js,
      css: css + own,
      motion: /fxLib\["motion\/react"\]/.test(js),
      src,
    });
  } catch (e) {
    const m = (e.errors?.[0]?.text ?? e.message).slice(0, 90);
    (bad[m] ??= []).push(f.split("/").at(-1));
  }
};
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (k < demos.length) await one(demos[k++]);
  }),
);
out.sort((a, b) => a.file.localeCompare(b.file));
writeFileSync(
  `out/theme-${name}.css`,
  head.replace(
    /^/,
    "/* Theme of the demos. Needs tailwindcss 4, tw-animate-css and @tailwindcss/typography. */\n",
  ),
);
writeFileSync(`fin/${name}.json`, JSON.stringify(out));
const sz = out.map((o) => o.js.length + o.css.length).sort((a, b) => a - b);
console.log(
  name,
  demos.length,
  "ok",
  out.length,
  "median KB",
  sz[sz.length >> 1] >> 10,
  "max",
  sz.at(-1) >> 10,
  Object.entries(bad)
    .map(([m, f]) => `\n  ${f.length} ${m}: ${f.slice(0, 3)}`)
    .join(""),
);
