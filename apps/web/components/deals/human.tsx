"use client";
import { useEffect, useRef } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
type Turnstile = {
  render(el: HTMLElement, options: { sitekey: string }): string;
  remove(id: string): void;
};
/** Cloudflare Turnstile. Renders nothing until a site key is configured. */
export function HumanCheck() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!SITE_KEY || !box.current) return;
    const el = box.current;
    let id: string | undefined;
    const api = () =>
      (window as unknown as { turnstile?: Turnstile }).turnstile;
    const draw = () => {
      id = api()?.render(el, { sitekey: SITE_KEY });
    };
    if (api()) draw();
    else {
      const script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = draw;
      document.head.append(script);
    }
    return () => {
      if (id) api()?.remove(id);
    };
  }, []);
  return SITE_KEY ? <div ref={box} /> : null;
}
