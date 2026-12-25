"use client";

import { Search } from "lucide-react";
import { Kbd, cx } from "./primitives";

export function openCommandPalette() {
  window.dispatchEvent(new CustomEvent("utilora:open-search"));
}

export function SearchTrigger({
  variant = "header",
  placeholder = "Search tools, categories and pages…",
  className,
}: {
  variant?: "header" | "hero" | "inline";
  placeholder?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={cx("search-trigger", `search-trigger-${variant}`, className)}
      onClick={openCommandPalette}
      aria-haspopup="dialog"
    >
      <Search size={variant === "hero" ? 21 : 17} aria-hidden="true" />
      <span className="search-trigger-text">{placeholder}</span>
      <span className="search-trigger-key" aria-hidden="true">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </span>
    </button>
  );
}
