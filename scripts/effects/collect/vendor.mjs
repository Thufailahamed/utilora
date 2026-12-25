// Builds the two scripts that all React demos share. Run it in the kit folder.
import { createRequire } from "node:module";
import { mkdirSync, statSync } from "node:fs";
const { build } = createRequire(process.cwd() + "/package.json")("esbuild");
mkdirSync("out", { recursive: true });
const go = (name, code) =>
  build({
    stdin: { contents: code, resolveDir: process.cwd() },
    bundle: true,
    minify: true,
    format: "iife",
    target: "es2022",
    define: { "process.env.NODE_ENV": '"production"' },
    outfile: `out/${name}.js`,
    legalComments: "none",
  });
await go(
  "react",
  `import * as React from "react";import * as DOM from "react-dom";import * as client from "react-dom/client";import * as jsx from "react/jsx-runtime";window.fxLib={react:React,"react-dom":DOM,"react-dom/client":client,"react/jsx-runtime":jsx};window.fxShow=e=>{const m=window.fxLib["motion/react"];client.createRoot(document.getElementById("root")).render(m?React.createElement(m.MotionConfig,{reducedMotion:"user"},e):e)};`,
);
await build({
  stdin: {
    contents: `import * as m from "motion/react";window.fxLib["motion/react"]=m;`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' },
  outfile: "out/motion.js",
  legalComments: "none",
  plugins: [
    {
      name: "x",
      setup(b) {
        b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, (a) => ({
          path: a.path,
          namespace: "g",
        }));
        b.onLoad({ filter: /.*/, namespace: "g" }, (a) => ({
          contents: `module.exports=window.fxLib[${JSON.stringify(a.path)}]`,
        }));
      },
    },
  ],
});
for (const f of ["react", "motion"])
  console.log(f, statSync(`out/${f}.js`).size);
