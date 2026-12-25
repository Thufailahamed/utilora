import { createHash } from "node:crypto";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { extractZip } from "../../packages/archive-engine/index.ts";

export const ROOT = resolve(process.cwd());
export const CACHE = join(tmpdir(), "utilora-template-cache-v1");
export const STATE_FILE = join(CACHE, "import-state.json");
mkdirSync(CACHE, { recursive: true });

export function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}
export function writeJson(path, value) {
  mkdirSync(resolve(path, ".."), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
}
export function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
export function sha256Text(text) {
  return createHash("sha256").update(text).digest("hex");
}
export function slugify(text, max = 56) {
  const value = String(text ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
  return value || "template";
}
export function truncate(text, max) {
  const value = String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (value.length <= max) return value;
  return value.slice(0, Math.max(1, max - 1)).trimEnd() + "…";
}
export function cleanDisplayTitle(raw) {
  let title = String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim();
  title = title
    .replace(
      /\s+(?:created by|by)\s+(?:MKCL(?:-KF)?|InDiFi\s+MKCL(?:-KF)?|bajinra|Natalie Chmura|Pavan Rauch)\b[\s\S]*$/i,
      "",
    )
    .replace(
      /\s*-\s*Free editable project report document created By[\s\S]*$/i,
      "",
    )
    .replace(/\s{2,}/g, " ")
    .trim();
  const stripped = title.replace(/\s+template$/i, "").trim();
  return stripped.length >= 6 ? stripped : title || "Template";
}
export function guessLanguage(text) {
  const t = String(text ?? "").toLowerCase();
  if (
    /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(t) ||
    /japanese|jis|原稿|履歴書/.test(t)
  )
    return "ja";
  if (
    /[äöüß]|bewerbung|lebenslauf|haushaltsbuch|rechnung|briefvorlage|stundennachweis|kalender|deutsch/.test(
      t,
    )
  )
    return "de";
  if (
    /[àâçéèêëîïôùûüÿœ]|curriculum vitae|dépliant|compte-rendu|annuel|résumé|vœux|framboise|écrasée|mimosa|présentation|bleus|gris|calendrier|liste de|modèle/.test(
      t,
    )
  )
    return "fr";
  if (
    /[ãõçáéíóúâêô]|orçamento|orçament|calendário|nota fiscal|português/.test(t)
  )
    return "pt";
  if (
    /[ñáéíóúü¿¡]|calendario|presupuesto|tablas de multiplicar|currículum/.test(
      t,
    )
  )
    return "es";
  if (/[àèéìòù]|calendario mensile|scheda mensile|italiano/.test(t))
    return "it";
  return "en";
}

let canvasPromise = null;
export async function canvasLib() {
  if (!canvasPromise) {
    canvasPromise = import(
      createRequire(import.meta.url).resolve("@napi-rs/canvas", {
        paths: [join(ROOT, "packages/image-engine")],
      })
    );
  }
  return canvasPromise;
}

const MEDIA_PATTERN =
  /^(?:Pictures\/.+\.(?:png|jpe?g|gif|webp)|word\/media\/.+\.(?:png|jpe?g|gif|webp)|ppt\/media\/.+\.(?:png|jpe?g|gif|webp)|xl\/media\/.+\.(?:png|jpe?g|gif|webp)|.*\.(?:png|jpe?g))$/i;
const MAX_IMAGES = 14;

export async function prepareZipAssets(bytes) {
  const assets = new Map();
  let extracted;
  try {
    extracted = extractZip(bytes, {
      maxInputBytes: 16 * 1024 * 1024,
      maxEntries: 1200,
      maxEntryBytes: 12 * 1024 * 1024,
      maxTotalBytes: 64 * 1024 * 1024,
      maxNesting: 1,
      allowNestedArchives: false,
      maxExtractedFiles: 1200,
    });
  } catch {
    return assets;
  }
  const { loadImage, createCanvas } = await canvasLib();
  let count = 0;
  for (const file of extracted.files) {
    if (count >= MAX_IMAGES) break;
    if (!MEDIA_PATTERN.test(file.name)) continue;
    if (/\.(?:svg|emf|wmf|tiff?|bmp)$/i.test(file.name)) continue;
    if (file.bytes.length > 8 * 1024 * 1024) continue;
    try {
      const image = await loadImage(Buffer.from(file.bytes));
      const width = image.width;
      const height = image.height;
      if (!width || !height || width * height > 32_000_000) continue;
      if (width > 12000 || height > 12000) continue;
      let maxSide = 1200;
      let pngBytes = null;
      let outW = 1;
      let outH = 1;
      for (let attempt = 0; attempt < 5; attempt++) {
        const k = Math.min(1, maxSide / Math.max(width, height));
        outW = Math.max(1, Math.round(width * k));
        outH = Math.max(1, Math.round(height * k));
        if (outW > 1600 || outH > 1600) {
          maxSide = 1400;
          continue;
        }
        const canvas = createCanvas(outW, outH);
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, outW, outH);
        ctx.drawImage(image, 0, 0, outW, outH);
        pngBytes = canvas.toBuffer("image/png");
        if (pngBytes.length <= 520_000 || maxSide <= 360) break;
        maxSide = Math.round(maxSide * 0.72);
      }
      if (!pngBytes || pngBytes.length > 900_000) continue;
      if (outW * outH > 2_560_000) continue;
      assets.set(file.name, {
        pngDataUrl: `data:image/png;base64,${pngBytes.toString("base64")}`,
        width: outW,
        height: outH,
      });
      count += 1;
    } catch {
      // Unsupported or damaged media are skipped; adapters record omitted images.
    }
  }
  return assets;
}

export async function fetchCached(url, options = {}) {
  const {
    maxBytes = 5 * 1024 * 1024,
    timeout = 25_000,
    headers = {},
    cacheKey,
  } = options;
  const key = cacheKey ?? sha256Text(url);
  const ext =
    url
      .split("?")[0]
      .split(".")
      .pop()
      ?.replace(/[^a-z0-9]/gi, "")
      .slice(0, 8) || "bin";
  const path = join(CACHE, `${key}.${ext}`);
  if (existsSync(path)) {
    const bytes = new Uint8Array(readFileSync(path));
    if (bytes.length > maxBytes)
      throw new Error(`Cached file exceeds ${maxBytes} bytes.`);
    return bytes;
  }
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent":
            "UtiloraTemplateResearch/1.0 (https://utilora.com; license verification only)",
          ...headers,
        },
        signal: AbortSignal.timeout(timeout),
        redirect: "follow",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const declared = Number(response.headers.get("content-length") ?? "0");
      if (declared && declared > maxBytes)
        throw new Error(`Source file exceeds ${maxBytes} bytes (${declared}).`);
      const buffer = new Uint8Array(await response.arrayBuffer());
      if (buffer.length > maxBytes)
        throw new Error(
          `Source file exceeds ${maxBytes} bytes (${buffer.length}).`,
        );
      writeFileSync(path, buffer);
      return buffer;
    } catch (error) {
      lastError = error;
      if (attempt === 0)
        await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Download failed");
}

export function exists(path) {
  return existsSync(path);
}
export function readBytes(path) {
  return new Uint8Array(readFileSync(path));
}
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
