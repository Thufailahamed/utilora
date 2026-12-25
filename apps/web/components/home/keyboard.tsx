"use client";

import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, Delete } from "lucide-react";
import { catalogTools, type CatalogTool } from "@utilora/tool-registry/catalog";
import { toolHref } from "@/lib/format";
import { popularTools } from "@/lib/navigation";
import { getToolIcon } from "@/lib/tool-icons";
import { WeightText } from "./weight-text";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const index = catalogTools.map((tool) => ({
  tool,
  name: tool.name.toLowerCase(),
  all: ` ${tool.name} ${tool.aliases.join(" ")}`.toLowerCase(),
}));

/** Shown before anything is typed. */
const picks = popularTools.flatMap(
  (id) => catalogTools.find((tool) => tool.id === id) ?? [],
);

/** Tools with a word that starts with the typed text, best match first. */
function search(text: string): CatalogTool[] {
  const query = text.trim().toLowerCase();
  if (!query) return [];
  return index
    .filter((entry) => entry.all.includes(` ${query}`))
    .sort(
      (a, b) =>
        Number(b.name.startsWith(query)) - Number(a.name.startsWith(query)) ||
        a.name.length - b.name.length,
    )
    .map((entry) => entry.tool);
}

/** Letters that would still leave at least one tool. */
function nextLetters(text: string) {
  const query = ` ${text.trimStart().toLowerCase()}`;
  const letters = new Set<string>();
  for (const { all } of index)
    for (
      let at = all.indexOf(query);
      at >= 0;
      at = all.indexOf(query, at + 1)
    ) {
      const letter = all[at + query.length];
      if (letter) letters.add(letter);
    }
  return letters;
}

/** A keyboard you can play: lit keys lead somewhere, dark keys do not. */
export function Keyboard({ toolCount }: { toolCount: number }) {
  const [text, setText] = useState("");
  const board = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const hits = useMemo(() => search(text), [text]);
  const lit = useMemo(() => nextLetters(text), [text]);

  const press = (key: string) => {
    const el = board.current?.querySelector<HTMLElement>(`[data-key="${key}"]`);
    if (!el) return;
    el.dataset.down = "true";
    window.setTimeout(() => delete el.dataset.down, 130);
  };
  const type = (key: string) => {
    press(key);
    setText((value) =>
      key === "back"
        ? value.slice(0, -1)
        : key === "space"
          ? `${value} `
          : (value + key).slice(0, 40),
    );
  };
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    press("enter");
    const query = text.trim();
    router.push(query ? `/search?q=${encodeURIComponent(query)}` : "/tools");
  };
  const echo = (event: KeyboardEvent) => {
    const key =
      { Backspace: "back", " ": "space" }[event.key] ?? event.key.toLowerCase();
    if (/^([a-z]|back|space)$/.test(key)) press(key);
  };

  return (
    <section className="kb" aria-labelledby="keyboard-title">
      <header className="ut-head">
        <h2 id="keyboard-title">
          <WeightText>Play a letter.</WeightText>
        </h2>
        <p>
          Lit keys lead to a tool. Use your own keyboard, or press these ones.
        </p>
      </header>
      <form role="search" aria-label="Search Utilora tools" onSubmit={submit}>
        <input
          ref={input}
          type="search"
          value={text}
          maxLength={40}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={echo}
          aria-label="What do you want to do?"
          placeholder="merge pdf"
          autoComplete="off"
          enterKeyHint="search"
        />
        <p role="status">
          {text.trim()
            ? `${hits.length} ${hits.length === 1 ? "tool" : "tools"}`
            : `${toolCount} tools`}
        </p>
      </form>
      <ul className="kb-hits">
        {(text.trim() ? hits : picks).slice(0, 4).map((tool, i) => {
          const Icon = getToolIcon(tool.id);
          return (
            <li key={tool.id} style={{ "--n": i } as CSSProperties}>
              <Link href={toolHref(tool)}>
                <Icon aria-hidden="true" />
                <span>{tool.name}</span>
                <ArrowRight aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
      {/* Pointer shortcut for the field above, which does the same by itself. */}
      <div className="kb-board" ref={board} aria-hidden="true" data-cur="Press">
        {ROWS.map((row, y) => (
          <div key={row}>
            {y === 2 && (
              <button
                type="button"
                tabIndex={-1}
                className="kb-key is-wide"
                data-key="back"
                onClick={() => type("back")}
              >
                <Delete />
              </button>
            )}
            {Array.from(row, (letter, x) => (
              <button
                key={letter}
                type="button"
                tabIndex={-1}
                className="kb-key"
                data-key={letter}
                data-lit={lit.has(letter)}
                style={{ "--n": x + y * 2 } as CSSProperties}
                onClick={() => type(letter)}
              >
                {letter}
              </button>
            ))}
            {y === 2 && (
              <button
                type="button"
                tabIndex={-1}
                className="kb-key is-wide is-enter"
                data-key="enter"
                onClick={() => submit()}
              >
                <CornerDownLeft />
              </button>
            )}
          </div>
        ))}
        <div>
          <button
            type="button"
            tabIndex={-1}
            className="kb-key is-space"
            data-key="space"
            data-lit={lit.has(" ")}
            onClick={() => type("space")}
          >
            space
          </button>
        </div>
      </div>
    </section>
  );
}
