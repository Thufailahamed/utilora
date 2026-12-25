"use client";

import {
  effectDocument,
  effectFile,
  effectSourceFile,
  effectThemeFile,
  standalonePage,
  transitionUrl,
  withAutoplay,
  withOrigin,
  type EffectSourceFiles,
  type EffectBrief,
} from "@utilora/tool-registry/effects";
import { readJSON, writeJSON } from "@/lib/local-store";

const cache = new Map<string, Promise<string>>();
function text(url: string) {
  let request = cache.get(url);
  if (!request) {
    request = fetch(url).then((r) => {
      if (!r.ok) throw Error("Effect unavailable");
      return r.text();
    });
    request.catch(() => cache.delete(url));
    cache.set(url, request);
  }
  return request;
}

export const loadEffects = async () =>
  JSON.parse(await text("/design/effects/catalog.json")) as EffectBrief[];

/** A page that plays by itself, for a sandboxed preview frame. */
export async function previewDocument(effect: EffectBrief): Promise<string> {
  const { AUTOPLAY } = await import("@utilora/tool-registry/effects/autoplay");
  const autoplay = AUTOPLAY.replace("MODE", effect.autoplay);
  if (!effect.file)
    return withAutoplay(await text(effectFile(effect.id)), autoplay);
  const [glsl, runner, files] = await Promise.all([
    text(transitionUrl(effect.file)),
    import("@utilora/tool-registry/effects/transition"),
    import("@utilora/tool-registry/effects/files.json"),
  ]);
  return effectDocument(
    effect,
    runner.transitionCode(
      glsl,
      runner.transitionPictures(effect.id, files.pictures),
    ),
    { autoplay },
  );
}

export const collectedPage = (id: string) => text(effectFile(id));
/** A collected page with its shared scripts written into it. */
export const wholePage = async (id: string) =>
  standalonePage(await collectedPage(id), window.location.origin, text);
export const effectSourceFiles = async (id: string) =>
  JSON.parse(await text(effectSourceFile(id))) as EffectSourceFiles;

const INSTALL = ["react", "react-dom", "tailwindcss", "tw-animate-css"];
export const installLine = (source: EffectSourceFiles) =>
  `npm install ${[...INSTALL, "@tailwindcss/typography", ...source.npm].join(" ")}`;

/** The component as a folder: sources, theme, licence and a working page. */
export async function sourceZip(effect: EffectBrief): Promise<Blob> {
  const source = await effectSourceFiles(effect.id);
  const [{ createZip }, theme, license, page] = await Promise.all([
    import("@utilora/archive-engine"),
    text(effectThemeFile(source.lib)),
    text(`/design/effects/licenses/${source.lib}.txt`),
    wholePage(effect.id),
  ]);
  const { origin } = window.location;
  const readme = `# ${effect.name}

${effect.summary}

By ${effect.author}: ${effect.url}
Licence: ${effect.license}, see LICENSE.txt. Keep that file with the code.

- preview.html: open it in a browser, nothing to install.
- source/: the original TypeScript files. Start with source/${source.demo}
- theme.css: the Tailwind theme that the classes use.

${installLine(source)}

Import paths such as "@/lib/utils" point at the files in source/. Change them
to match your project. Demo pictures are public domain: ${origin}/design/sources
`;
  const files: Record<string, string> = {
    "README.md": readme,
    "LICENSE.txt": license,
    "theme.css": theme,
    "preview.html": page,
  };
  for (const [path, code] of Object.entries(source.files))
    files[`source/${path}`] = withOrigin(code, origin);
  const { bytes } = createZip(
    Object.entries(files).map(([name, content]) => ({
      name,
      bytes: new TextEncoder().encode(content),
    })),
  );
  return new Blob([bytes as Uint8Array<ArrayBuffer>], {
    type: "application/zip",
  });
}

export const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Previews play unless the visitor stopped them or prefers less motion. */
export const previewsOn = () =>
  readJSON<boolean | null>("effect-previews", null) ?? !reducedMotion();
export const setPreviews = (on: boolean) => writeJSON("effect-previews", on);
