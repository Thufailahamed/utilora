// Device frames from Android Studio (Apache-2.0), then vector devices from
// html5-device-mockups (MIT). The layout files give the
// exact screen rectangle, so a screenshot can be placed without guessing.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import {
  previewUrl,
  type ImageResource,
} from "../../packages/tool-registry/design/index.ts";
import {
  cache,
  palette,
  publicDir,
  record,
  review,
  root,
  save,
  saveList,
  sha,
  slug,
  tally,
} from "./lib.ts";

const repo = join(cache, "git/jb-android");
const dir = join(repo, "artwork/resources/device-art-resources");
const commit = execFileSync("git", ["-C", repo, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const { loadImage, createCanvas } = createRequire(
  join(root, "packages/image-engine/package.json"),
)("@napi-rs/canvas");

type Block = { [key: string]: string | Block };
function parse(text: string): Block {
  const stack: Block[] = [{}];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line === "}") stack.pop();
    else if (line.endsWith("{")) {
      const child: Block = {};
      stack.at(-1)![line.slice(0, -1).trim()] = child;
      stack.push(child);
    } else if (line) {
      const [key, ...rest] = line.split(/\s+/);
      stack.at(-1)![key!] = rest.join(" ");
    }
  }
  return stack[0]!;
}
const block = (b: Block | undefined, ...path: string[]) =>
  path.reduce<Block | undefined>((at, key) => {
    const next = at?.[key];
    return typeof next === "object" ? next : undefined;
  }, b);
const number = (b: Block | undefined, key: string) => Number(b?.[key] ?? 0);

const { rejected, reject } = tally();
const items: ImageResource[] = [];
const seen = new Set<string>();
let found = 0;
let duplicates = 0;
for (const device of readdirSync(dir).sort()) {
  const path = join(dir, device, "layout");
  if (!existsSync(path)) {
    if (!device.endsWith(".xml")) reject("No layout file");
    continue;
  }
  const layout = parse(readFileSync(path, "utf8"));
  const display = block(layout, "parts", "device", "display");
  for (const [orientation, value] of Object.entries(
    block(layout, "layouts") ?? {},
  )) {
    if (typeof value === "string") continue;
    found++;
    const parts = Object.values(value).filter(
      (p): p is Block => typeof p === "object",
    );
    const screen = parts.find((p) => p.name === "device");
    const frame = parts.find((p) => p.name !== "device");
    const part = block(layout, "parts", String(frame?.name));
    const picture = block(part, "background")?.image;
    if (!screen || !frame || !display || typeof picture !== "string") {
      reject("No frame or screen position");
      continue;
    }
    const source = join(dir, device, picture);
    if (!existsSync(source)) {
      reject("Image missing");
      continue;
    }
    const bytes = readFileSync(source);
    const key = sha(bytes);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    const image = await loadImage(bytes);
    const rotated = number(screen, "rotation") % 2 === 1;
    let [w, h] = [number(display, "width"), number(display, "height")];
    let x = number(screen, "x") - number(frame, "x");
    let y = number(screen, "y") - number(frame, "y");
    if (rotated) {
      [w, h] = [h, w];
      // Rotation 3 turns around the lower left corner of the screen.
      if (number(screen, "rotation") === 3) y -= h;
      else x -= w;
    }
    if (x < 0 || y < 0 || x + w > image.width + 1 || y + h > image.height + 1) {
      reject("Screen position outside the frame");
      continue;
    }
    const landscape = image.width > image.height;
    const many = Object.keys(block(layout, "layouts") ?? {}).length > 1;
    const title = device
      .split("_")
      .map((t) =>
        /^(xl|tv|5g|6p|5x|3a|4a|6a|7a|8a|9a|10a|4k)$/.test(t)
          ? t.replace(/xl|tv|5g|4k|p$/, (u) => u.toUpperCase())
          : t === "wearos"
            ? "Wear OS"
            : t.replace(/^./, (c) => c.toUpperCase()),
      )
      .join(" ");
    const id = `${device.replaceAll("_", "-")}${many ? `-${orientation}` : ""}`;
    if (review.rejected[`mockups/${id}`]) {
      reject("Manual review");
      continue;
    }
    const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
    const canvas = createCanvas(
      Math.round(image.width * scale),
      Math.round(image.height * scale),
    );
    const c = canvas.getContext("2d");
    c.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Source frames mark the screen in green, blue or black. Show it neutral.
    const area = [x, y, w, h].map((n) => n * scale) as [
      number,
      number,
      number,
      number,
    ];
    c.fillStyle = "#c9ccd1";
    if (/round/.test(device)) {
      c.beginPath();
      c.arc(
        area[0] + area[2] / 2,
        area[1] + area[3] / 2,
        area[2] / 2,
        0,
        Math.PI * 2,
      );
      c.fill();
    } else c.fillRect(...area);
    const mask = block(part, "foreground")?.mask;
    const maskPath =
      typeof mask === "string" ? join(dir, device, mask) : undefined;
    const top =
      maskPath && existsSync(maskPath) && !rotated
        ? await loadImage(readFileSync(maskPath))
        : undefined;
    if (top) c.drawImage(top, ...area);
    const small = createCanvas(64, 64);
    small.getContext("2d").drawImage(canvas, 0, 0, 64, 64);
    save(
      join(publicDir, "mockups", `${id}.webp`),
      await canvas.encode("webp", 90),
    );
    let overlay: string | undefined;
    // Rounded corners and the camera sit above the inserted screenshot.
    if (top) {
      const layer = createCanvas(
        Math.round(top.width * scale),
        Math.round(top.height * scale),
      );
      layer.getContext("2d").drawImage(top, 0, 0, layer.width, layer.height);
      overlay = `/design/mockups/${id}-mask.webp`;
      save(
        join(publicDir, "mockups", `${id}-mask.webp`),
        await layer.encode("webp", 90),
      );
    }
    const kind = /^(watch|wear)/.test(device)
      ? "Watch"
      : /^tv/.test(device)
        ? "TV"
        : /^auto/.test(device)
          ? "Car display"
          : /tablet|nexus_(7|9|10)|pixel_c|xoom/.test(device)
            ? "Tablet"
            : "Phone";
    items.push({
      id,
      name: `${title}${many ? `, ${landscape ? "landscape" : orientation}` : ""}`,
      source: "android-studio",
      author: "The Android Open Source Project",
      sourceUrl: `https://github.com/JetBrains/android/tree/${commit}/artwork/resources/device-art-resources/${device}`,
      license: "Apache-2.0",
      tags: [
        kind.toLowerCase(),
        "device frame",
        landscape ? "landscape" : "portrait",
        "android",
      ],
      kind,
      preview: `/design/mockups/${id}.webp`,
      width: image.width,
      height: image.height,
      colors: palette(small.getContext("2d").getImageData(0, 0, 64, 64).data),
      files: [
        {
          label: "Original frame",
          url: `https://raw.githubusercontent.com/JetBrains/android/${commit}/artwork/resources/device-art-resources/${device}/${picture}`,
          format: picture.split(".").pop()!.toUpperCase(),
          bytes: bytes.length,
        },
      ],
      screen: {
        x: x / image.width,
        y: y / image.height,
        w: w / image.width,
        h: h / image.height,
        ...(overlay && { mask: overlay }),
        round: /round/.test(device) || undefined,
      },
    });
  }
}
// Current phones first, then the other shapes, then older devices.
const rank = (r: ImageResource) =>
  /^pixel-(tablet|\d)/.test(r.id)
    ? -parseInt(r.id.match(/\d+/)?.[0] ?? "9") - 10
    : ({ Watch: -8, TV: -7, "Car display": -6 }[r.kind] ?? 0);
items.sort((a, b) => rank(a) - rank(b));
saveList("mockups", "android-studio", items);
record([
  {
    id: "android-studio",
    name: "Android Studio device frames",
    category: "mockups",
    url: "https://github.com/JetBrains/android",
    method: "GitHub repository",
    license: "Apache-2.0",
    evidence: "LICENSE.txt and the AOSP header in device-art.xml",
    version: commit,
    found,
    published: items.length,
    duplicates,
    rejected,
    importedAt: new Date().toISOString(),
  },
]);
console.log("mockups", items.length, duplicates, JSON.stringify(rejected));

// Vector devices. The project also ships older PNG frames credited to Dribbble
// and Pixeden authors. Those are left out: its licence cannot cover them. The
// SVG files state that they are original drawings made from published sizes.
{
  const id = "html5-device-mockups";
  const at = join(cache, "git", id);
  const version = execFileSync("git", ["-C", at, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  const text = (path: string) => readFileSync(join(at, path), "utf8");
  if (!/Permission is hereby granted, free of charge/.test(text("LICENSE.txt")))
    throw Error("html5-device-mockups: licence text changed");
  type Device = {
    id: string;
    label: string;
    brand: string;
    type?: string;
    width: number;
    height: number;
    screen: { x: number; y: number; width: number; height: number };
    geometry?: { screenRadius?: number };
  };
  const devices = new Map(
    [
      "modern.json",
      "large/ipad.json",
      "large/android-tablets.json",
      "large/laptops.json",
      "tvs/televisions.json",
    ]
      .flatMap((f) => JSON.parse(text(`catalog/${f}`)) as Device[])
      .map((d) => [d.id, d]),
  );
  const { rejected, reject } = tally();
  const kinds: Record<string, string> = {
    tablet: "Tablet",
    laptop: "Laptop",
    tv: "TV",
  };
  const items: ImageResource[] = [];
  const seen = new Set<string>();
  let found = 0;
  let duplicates = 0;
  for (const device of readdirSync(join(at, "device-mockups")).sort())
    for (const file of readdirSync(join(at, "device-mockups", device)).sort()) {
      if (/mask|\.css$/.test(file)) continue;
      found++;
      const path = `device-mockups/${device}/${file}`;
      const d = devices.get(device);
      if (!d || !file.endsWith(".svg")) {
        reject("Older frame credited to another author");
        continue;
      }
      const body = text(path);
      if (!body.includes("Original front-view vector illustration, MIT")) {
        reject("File does not state its origin");
        continue;
      }
      if (/<script|<image|<foreignObject|\son\w+=|href="(?!#)/i.test(body)) {
        reject("Active or external content");
        continue;
      }
      const key = sha(Buffer.from(body));
      if (seen.has(key)) {
        duplicates++;
        continue;
      }
      seen.add(key);
      const [side, finish] = file.replace(".svg", "").split("_") as [
        string,
        string,
      ];
      const size = body.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!;
      const [width, height] = [Number(size[1]), Number(size[2])];
      if (Math.abs(width - d.width) > 1 || Math.abs(height - d.height) > 1) {
        reject("Screen position does not match the drawing");
        continue;
      }
      const name = `${d.label}, ${finish.replaceAll("-", " ")}`;
      const itemId = slug(name.replaceAll("+", " plus"));
      if (items.some((i) => i.id === itemId)) throw Error(`Twice: ${itemId}`);
      if (review.rejected[`mockups/${itemId}`]) {
        reject("Manual review");
        continue;
      }
      const image = await loadImage(Buffer.from(body));
      const small = createCanvas(64, 64);
      small.getContext("2d").drawImage(image, 0, 0, 64, 64);
      const link = `g:pixelsign/${id}@${version}/${path}`;
      const kind = kinds[d.type ?? ""] ?? "Phone";
      items.push({
        id: itemId,
        name,
        source: id,
        author: "pixelsign and contributors",
        sourceUrl: `https://github.com/pixelsign/${id}/blob/${version}/${path}`,
        license: "MIT",
        tags: [
          kind.toLowerCase(),
          "device frame",
          side,
          "vector",
          d.brand.toLowerCase(),
          finish.replaceAll("-", " "),
        ],
        kind,
        link,
        preview: previewUrl("mockups", { id: itemId, link }),
        width,
        height,
        colors: palette(small.getContext("2d").getImageData(0, 0, 64, 64).data),
        files: [
          {
            label: "Original vector",
            url: `https://raw.githubusercontent.com/pixelsign/${id}/${version}/${path}`,
            format: "SVG",
            bytes: Buffer.byteLength(body),
          },
        ],
        screen: {
          x: d.screen.x / width,
          y: d.screen.y / height,
          w: d.screen.width / width,
          h: d.screen.height / height,
          r: (d.geometry?.screenRadius ?? 0) / width,
        },
      });
    }
  saveList("mockups", id, items);
  record([
    {
      id,
      name: "HTML5 device mockups",
      category: "mockups",
      url: `https://github.com/pixelsign/${id}`,
      method: "GitHub repository; drawings linked on jsDelivr",
      license: "MIT",
      evidence: "LICENSE.txt and the statement inside each SVG file",
      version,
      found,
      published: items.length,
      duplicates,
      rejected,
      importedAt: new Date().toISOString(),
    },
  ]);
  console.log(
    id,
    items.length,
    "devices",
    new Set(items.map((i) => i.files[0]!.url.split("/").at(-2))).size,
    duplicates,
    JSON.stringify(rejected),
  );
}
