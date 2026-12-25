"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/lib/clipboard";
import { useToast } from "./toast";
import { cx } from "./primitives";

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  className = "button button-secondary button-small",
  iconOnly = false,
  ariaLabel,
  disabled,
}: {
  /** A function is called when the button is pressed. */
  text: string | (() => string);
  label?: string;
  copiedLabel?: string;
  className?: string;
  iconOnly?: boolean;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const { notify } = useToast();

  async function copy() {
    const ok = await copyText(typeof text === "function" ? text() : text);
    if (!ok) {
      notify(
        "Could not copy automatically. Select the text and copy it.",
        "error",
      );
      return;
    }
    setCopied(true);
    notify(copiedLabel);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button
      type="button"
      disabled={disabled}
      className={cx(className, iconOnly && "icon-button")}
      onClick={() => void copy()}
      aria-label={
        iconOnly ? (ariaLabel ?? (copied ? copiedLabel : label)) : undefined
      }
    >
      {copied ? (
        <Check size={16} aria-hidden="true" />
      ) : (
        <Copy size={16} aria-hidden="true" />
      )}
      {!iconOnly && <span>{copied ? copiedLabel : label}</span>}
    </button>
  );
}
