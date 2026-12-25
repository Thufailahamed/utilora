"use client";

import { useEffect, useRef, useState } from "react";
import {
  Archive,
  BookOpen,
  Briefcase,
  Camera,
  ChefHat,
  Code,
  Download,
  Dumbbell,
  Film,
  Gamepad2,
  GraduationCap,
  Heart,
  House,
  ImageUp,
  Leaf,
  Lock,
  Music,
  Palette,
  Plane,
  Receipt,
  RotateCcw,
  Star,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { folderFile, type FolderIcon } from "@utilora/tool-registry/folders";
import { useToast } from "@/components/ui/toast";
import {
  compose,
  encode,
  FORMATS,
  loadImage,
  PLAIN,
  saveFile,
  svgEmblem,
  textEmblem,
  type EmblemStyle,
  type Format,
} from "@/lib/folder-art";
import { FORMAT_NAMES } from "./format";

const SYMBOLS: [string, LucideIcon][] = [
  ["Heart", Heart],
  ["Star", Star],
  ["Home", House],
  ["Work", Briefcase],
  ["Study", GraduationCap],
  ["Reading", BookOpen],
  ["Photos", Camera],
  ["Film", Film],
  ["Music", Music],
  ["Games", Gamepad2],
  ["Code", Code],
  ["Design", Palette],
  ["Travel", Plane],
  ["Cooking", ChefHat],
  ["Fitness", Dumbbell],
  ["Garden", Leaf],
  ["Family", Users],
  ["Money", Wallet],
  ["Receipts", Receipt],
  ["Private", Lock],
  ["Archive", Archive],
];
const STYLES: [EmblemStyle, string][] = [
  ["pressed", "Pressed in"],
  ["white", "White"],
  ["ink", "Ink"],
];
const PREVIEWS = [128, 64, 32];

export function FolderStudio({
  folder,
  collection,
}: {
  folder: FolderIcon;
  collection: string;
}) {
  const main = useRef<HTMLCanvasElement>(null);
  const small = useRef<(HTMLCanvasElement | null)[]>([]);
  const [base, setBase] = useState<HTMLImageElement | null>(null);
  const [recipe, setRecipe] = useState(PLAIN);
  const [symbol, setSymbol] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<Format | null>(null);
  const { notify } = useToast();
  const set = (part: Partial<typeof PLAIN>) =>
    setRecipe((now) => ({ ...now, ...part }));

  useEffect(() => {
    let live = true;
    loadImage(folderFile(folder.id)).then(
      (image) => live && setBase(image),
      () => live && notify("The icon could not be loaded.", "error"),
    );
    return () => {
      live = false;
    };
  }, [folder.id, notify]);

  useEffect(() => {
    if (!base) return;
    const frame = requestAnimationFrame(() => {
      const art = compose(base, recipe);
      for (const canvas of [main.current, ...small.current]) {
        const context = canvas?.getContext("2d");
        if (!canvas || !context) continue;
        context.imageSmoothingQuality = "high";
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(art, 0, 0, canvas.width, canvas.height);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [base, recipe]);

  const clearEmblem = () => {
    setSymbol("");
    setText("");
    set({ emblem: null });
  };

  async function pickSymbol(name: string, button: HTMLButtonElement) {
    if (symbol === name) return clearEmblem();
    setSymbol(name);
    setText("");
    set({ emblem: await svgEmblem(button.querySelector("svg")!) });
  }

  function type(value: string) {
    const letters = [
      ...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
        value,
      ),
    ]
      .slice(0, 3)
      .map((part) => part.segment)
      .join("");
    setText(letters);
    setSymbol("");
    set({ emblem: letters.trim() ? textEmblem(letters.trim()) : null });
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 16_000_000)
      return notify("Choose a PNG, JPEG or WebP under 16 MB.", "error");
    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      setSymbol("");
      setText("");
      set({ emblem: image });
    } catch {
      notify("That image could not be read.", "error");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function download(format: Format) {
    if (!base) return;
    setBusy(format);
    try {
      const changed = recipe.hue !== 0 || recipe.emblem;
      saveFile(
        await encode(compose(base, recipe), format),
        `${folder.id}${changed ? "-custom" : ""}.${format}`,
      );
      notify(`${folder.name} downloaded`);
    } catch {
      notify("The download failed. Please try again.", "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="fold-studio">
      <div className="fold-stage">
        <canvas
          ref={main}
          width={1024}
          height={1024}
          role="img"
          aria-label={`${folder.name} folder icon preview`}
          style={{ backgroundImage: `url(${folderFile(folder.id)})` }}
          data-ready={base ? "" : undefined}
        />
        <ul aria-hidden="true">
          {PREVIEWS.map((size, i) => (
            <li key={size}>
              <canvas
                ref={(node) => {
                  small.current[i] = node;
                }}
                width={size * 2}
                height={size * 2}
                style={{ width: size, height: size }}
              />
              {size} px
            </li>
          ))}
        </ul>
      </div>
      <div className="fold-panel">
        <p>{collection}</p>
        <h1>{folder.name}</h1>

        <label className="fold-field">
          <span>
            Colour shift <small>{recipe.hue}°</small>
          </span>
          <input
            type="range"
            min={-180}
            max={180}
            value={recipe.hue}
            onChange={(e) => set({ hue: Number(e.target.value) })}
          />
        </label>

        <fieldset>
          <legend>Symbol</legend>
          <div className="fold-symbols">
            {SYMBOLS.map(([name, Icon]) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                title={name}
                aria-pressed={symbol === name}
                onClick={(e) => pickSymbol(name, e.currentTarget)}
              >
                <Icon size={20} strokeWidth={2.4} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="fold-row">
            <label>
              <span className="sr-only">Initials, up to 3 characters</span>
              <input
                type="text"
                value={text}
                placeholder="Or initials"
                onChange={(e) => type(e.target.value)}
              />
            </label>
            <label className="fold-upload">
              <ImageUp size={18} aria-hidden="true" />
              Your logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  void upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <p className="fold-note">
            Logos become a one-colour shape, so use one with a transparent
            background. It stays on your device.
          </p>
        </fieldset>

        {recipe.emblem && (
          <>
            <div className="fold-chips" role="group" aria-label="Symbol finish">
              {STYLES.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={recipe.style === value}
                  onClick={() => set({ style: value })}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="fold-field">
              <span>
                Symbol size <small>{Math.round(recipe.scale * 100)}%</small>
              </span>
              <input
                type="range"
                min={12}
                max={36}
                value={Math.round(recipe.scale * 100)}
                onChange={(e) => set({ scale: Number(e.target.value) / 100 })}
              />
            </label>
          </>
        )}

        <div className="fold-downloads">
          {FORMATS.map((format, i) => (
            <button
              key={format}
              type="button"
              className={i === 0 ? "fold-cta" : undefined}
              disabled={!base || busy !== null}
              onClick={() => download(format)}
            >
              <Download size={18} aria-hidden="true" />
              {busy === format ? "Preparing" : FORMAT_NAMES[format]}
            </button>
          ))}
        </div>
        {(recipe.hue !== 0 || recipe.emblem) && (
          <button
            type="button"
            className="fold-reset"
            onClick={() => {
              clearEmblem();
              setRecipe(PLAIN);
            }}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Start over
          </button>
        )}
      </div>
    </div>
  );
}
