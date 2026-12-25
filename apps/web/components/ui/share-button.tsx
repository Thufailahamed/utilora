"use client";

import { Share2 } from "lucide-react";
import { copyText } from "@/lib/clipboard";
import { useToast } from "./toast";

export function ShareButton({
  title,
  text,
  className = "button button-secondary",
}: {
  title: string;
  text?: string;
  className?: string;
}) {
  const { notify } = useToast();
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text: text ?? title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
      }
    }
    const ok = await copyText(url);
    notify(
      ok
        ? "Link copied to clipboard."
        : "Could not copy the link automatically.",
      ok ? "success" : "error",
    );
  }
  return (
    <button type="button" className={className} onClick={() => void share()}>
      <Share2 size={16} aria-hidden="true" />
      Share
    </button>
  );
}
