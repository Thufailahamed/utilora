"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  creditLine,
  isVectorPattern,
  patternSvg,
  svgUri,
  type FontResource,
  type ImageResource,
  type ListedCategory,
  type ListedResource,
  type PatternResource,
} from "@utilora/tool-registry/design";
import { CopyButton } from "@/components/ui/copy-button";
import {
  loadFont,
  rasterise,
  readDesignList,
  rememberDesign,
  selectForEditor,
  toggleFavorite,
} from "@/lib/design-browser";
import { canvasBlob, saveFile } from "@/lib/gradient-browser";

function Common({
  category,
  item,
}: {
  category: ListedCategory;
  item: ListedResource;
}) {
  const key = `${category}/${item.id}`;
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    rememberDesign(key);
    setSaved(readDesignList("favorites").includes(key));
  }, [key]);
  return (
    <div className="grad-bar">
      <button
        aria-pressed={saved}
        onClick={() => setSaved(toggleFavorite(key).includes(key))}
      >
        <Heart size={16} aria-hidden /> {saved ? "Saved" : "Save"}
      </button>
      <CopyButton text={creditLine(item)} label="Copy credit" />
      {category !== "fonts" && category !== "mockups" && (
        <Link href="/templates" onClick={() => selectForEditor(key)}>
          Use in Templates
        </Link>
      )}
    </div>
  );
}

const SAMPLE = "The quick brown fox jumps over the lazy dog";
function FontTool({ item }: { item: FontResource }) {
  const [text, setText] = useState(SAMPLE);
  const [size, setSize] = useState(64);
  const [axes, setAxes] = useState<Record<string, number>>(
    Object.fromEntries(item.axes.map((a) => [a.tag, a.start])),
  );
  const [family, setFamily] = useState("");
  const [glyph, setGlyph] = useState("A");
  const [status, say] = useState("Loading font…");
  useEffect(() => {
    loadFont(item).then(
      (f) => {
        setFamily(f);
        say("");
      },
      () => say("This font did not load."),
    );
  }, [item]);
  // Only the weight axis is in the Latin preview file.
  const live =
    item.coverage === "full"
      ? item.axes
      : item.axes.filter((a) => a.tag === "wght");
  const style = {
    fontFamily: family ? `"${family}"` : undefined,
    fontVariationSettings: live.length
      ? live.map((a) => `"${a.tag}" ${axes[a.tag]}`).join(", ")
      : undefined,
  };
  const glyphs =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&@#%!?$€£«»“”‘’—*()[]{}";
  const css = `/* ${item.name}: ${item.license}. Download the font file first. */
@font-face {
  font-family: "${item.name}";
  src: url("/fonts/${decodeURIComponent(item.originals[0]!.split("/").pop()!)}") format("truetype");${
    item.axes.some((a) => a.tag === "wght")
      ? `\n  font-weight: ${item.axes.find((a) => a.tag === "wght")!.min} ${item.axes.find((a) => a.tag === "wght")!.max};`
      : ""
  }
  font-display: swap;
}`;
  return (
    <>
      <div className="dsn-specimen" style={{ ...style, fontSize: size }}>
        {text || SAMPLE}
      </div>
      <div className="grad-bar dsn-look">
        <label className="dsn-wide">
          Text
          <input
            value={text}
            maxLength={200}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <label>
          Size
          <input
            type="range"
            min={12}
            max={160}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
          />
          <output>{size} px</output>
        </label>
        {live.map((a) => (
          <label key={a.tag}>
            {{
              wght: "Weight",
              wdth: "Width",
              opsz: "Optical size",
              slnt: "Slant",
              ital: "Italic",
            }[a.tag] ?? a.tag}
            <input
              type="range"
              min={a.min}
              max={a.max}
              step={a.max - a.min > 10 ? 1 : 0.01}
              value={axes[a.tag]}
              onChange={(e) =>
                setAxes({ ...axes, [a.tag]: Number(e.target.value) })
              }
            />
            <output>{axes[a.tag]}</output>
          </label>
        ))}
      </div>
      <p role="status">{status}</p>
      <h2>Characters</h2>
      <div className="dsn-glyphs">
        <div className="dsn-glyph-big" style={style} aria-hidden>
          {glyph}
        </div>
        <div>
          <p>
            <strong>{glyph}</strong> U+
            {glyph.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}
          </p>
          <div className="dsn-glyph-grid" style={style}>
            {[...glyphs].map((g) => (
              <button
                key={g}
                aria-pressed={g === glyph}
                onClick={() => setGlyph(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>
      <h2>Download</h2>
      <p>
        Unmodified files from the Google Fonts repository. They include every
        writing system the family supports.
      </p>
      <ul className="dsn-files">
        {item.originals.map((url) => (
          <li key={url}>
            <a href={url} rel="noopener noreferrer">
              {decodeURIComponent(url.split("/").pop()!)}
            </a>
          </li>
        ))}
      </ul>
      <h2>Use on a website</h2>
      <pre tabIndex={0}>{css}</pre>
      <CopyButton text={css} label="Copy CSS" />
    </>
  );
}

function PatternTool({ item }: { item: PatternResource }) {
  const [colors, setColors] = useState(item.colors);
  const [scale, setScale] = useState(Math.max(1, Math.round(60 / item.width)));
  const [status, say] = useState("");
  const svg = patternSvg(item, colors, scale);
  async function tile() {
    try {
      const factor = Math.max(1, Math.round(1024 / (item.width * scale)));
      const w = item.width * scale * factor;
      const h = item.height * scale * factor;
      saveFile(
        await canvasBlob(
          await rasterise(
            svgUri(patternSvg(item, colors, scale * factor)),
            Math.round(w),
            Math.round(h),
          ),
          "image/png",
        ),
        `${item.id}.png`,
      );
      say("Downloaded PNG tile.");
    } catch {
      say("This browser could not draw the tile. Download SVG instead.");
    }
  }
  return (
    <>
      <div
        className="dsn-repeat"
        role="img"
        aria-label={`${item.name} repeating`}
        style={{ backgroundImage: `url("${svgUri(svg)}")` }}
      />
      <div className="grad-bar dsn-look">
        {colors.map((c, i) => (
          <label key={i}>
            {i ? `Colour ${i}` : "Background"}
            <input
              type="color"
              value={c}
              onChange={(e) =>
                setColors(colors.map((x, n) => (n === i ? e.target.value : x)))
              }
            />
          </label>
        ))}
        <label>
          Scale
          <input
            type="range"
            min={0.5}
            max={12}
            step={0.5}
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
          />
          <output>{scale}×</output>
        </label>
      </div>
      <div className="grad-bar">
        <button
          className="grad-cta"
          onClick={() =>
            saveFile(
              new Blob([svg], { type: "image/svg+xml" }),
              `${item.id}.svg`,
            )
          }
        >
          Download SVG
        </button>
        <button onClick={tile}>PNG tile</button>
        <CopyButton
          text={`background-image: url("${svgUri(svg)}");`}
          label="Copy CSS"
        />
      </div>
      <p role="status">{status}</p>
    </>
  );
}

const megabytes = (bytes?: number) =>
  bytes ? `, ${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB` : "";
export function Originals({ item }: { item: ImageResource }) {
  return (
    <>
      <div className="grad-bar">
        {[...item.files].reverse().map((f, i) => (
          <a
            key={f.url}
            href={f.url}
            rel="noopener noreferrer"
            className={i ? undefined : "grad-cta"}
          >
            {i
              ? f.label
              : `Download ${f.label.toLowerCase().replace(/k$/, "K")}`}{" "}
            ({f.format}
            {megabytes(f.bytes)})
          </a>
        ))}
      </div>
      <p className="dsn-note">
        Files come straight from {new URL(item.files[0]!.url).hostname}.{" "}
        {item.link
          ? "So does this preview."
          : "ZappyKit hosts the preview only."}
      </p>
    </>
  );
}

function TextureTool({ item }: { item: ImageResource }) {
  const [size, setSize] = useState(256);
  return (
    <>
      {item.seamless ? (
        <>
          <div
            className="dsn-repeat"
            role="img"
            aria-label={`${item.name} repeating`}
            style={{
              backgroundImage: `url("${item.preview}")`,
              backgroundSize: `${size}px`,
            }}
          />
          <div className="grad-bar dsn-look">
            <label>
              Tile size
              <input
                type="range"
                min={64}
                max={512}
                step={16}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
              />
              <output>{size} px</output>
            </label>
          </div>
        </>
      ) : (
        <Picture item={item} />
      )}
      <Originals item={item} />
    </>
  );
}
const Picture = ({ item }: { item: ImageResource }) => (
  <img
    src={item.preview}
    alt={item.description ?? item.name}
    width={item.width}
    height={item.height}
    className="dsn-picture"
    style={{ background: item.colors[0] }}
  />
);

const DEVICES: [string, number, string][] = [
  ["Original", 0, ""],
  ["Desktop", 16 / 9, "is-desktop"],
  ["Ultrawide", 21 / 9, "is-desktop"],
  ["Tablet", 4 / 3, "is-tablet"],
  ["Phone", 9 / 19.5, "is-phone"],
];
function WallpaperTool({ item }: { item: ImageResource }) {
  const [device, setDevice] = useState(0);
  const [, ratio, look] = DEVICES[device]!;
  return (
    <>
      {ratio ? (
        <div className="dsn-device-stage">
          <div
            className={`dsn-device ${look}`}
            style={{
              aspectRatio: ratio,
              backgroundImage: `url("${item.preview}")`,
            }}
            role="img"
            aria-label={`${item.name} on a ${DEVICES[device]![0].toLowerCase()} screen`}
          />
        </div>
      ) : (
        <Picture item={item} />
      )}
      <div className="grad-bar" role="group" aria-label="Preview on">
        {DEVICES.map(([label], i) => (
          <button
            key={label}
            aria-pressed={device === i}
            onClick={() => setDevice(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <Originals item={item} />
    </>
  );
}

function MockupTool({ item }: { item: ImageResource }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shot, setShot] = useState<ImageBitmap>();
  const [fit, setFit] = useState<"cover" | "contain">("cover");
  const [background, setBackground] = useState("");
  const [status, say] = useState("");
  useEffect(() => {
    let live = true;
    const picture = async (src: string) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = src;
      await image.decode();
      return image;
    };
    (async () => {
      const frame = await picture(item.preview);
      const s = item.screen!;
      const mask = s.mask ? await picture(s.mask) : undefined;
      const node = canvas.current;
      if (!live || !node) return;
      // Drawn frames are vectors, so small ones export at a useful size.
      const size =
        s.r === undefined
          ? 1
          : Math.max(1, 1600 / Math.max(item.width, item.height));
      node.width = Math.round((frame.naturalWidth || item.width) * size);
      node.height = Math.round((frame.naturalHeight || item.height) * size);
      const c = node.getContext("2d")!;
      const [x, y, w, h] = [
        s.x * node.width,
        s.y * node.height,
        s.w * node.width,
        s.h * node.height,
      ];
      c.clearRect(0, 0, node.width, node.height);
      if (background) {
        c.fillStyle = background;
        c.fillRect(0, 0, node.width, node.height);
      }
      if (s.r === undefined) c.drawImage(frame, 0, 0, node.width, node.height);
      const layer = document.createElement("canvas");
      layer.width = Math.ceil(w);
      layer.height = Math.ceil(h);
      const l = layer.getContext("2d")!;
      l.fillStyle = "#6f7278";
      l.fillRect(0, 0, w, h);
      if (shot) {
        const scale = Math[fit === "cover" ? "max" : "min"](
          w / shot.width,
          h / shot.height,
        );
        l.fillStyle = "#000";
        l.fillRect(0, 0, w, h);
        l.drawImage(
          shot,
          (w - shot.width * scale) / 2,
          (h - shot.height * scale) / 2,
          shot.width * scale,
          shot.height * scale,
        );
      }
      if (mask) {
        l.drawImage(mask, 0, 0, w, h);
      } else if (s.round || s.r) {
        l.globalCompositeOperation = "destination-in";
        l.beginPath();
        if (s.r) l.roundRect(0, 0, w, h, s.r * node.width);
        else l.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
        l.fill();
      }
      c.drawImage(layer, x, y, w, h);
      if (s.r !== undefined) c.drawImage(frame, 0, 0, node.width, node.height);
    })().catch(() => live && say("The frame did not load."));
    return () => {
      live = false;
    };
  }, [item, shot, fit, background]);
  async function choose(file?: File) {
    if (!file) return;
    if (file.size > 16_000_000 || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
      say("Choose a PNG, JPEG or WebP under 16 MB.");
      return;
    }
    try {
      setShot(await createImageBitmap(file));
      say("Placed. Your image stays in this browser.");
    } catch {
      say("That image could not be read.");
    }
  }
  return (
    <>
      <div className="dsn-mockup">
        <canvas ref={canvas} role="img" aria-label={`${item.name} mockup`} />
      </div>
      <div className="grad-bar">
        <label className="dsn-file grad-cta">
          Choose your screenshot
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => choose(e.target.files?.[0])}
          />
        </label>
        <label>
          Fit
          <select
            value={fit}
            onChange={(e) => setFit(e.target.value as "cover")}
          >
            <option value="cover">Fill screen</option>
            <option value="contain">Show whole image</option>
          </select>
        </label>
        <label>
          Background
          <input
            type="color"
            value={background || "#ffffff"}
            onChange={(e) => setBackground(e.target.value)}
          />
        </label>
        {background && (
          <button onClick={() => setBackground("")}>Transparent</button>
        )}
        <button
          onClick={async () => {
            saveFile(
              await canvasBlob(canvas.current!, "image/png"),
              `${item.id}.png`,
            );
            say("Downloaded PNG.");
          }}
        >
          Download PNG
        </button>
      </div>
      <p role="status">{status}</p>
      <h2>Original frame</h2>
      <Originals item={item} />
    </>
  );
}

export function ListedDetail({
  category,
  item,
}: {
  category: ListedCategory;
  item: ListedResource;
}) {
  return (
    <div className="grad-actions">
      {"originals" in item ? (
        <FontTool item={item} />
      ) : isVectorPattern(item) ? (
        <PatternTool item={item} />
      ) : category === "mockups" ? (
        <MockupTool item={item as ImageResource} />
      ) : category === "wallpapers" ? (
        <WallpaperTool item={item as ImageResource} />
      ) : (
        <TextureTool item={item as ImageResource} />
      )}
      <Common category={category} item={item} />
    </div>
  );
}
