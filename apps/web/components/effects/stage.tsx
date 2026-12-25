"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  ExternalLink,
  FolderDown,
  Heart,
  Maximize,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  effectDocument,
  effectFile,
  effectPoster,
  isReactEffect,
  withAutoplay,
  type EffectBrief,
  type EffectCode,
  type EffectOption,
} from "@utilora/tool-registry/effects";
import { AUTOPLAY } from "@utilora/tool-registry/effects/autoplay";
import {
  readDesignList,
  rememberDesign,
  toggleFavorite,
} from "@/lib/design-browser";
import {
  collectedPage,
  previewsOn,
  sourceZip,
  wholePage,
} from "@/lib/effect-browser";
import { CopyButton } from "@/components/ui/copy-button";

const HINTS: Record<string, string> = {
  scroll: "Scroll inside the frame",
  pointer: "Move your mouse over it",
  drag: "Drag it",
  click: "Click it",
  loop: "It plays by itself",
};

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Without `code` the effect is a finished page, loaded from its file. */
export function EffectStage({
  effect,
  code,
  options = [],
}: {
  effect: EffectBrief;
  code?: EffectCode;
  options?: EffectOption[];
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [saved, setSaved] = useState(false);
  const [full, setFull] = useState(false);
  const [values, setValues] = useState<Record<string, number>>({});
  const [progress, setProgress] = useState(0);
  // Scrolling scenes would trap a page scroll, so they wait for a click.
  const scrolls = effect.triggers[0] === "scroll";
  const [open, setOpen] = useState(!scrolls);
  const key = `effects/${effect.id}`;
  const [loaded, setLoaded] = useState("");
  const [whole, setWhole] = useState("");
  const [failed, setFailed] = useState(false);
  const [packing, setPacking] = useState(false);
  const collected = !code;

  useEffect(() => {
    if (!collected) return;
    let live = true;
    const fail = () => live && setFailed(true);
    collectedPage(effect.id).then((t) => live && setLoaded(t), fail);
    // Ready before the button is pressed: copying cannot wait for a download.
    wholePage(effect.id).then((t) => live && setWhole(t), fail);
    return () => {
      live = false;
    };
  }, [collected, effect.id]);

  useEffect(() => {
    setMounted(true);
    setPlaying(previewsOn());
    setFull(document.fullscreenEnabled);
    setSaved(readDesignList("favorites").includes(key));
    rememberDesign(key);
  }, [key]);

  /** Code with the chosen settings written into it. */
  const tuned = useMemo<EffectCode | undefined>(() => {
    if (!code) return undefined;
    let js = code.js;
    for (const [name, value] of Object.entries(values))
      js = js.replace(
        new RegExp(`^(  ${name}: \\["1[fi]", )[^\\]]*`, "m"),
        (_, start: string) => `${start}${value}`,
      );
    return { ...code, js };
  }, [code, values]);
  const preview = useMemo(() => {
    const autoplay = AUTOPLAY.replace("MODE", effect.autoplay);
    if (code) return effectDocument(effect, code, { autoplay });
    return loaded && withAutoplay(loaded, autoplay);
  }, [effect, code, loaded]);
  const send = (name: string, value: number | boolean) =>
    frame.current?.contentWindow?.postMessage([name, value], "*");
  const page = () =>
    tuned
      ? effectDocument(effect, tuned, { origin: window.location.origin })
      : whole;
  const waiting = collected && !whole;
  const change = (name: string, value: number) => {
    setValues((v) => ({ ...v, [name]: value }));
    send(name, value);
  };
  const reset = () => {
    setValues({});
    setProgress(0);
    for (const o of options) send(o.name, o.value);
  };

  return (
    <>
      <div className="fx-stage" ref={stage}>
        <img
          src={effectPoster(effect.id)}
          alt={`Still from ${effect.name}`}
          width={720}
          height={450}
          fetchPriority="high"
        />
        {mounted && preview && (
          <iframe
            key={run}
            ref={frame}
            title={`${effect.name}, live`}
            srcDoc={preview}
            sandbox="allow-scripts"
            className={ready ? "is-ready" : undefined}
            style={open ? undefined : { pointerEvents: "none" }}
            onLoad={() => {
              if (!playing) send("pause", true);
              for (const [name, value] of Object.entries(values))
                send(name, value);
              setTimeout(() => setReady(true), 120);
            }}
          />
        )}
        {mounted && !open && (
          <button
            className="fx-take"
            onClick={() => {
              setOpen(true);
              frame.current?.focus();
            }}
          >
            <span>Click to scroll it yourself</span>
          </button>
        )}
      </div>
      <div className="fx-under">
        <p>
          {effect.triggers
            .map((t) => HINTS[t])
            .filter((t) => open || t !== HINTS.scroll)
            .join(". ")}
          {effect.flashes &&
            ". It contains flashes of light, so it waits for you."}
        </p>
        <div>
          <button
            onClick={() => {
              setPlaying(!playing);
              send("pause", playing);
            }}
          >
            {playing ? (
              <Pause size={17} aria-hidden="true" />
            ) : (
              <Play size={17} aria-hidden="true" />
            )}
            {playing ? "Pause demo" : "Play demo"}
          </button>
          <button
            onClick={() => {
              setReady(false);
              setRun(run + 1);
            }}
          >
            <RotateCcw size={17} aria-hidden="true" />
            Restart
          </button>
          {full && (
            <button onClick={() => stage.current?.requestFullscreen()}>
              <Maximize size={17} aria-hidden="true" />
              Full screen
            </button>
          )}
        </div>
      </div>
      {effect.file && (
        <fieldset className="fx-options">
          <legend>Settings</legend>
          <label>
            <span>
              Progress <small>{Math.round(progress * 100)}%</small>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={progress}
              onChange={(e) => {
                setProgress(+e.target.value);
                send("progress", +e.target.value);
              }}
            />
          </label>
          {options.map((o) => {
            const value = values[o.name] ?? o.value;
            return o.type === "bool" ? (
              <label key={o.name} className="is-check">
                <input
                  type="checkbox"
                  checked={!!value}
                  onChange={(e) => change(o.name, e.target.checked ? 1 : 0)}
                />
                <span>{o.label}</span>
              </label>
            ) : (
              <label key={o.name}>
                <span>
                  {o.label} <small>{+value.toFixed(3)}</small>
                </span>
                <input
                  type="range"
                  min={o.min}
                  max={o.max}
                  step={o.type === "int" ? 1 : (o.max - o.min) / 200}
                  value={value}
                  onChange={(e) => change(o.name, +e.target.value)}
                />
              </label>
            );
          })}
          {options.length > 0 && (
            <button type="button" onClick={reset}>
              Reset
            </button>
          )}
        </fieldset>
      )}
      <div className="grad-bar fx-get">
        <CopyButton
          text={page}
          label="Copy full page"
          className="grad-cta"
          disabled={waiting}
        />
        <button
          disabled={waiting}
          onClick={() =>
            save(new Blob([page()], { type: "text/html" }), `${effect.id}.html`)
          }
        >
          <Download size={17} aria-hidden="true" />
          Download HTML
        </button>
        {isReactEffect(effect) && (
          <button
            disabled={packing}
            onClick={() => {
              setPacking(true);
              sourceZip(effect)
                .then(
                  (zip) => save(zip, `${effect.id}.zip`),
                  () => setFailed(true),
                )
                .finally(() => setPacking(false));
            }}
          >
            <FolderDown size={17} aria-hidden="true" />
            Download React source
          </button>
        )}
        {!effect.file && (
          <a href={effectFile(effect.id)} target="_blank" rel="noopener">
            <ExternalLink size={17} aria-hidden="true" />
            Open in a tab
          </a>
        )}
        <button
          aria-pressed={saved}
          onClick={() => setSaved(toggleFavorite(key).includes(key))}
        >
          <Heart size={17} aria-hidden="true" />
          {saved ? "Saved" : "Save"}
        </button>
      </div>
      {failed && (
        <p role="alert">
          Part of this effect did not load. Check your connection and reload the
          page.
        </p>
      )}
    </>
  );
}
