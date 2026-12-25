// Static licence and safety scan of a checked-out repository. Reads files only.
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";

const PERMISSIVE = [
  ["MIT", /permission is hereby granted, free of charge/i],
  ["Apache-2.0", /apache license\s+version 2\.0/i],
  ["BSD", /redistribution and use in source and binary forms/i],
  ["CC0-1.0", /cc0 1\.0 universal/i],
];
const COPYLEFT = [
  ["GPL", /gnu general public license/i],
  ["MPL", /mozilla public license/i],
];
const RESTRICTED =
  /non-?commercial|cc[- ]by[- ]nc|not for (commercial|resale)|all rights reserved/i;
const CHECKS = [
  [
    "tracking",
    /google-analytics\.com|googletagmanager|gtag\(|hotjar|mixpanel|segment\.com|plausible\.io/i,
  ],
  [
    "existing adverts",
    /adsbygoogle|googlesyndication|adinplay|gamedistribution|crazygames-sdk/i,
  ],
  [
    "remote requests",
    /(fetch|XMLHttpRequest|WebSocket|importScripts)\s*\(\s*["'`](https?|wss?):/i,
  ],
  [
    "remote scripts or fonts",
    /<(script|link)[^>]+(src|href)=["'](https?:)?\/\//i,
  ],
  ["dynamic code", /\beval\s*\(|new Function\s*\(/],
  ["cryptominer markers", /coinhive|cryptonight|coinimp/i],
];
const ASSETS =
  /\.(png|jpe?g|gif|webp|svg|mp3|ogg|wav|m4a|mp4|ttf|otf|woff2?|glb|gltf)$/i;
const TEXT = [
  ".js",
  ".mjs",
  ".ts",
  ".html",
  ".css",
  ".json",
  ".md",
  ".txt",
  "",
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === ".git" || name === "node_modules") continue;
    const path = join(dir, name);
    const info = lstatSync(path);
    if (info.isSymbolicLink()) continue;
    if (info.isDirectory()) walk(path, out);
    else out.push({ path, size: info.size });
  }
  return out;
}

export function scan(dir) {
  const files = walk(dir);
  const read = (path) => readFileSync(path, "utf8");
  const licenseFile = readdirSync(dir).find((f) =>
    /^(licen[sc]e|copying)/i.test(f),
  );
  const licenseText =
    licenseFile && lstatSync(join(dir, licenseFile)).isFile()
      ? read(join(dir, licenseFile))
      : "";
  const permissive = PERMISSIVE.find(([, re]) => re.test(licenseText))?.[0];
  const copyleft = COPYLEFT.find(([, re]) => re.test(licenseText))?.[0];

  const findings = new Set();
  let restricted = false;
  for (const file of files) {
    if (file.size > 800_000 || !TEXT.includes(extname(file.path).toLowerCase()))
      continue;
    const text = read(file.path);
    const name = relative(dir, file.path);
    if (
      /readme|licen|credit|attribution/i.test(name) &&
      RESTRICTED.test(text) &&
      !permissive
    )
      restricted = true;
    if (/non-?commercial|cc[- ]by[- ]nc/i.test(text)) restricted = true;
    if (/\.(js|mjs|ts|html)$/.test(name))
      for (const [label, re] of CHECKS) if (re.test(text)) findings.add(label);
  }

  const assets = files.filter((f) => ASSETS.test(f.path));
  const entries = files
    .map((f) => relative(dir, f.path))
    .filter((f) => /(^|\/)index\.html$/.test(f))
    .slice(0, 20);
  const needsBuild =
    existsSync(join(dir, "package.json")) &&
    /"build"\s*:/.test(read(join(dir, "package.json")));
  const bytes = files.reduce((n, f) => n + f.size, 0);
  const touch = files.some(
    (f) =>
      /\.(js|html)$/.test(f.path) &&
      f.size < 800_000 &&
      /touchstart|pointerdown/.test(read(f.path)),
  );

  if (!permissive && !copyleft) findings.add("no recognised licence");
  if (restricted) findings.add("non-commercial or restricted wording");
  if (copyleft) findings.add(`${copyleft}: source distribution required`);
  if (assets.length)
    findings.add(`${assets.length} asset files need provenance review`);
  if (needsBuild)
    findings.add("needs a build step (not supported by the importer)");
  if (!entries.length) findings.add("no index.html entry point");
  if (!touch) findings.add("no touch handling found");
  if (bytes > 25_000_000) findings.add("large download");

  // Automation can reject or queue for review. Only a person approves.
  const status =
    restricted ||
    (!permissive && !copyleft) ||
    findings.has("cryptominer markers")
      ? "rejected"
      : findings.has("tracking") ||
          findings.has("remote requests") ||
          findings.has("dynamic code")
        ? "security_review"
        : "license_review";
  return {
    status,
    license: permissive ?? copyleft ?? "none",
    bytes,
    entries,
    findings: [...findings],
  };
}
