"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronsLeftRight, MousePointer2 } from "lucide-react";

type Effect = { label: string; name: string; href: string; filter: string };

export function ImageSampler({ effects }: { effects: Effect[] }) {
  const [active, select] = useState(0);
  const [split, move] = useState(48);
  const effect = effects[active];
  if (!effect) return null;
  return (
    <section
      className="home-section studio-sample"
      aria-labelledby="sample-title"
    >
      <div className="sample-copy">
        <p className="eyebrow">Image tools · Live preview</p>
        <h2 id="sample-title">Try an edit.</h2>
        <p>
          Choose an effect and drag the divider to compare it with the original.
          Open the tool to edit your own image.
        </p>
        <div className="sample-picker" role="group" aria-label="Preview effect">
          {effects.map(({ label }, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={index === active}
              onClick={() => select(index)}
            >
              {label}
            </button>
          ))}
        </div>
        <Link
          className="button button-primary"
          href={effect.href}
          prefetch={false}
        >
          {effect.name} <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>
      <div
        className="sample-frame"
        style={{ "--split": split + "%" } as CSSProperties}
      >
        <Image
          src="/utilora-toolkit.webp"
          fill
          unoptimized
          alt="ZappyKit’s lime glass block, metal dial and floating keys"
        />
        <Image
          className="sample-effect"
          src="/utilora-toolkit.webp"
          fill
          unoptimized
          alt=""
          style={{ filter: effect.filter }}
        />
        <span className="sample-handle" aria-hidden="true">
          <ChevronsLeftRight size={24} />
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(event) => move(event.currentTarget.valueAsNumber)}
          aria-label="Compare original with effect"
          aria-valuetext={`${split}% original, ${100 - split}% ${effect.label}`}
        />
      </div>
    </section>
  );
}

export function HomePointer() {
  const cursor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const point = cursor.current;
    const page = point?.closest<HTMLElement>(".home-page");
    if (!point || !page) return;
    const label = point.querySelector("span")!;
    const enabled = matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (min-width: 901px)",
    );
    let tilted: HTMLElement | null = null;
    function resetTilt() {
      tilted?.style.removeProperty("--pitch");
      tilted?.style.removeProperty("--yaw");
      tilted = null;
    }
    const clear = () => {
      resetTilt();
      page.classList.remove("studio-tracking");
      point.hidden = true;
    };
    const track = (event: PointerEvent) => {
      const target = event.target;
      if (
        !(target instanceof Element) ||
        !enabled.matches ||
        event.pointerType !== "mouse" ||
        document.documentElement.dataset.reduceMotion === "true" ||
        page.querySelector(".orbit-pause input:checked") ||
        target.closest("input,textarea,select,[role=dialog],.sample-frame")
      )
        return clear();
      const tile = target.closest<HTMLElement>(".orbit-link");
      const control = target.closest<HTMLElement>("a,button");
      if (tilted !== tile) resetTilt();
      if (tile) {
        tilted = tile;
        const rect = tile.getBoundingClientRect();
        tile.style.setProperty(
          "--pitch",
          (0.5 - (event.clientY - rect.top) / rect.height) * 14 + "deg",
        );
        tile.style.setProperty(
          "--yaw",
          ((event.clientX - rect.left) / rect.width - 0.5) * 14 + "deg",
        );
      }
      const text =
        tile?.dataset.pointer ||
        (control ? "" : target.closest(".studio-intro") ? "You" : "");
      if (label.textContent !== text) label.textContent = text;
      point.classList.toggle("on-link", !!control);
      point.classList.toggle("flip", event.clientX > innerWidth - 142);
      point.style.transform = `translate3d(${event.clientX - 5}px,${event.clientY - 4}px,0)`;
      point.hidden = false;
      page.classList.add("studio-tracking");
    };
    page.addEventListener("pointermove", track);
    page.addEventListener("pointerleave", clear);
    page.addEventListener("pointerdown", clear);
    document.addEventListener("keydown", clear);
    window.addEventListener("blur", clear);
    enabled.addEventListener("change", clear);
    return () => {
      clear();
      page.removeEventListener("pointermove", track);
      page.removeEventListener("pointerleave", clear);
      page.removeEventListener("pointerdown", clear);
      document.removeEventListener("keydown", clear);
      window.removeEventListener("blur", clear);
      enabled.removeEventListener("change", clear);
    };
  }, []);
  return (
    <div className="studio-pointer" ref={cursor} hidden aria-hidden="true">
      <MousePointer2 size={30} strokeWidth={2.2} />
      <span />
    </div>
  );
}
