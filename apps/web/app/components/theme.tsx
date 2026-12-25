"use client";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { notifyStoreChanged } from "@/lib/local-store";

function preferredDark() {
  const value = localStorage.getItem("utilora.theme");
  return value
    ? value === "dark"
    : window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function Theme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    function sync() {
      try {
        const next = preferredDark();
        document.documentElement.dataset.theme = next ? "dark" : "light";
        setDark(next);
      } catch {
        // Keep the current theme if storage is unavailable.
      }
    }
    sync();
    window.addEventListener("utilora:store", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("utilora:store", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return (
    <button
      type="button"
      className="icon-button"
      aria-label="Toggle color theme"
      aria-pressed={dark}
      onClick={() => {
        const next = !dark;
        setDark(next);
        document.documentElement.dataset.theme = next ? "dark" : "light";
        localStorage.setItem("utilora.theme", next ? "dark" : "light");
        notifyStoreChanged("theme");
      }}
    >
      {dark ? (
        <Sun size={20} aria-hidden="true" />
      ) : (
        <Moon size={20} aria-hidden="true" />
      )}
    </button>
  );
}
