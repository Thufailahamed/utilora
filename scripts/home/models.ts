// Poly Haven furniture (CC0): previews with real dimensions, plus compact GLB
// files for the room planner. Geometry is simplified here, never in a Worker.
// Run: node --experimental-strip-types scripts/home/models.ts
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { NodeIO, type Document } from "@gltf-transform/core";
import {
  KHRMeshQuantization,
  EXTTextureWebP,
} from "@gltf-transform/extensions";
import {
  dedup,
  flatten,
  join as merge,
  prune,
  quantize,
  simplify,
  weld,
} from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import {
  canvasModule,
  download,
  json,
  pool,
  readJson,
  save,
  slug,
  cache,
  tally,
} from "../design/lib.ts";
import { mediaHome, publish, type Draft } from "./lib.ts";

type Asset = {
  name: string;
  tags: string[];
  authors: Record<string, string>;
  category?: string;
  polycount?: number;
  dimensions?: [number, number, number];
  description?: string;
  thumbnail_url: string;
  attributes?: { material?: string[] };
};
type File = {
  url: string;
  size: number;
  include?: Record<string, { url: string; size: number }>;
};
const WANTED =
  /^(Furniture|Lighting\/(Ceiling|Wall|Floor|Table|Desk)|Electronics & Appliances\/Home Appliances|Electronics & Appliances\/Audio & Video\/Televisions|Decor & Art\/(Vases|Wall Decor|Clocks|Rugs)|Nature\/Plants\/(Potted|House)|Containers & Storage\/Boxes & Crates\/Planter)/i;
const NOT = /barber|barrel|medical|hospital|lab |cash/i;
const { createCanvas, loadImage } = canvasModule();
const io = new NodeIO().registerExtensions([
  KHRMeshQuantization,
  EXTTextureWebP,
]);

async function shrink(document: Document, side: number) {
  for (const texture of document.getRoot().listTextures()) {
    const image = await loadImage(Buffer.from(texture.getImage()!));
    const k = Math.min(1, side / Math.max(image.width, image.height));
    const canvas = createCanvas(
      Math.max(1, Math.round(image.width * k)),
      Math.max(1, Math.round(image.height * k)),
    );
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    texture
      .setImage(new Uint8Array(await canvas.encode("webp", 78)))
      .setMimeType("image/webp");
  }
  document.createExtension(EXTTextureWebP).setRequired(true);
}
const triangles = (d: Document) =>
  d
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce(
      (n, p) =>
        n +
        (p.getIndices()?.getCount() ?? p.getAttribute("POSITION")!.getCount()) /
          3,
      0,
    );

async function convert(key: string, out: string) {
  const files = await json<
    Record<string, Record<string, Record<string, File>>>
  >(`https://api.polyhaven.com/files/${key}`);
  const main = files.gltf?.["1k"]?.gltf;
  if (!main) throw Error("No glTF file");
  const resources: Record<string, Uint8Array> = {};
  for (const [name, f] of Object.entries(main.include ?? {})) {
    if (name.includes("..")) throw Error("Unsafe path");
    resources[name] = new Uint8Array(
      await download(f.url, { max: 40_000_000, keep: false }),
    );
  }
  const gltf = JSON.parse(
    (await download(main.url, { max: 5_000_000 })).toString("utf8"),
  );
  const document = await io.readJSON({ json: gltf, resources });
  await MeshoptSimplifier.ready;
  await document.transform(dedup(), flatten(), merge(), weld());
  const before = triangles(document);
  if (before > 12_000)
    await document.transform(
      simplify({
        simplifier: MeshoptSimplifier,
        ratio: 12_000 / before,
        error: 0.01,
      }),
    );
  // The planner lights rooms evenly, so colour and roughness are enough.
  for (const m of document.getRoot().listMaterials())
    m.setNormalTexture(null).setOcclusionTexture(null);
  await document.transform(prune());
  await shrink(document, 512);
  await document.transform(quantize());
  const bytes = await io.writeBinary(document);
  save(out, bytes);
  return { bytes: bytes.length, triangles: Math.round(triangles(document)) };
}

const all = await json<Record<string, Asset>>(
  "https://api.polyhaven.com/assets?type=models",
);
const { rejected, reject } = tally();
const picked = Object.entries(all).filter(([, a]) => {
  if (!WANTED.test(a.category ?? ""))
    return (reject("Not home furniture or decor"), false);
  if (NOT.test(a.name.replace(/([a-z])([A-Z])/g, "$1 $2")))
    return (reject("Not for a home"), false);
  if (!a.dimensions) return (reject("No published dimensions"), false);
  return true;
});
const single: Record<string, string> = {
  Chairs: "Chair",
  "Sofas & Couches": "Sofa",
  "Stools & Bar Seating": "Stool",
  "Coffee Tables": "Coffee table",
  "Side & End Tables": "Side table",
  "Dining Tables": "Dining table",
  "Shelving & Bookcases": "Shelving",
  "Cabinets & Cupboards": "Cabinet",
  "Drawers & Dressers": "Dresser",
  Beds: "Bed",
  Desks: "Desk",
  "Carts & Trolleys": "Trolley",
};
const drafts: Draft[] = new Array(picked.length);
await pool(picked, 4, async ([key, a], i) => {
  const name = a.name.replace(/\s*\d+$/, "");
  const id = `${slug(name).slice(0, 56).replace(/-$/, "")}-${slug(key)}`;
  const path = join(mediaHome, "models", `${id}.glb`);
  const state = join(cache, "home/models", `${key}.json`);
  let model = readJson<
    { bytes: number; triangles: number } | { failed: string } | null
  >(state, null);
  if (!model || ("bytes" in model && !existsSync(path))) {
    try {
      model = await convert(key, path);
    } catch (e) {
      model = { failed: String((e as Error).message).slice(0, 80) };
      console.log("no model", key, model.failed);
    }
    save(state, JSON.stringify(model));
  }
  const parts = a.category!.split("/");
  const kind = single[parts.at(-1)!] ?? parts.at(-1)!;
  // Published in millimetres as x, y, z with z pointing up.
  const [x, y, z] = a.dimensions!.map((v) => Math.round(v) / 1000) as [
    number,
    number,
    number,
  ];
  const basis = "Poly Haven asset record";
  const styles = a.tags
    .filter((t) =>
      /^(modern|vintage|victorian|industrial|minimalist|scandinavian|classic|mid-century|rustic|traditional|gothic)$/i.test(
        t,
      ),
    )
    .map((t) => t[0]!.toUpperCase() + t.slice(1).toLowerCase());
  drafts[i] = {
    key,
    category: "furniture",
    type: "hosted",
    name,
    author: Object.keys(a.authors).join(", ") || "Poly Haven",
    sourceUrl: `https://polyhaven.com/a/${key}`,
    license: "CC0-1.0",
    kind,
    styles: [...new Set(styles)],
    tags: [
      ...new Set([
        parts[0]!.toLowerCase(),
        ...(a.attributes?.material ?? []),
        ...a.tags,
      ]),
    ].slice(0, 9),
    description: a.description
      ?.replace(/^Free \(CC0\) /, "")
      .replace(/^./, (c) => c.toUpperCase())
      .slice(0, 400),
    size: [x, y, z],
    ...("bytes" in model && {
      model: {
        path: `/home-library/models/${id}.glb`,
        bytes: statSync(path).size,
        triangles: model.triangles,
      },
    }),
    facts: [
      { label: "Width, depth, height", value: `${x} × ${y} × ${z} m`, basis },
      ...(a.attributes?.material?.length
        ? [
            {
              label: "Material",
              value: a.attributes.material.join(", "),
              basis,
            },
          ]
        : []),
      { label: "Type", value: kind, basis },
    ],
    image: a.thumbnail_url.replace(
      /width=\d+&height=\d+/,
      "width=720&height=720",
    ),
    files: [
      {
        label: "3D model, textures and source files",
        url: `https://polyhaven.com/a/${key}`,
        format: "glTF, FBX, Blend",
      },
    ],
  };
});
await publish({
  id: "polyhaven-models",
  name: "Poly Haven, models",
  url: "https://polyhaven.com/models",
  method: "Public API",
  license: "CC0",
  evidence:
    "polyhaven.com/license: every asset is CC0 and may be redistributed",
  drafts,
  rejected,
});
