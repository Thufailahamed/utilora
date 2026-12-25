"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Share2,
  Trophy,
} from "lucide-react";
import { count, hasPlayApi, playApi } from "@/lib/play/api";
import { remember, track, useBest, write } from "@/lib/play/store";
import { ReportButton } from "./report";
import { useAccount } from "./service";
import { FavoriteButton } from "./game-card";

const PROTOCOL = 1;
type Phase = "idle" | "loading" | "ready" | "slow";

export function Player({
  slug,
  title,
  category,
  theme,
  src,
  highScore,
  autoStart,
}: {
  slug: string;
  title: string;
  category: string;
  theme?: string;
  src: string;
  highScore: boolean;
  autoStart: boolean;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const session = useRef("");
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [expanded, setExpanded] = useState(false);
  const [note, setNote] = useState("");
  const best = useBest(slug);
  const account = useAccount();
  const signedIn = Boolean(account);
  // The server times a run from the moment play starts.
  const ranked = useRef<Promise<string | null>>(Promise.resolve(null));
  const [invite, setInvite] = useState("");
  const configured = /^https?:/.test(src);
  const origin = configured ? new URL(src).origin : "";

  const start = useCallback(() => {
    session.current = crypto.randomUUID();
    setPhase("loading");
    setRun((n) => n + 1);
    remember(slug);
    track(slug, { type: "play" });
    count(slug, "starts");
    // An invite code arrives in the fragment and belongs to the game frame.
    setInvite(/^#join=[\w-]+$/.test(location.hash) ? location.hash : "");
  }, [slug]);

  useEffect(() => {
    ranked.current =
      run && highScore && signedIn && hasPlayApi
        ? playApi<{ run: string }>("/runs", { slug })
            .then((r) => r.run)
            .catch(() => null)
        : Promise.resolve(null);
  }, [run, slug, highScore, signedIn]);

  useEffect(() => {
    if (autoStart && configured) start();
  }, [autoStart, configured, start]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const data = event.data;
      // Only our frame, on the games origin, with this session, is trusted.
      if (
        event.origin !== origin ||
        event.source !== frame.current?.contentWindow
      )
        return;
      if (
        !data ||
        data.utilora !== PROTOCOL ||
        data.session !== session.current
      )
        return;
      if (data.type === "ready") setPhase("ready");
      if (data.type === "error") count(slug, "failures");
      if (data.type === "highscore") {
        const score = data.payload?.score;
        if (Number.isSafeInteger(score) && score > 0) {
          write(`play.best.${slug}`, score);
          track(slug, { type: "score", score });
          void ranked.current.then(
            (id) =>
              id && playApi("/scores", { run: id, score }).catch(() => {}),
          );
        }
      }
      if (data.type === "result") {
        const won = data.payload?.won === true;
        track(slug, { type: "result", won });
        count(slug, "completes");
      }
      if (data.type === "daily")
        track(slug, {
          type: "daily",
          diff: String(data.payload?.diff),
          date: String(data.payload?.date),
        });
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [origin, slug]);

  useEffect(() => {
    if (phase !== "loading") return;
    const timer = setTimeout(() => setPhase("slow"), 15_000);
    return () => clearTimeout(timer);
  }, [phase, run]);

  useEffect(() => {
    const sync = () => {
      if (!document.fullscreenElement) setExpanded(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", esc);
    };
  }, []);

  function onLoad() {
    frame.current?.contentWindow?.postMessage(
      {
        utilora: PROTOCOL,
        type: "init",
        session: session.current,
        shareUrl: location.origin + location.pathname,
      },
      origin,
    );
    frame.current?.focus();
  }

  async function fullscreen() {
    if (expanded) {
      if (document.fullscreenElement) await document.exitFullscreen();
      setExpanded(false);
      return;
    }
    setExpanded(true); // CSS fallback for browsers without element fullscreen
    try {
      await stage.current?.requestFullscreen();
    } catch {
      /* fallback applies */
    }
  }

  async function share() {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setNote("Link copied");
      }
    } catch {
      /* cancelled */
    }
  }

  return (
    <div
      className="pl-player"
      ref={stage}
      data-cat={category}
      data-play={theme}
      data-expanded={expanded}
    >
      <div className="pl-stage" data-slug={slug}>
        {phase !== "idle" && (
          <iframe
            key={run}
            ref={frame}
            src={src + invite}
            title={`${title} game`}
            onLoad={onLoad}
            sandbox="allow-scripts allow-same-origin allow-pointer-lock"
            allow="fullscreen; clipboard-write; web-share"
            referrerPolicy="no-referrer"
          />
        )}
        {!configured && (
          <div className="pl-loading" role="status">
            Games are not available on this site yet.
          </div>
        )}
        {configured && phase === "idle" && (
          <button type="button" className="pl-start" onClick={start}>
            <img
              src={`/play/cards/${slug}.webp`}
              alt=""
              width={640}
              height={480}
            />
            <span className="pl-start-pill">
              <Play size={20} fill="currentColor" aria-hidden /> Play {title}
            </span>
          </button>
        )}
        {phase === "loading" && (
          <div className="pl-loading" role="status">
            <span className="spinner" aria-hidden />
            Loading {title}
          </div>
        )}
        {phase === "slow" && (
          <div className="pl-loading" role="alert">
            <p>This game is taking longer than expected.</p>
            <button type="button" className="pl-btn pl-primary" onClick={start}>
              Try again
            </button>
            <button
              type="button"
              className="pl-btn"
              onClick={() => setPhase("ready")}
            >
              Keep waiting
            </button>
          </div>
        )}
      </div>
      <div className="pl-toolbar">
        <strong>{title}</strong>
        {highScore && best > 0 && (
          <span className="pl-best">
            <Trophy size={15} aria-hidden /> Best {best.toLocaleString("en-US")}
          </span>
        )}
        <span className="pl-spacer" />
        <span role="status" className="pl-muted">
          {note}
        </span>
        <button
          type="button"
          className="pl-tool"
          onClick={start}
          disabled={phase === "idle"}
        >
          <RotateCcw size={16} aria-hidden />
          <span>Restart</span>
        </button>
        <button type="button" className="pl-tool" onClick={share}>
          <Share2 size={16} aria-hidden />
          <span>Share</span>
        </button>
        <FavoriteButton slug={slug} title={title} className="pl-tool" />
        <ReportButton slug={slug} />
        <button
          type="button"
          className="pl-tool"
          onClick={fullscreen}
          aria-pressed={expanded}
        >
          {expanded ? (
            <Minimize2 size={16} aria-hidden />
          ) : (
            <Maximize2 size={16} aria-hidden />
          )}
          <span>{expanded ? "Exit" : "Fullscreen"}</span>
        </button>
      </div>
    </div>
  );
}
