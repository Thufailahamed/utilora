"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useEffect, useState } from "react";
import {
  effectPoster,
  triggerNames,
  type EffectBrief,
} from "@utilora/tool-registry/effects";
import { previewDocument } from "@/lib/effect-browser";

/** The running effect, laid over its still picture. It takes no input. */
function LivePreview({ effect }: { effect: EffectBrief }) {
  const [doc, setDoc] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    // The still picture stays when the code cannot be loaded.
    previewDocument(effect).then(
      (d) => live && setDoc(d),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [effect]);
  if (!doc) return null;
  return (
    <iframe
      title={`${effect.name} preview`}
      srcDoc={doc}
      sandbox="allow-scripts"
      tabIndex={-1}
      aria-hidden="true"
      className={ready ? "is-ready" : undefined}
      onLoad={() => setTimeout(() => setReady(true), 180)}
    />
  );
}

export function EffectCard({
  effect,
  live = false,
  eager = false,
  saved,
  onSave,
}: {
  effect: EffectBrief;
  live?: boolean;
  eager?: boolean;
  saved?: boolean;
  onSave?: () => void;
}) {
  return (
    <article className="fx-card" data-id={effect.id}>
      <Link href={`/design/effects/${effect.id}`} prefetch={false}>
        <span className="fx-view">
          <img
            src={effectPoster(effect.id)}
            alt=""
            width={720}
            height={450}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : undefined}
          />
          {live && !effect.flashes && <LivePreview effect={effect} />}
        </span>
        <span className="fx-label">
          <strong>{effect.name}</strong>
          <small>{triggerNames(effect)}</small>
        </span>
      </Link>
      {onSave && (
        <button
          className="grad-round"
          aria-pressed={!!saved}
          aria-label={`Save ${effect.name}`}
          onClick={onSave}
        >
          <Heart size={18} aria-hidden="true" />
        </button>
      )}
    </article>
  );
}
