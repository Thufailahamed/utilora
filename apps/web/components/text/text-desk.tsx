"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Check as Tick,
  ClipboardPaste,
  Copy,
  Download,
  FolderOpen,
  Redo2,
  Undo2,
  X,
} from "lucide-react";
import {
  countText,
  extractEmails,
  extractUrls,
  formatDuration,
  MAX_TEXT_CHARS,
} from "@utilora/text-engine";
import { WeightText } from "@/components/home/weight-text";
import { useToast } from "@/components/ui/toast";
import { useFileDrop } from "@/components/ui/use-file-drop";
import { copyText } from "@/lib/clipboard";
import { CHECKS, fixAll, marksOf, SAMPLE, type Mark } from "./text-checks";
import { MOVES } from "./text-moves";

type Past = { text: string; label: string };

/** Kept in memory only, so Back from a tool page still finds the text. */
let session: string | null = null;

const plain = (text: string) => text.replace(/\r\n?/g, "\n");
const count = new Intl.NumberFormat("en");

export function TextDesk() {
  const { notify } = useToast();
  const [text, setText] = useState(SAMPLE);
  const [own, setOwn] = useState(false);
  const [past, setPast] = useState<Past[]>([]);
  const [future, setFuture] = useState<Past[]>([]);
  const [status, setStatus] = useState("");
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const now = useRef(text);
  now.current = text;

  // Browsers and the server split words by slightly different rules.
  const [counted, setCounted] = useState(false);
  useEffect(() => setCounted(true), []);
  useEffect(() => {
    if (session === null) return;
    setText(session);
    setOwn(true);
  }, []);
  useEffect(() => {
    if (own) session = text;
    setCopied(false);
  }, [text, own]);

  /** A change that Undo takes back in one step. */
  const put = useCallback((next: string, label: string) => {
    if (next === now.current) {
      setStatus(`${label}: nothing to change.`);
      return;
    }
    if (next.length > MAX_TEXT_CHARS) {
      setProblem(
        `This would be over ${count.format(MAX_TEXT_CHARS)} characters. Work on a smaller part.`,
      );
      return;
    }
    const before = now.current;
    setPast((list) => [...list.slice(-49), { text: before, label }]);
    setFuture([]);
    setProblem("");
    setText(next);
    setStatus(`${label}: done.`);
  }, []);

  const receive = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      if (file.size > MAX_TEXT_CHARS * 4) {
        setProblem(
          "This file is too long for the desk. Try up to 250,000 characters.",
        );
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes.subarray(0, 4096).includes(0)) {
        setProblem(
          "This is not a plain text file. The files page can open it.",
        );
        return;
      }
      setOwn(true);
      put(plain(new TextDecoder().decode(bytes)), `Opened ${file.name}`);
    },
    [put],
  );
  const dragging = useFileDrop(receive);

  const shown = useDeferredValue(text);
  const found = useMemo(
    () => CHECKS.map((check) => ({ ...check, ranges: check.find(shown) })),
    [shown],
  );
  const problems = found.filter((entry) => entry.ranges.length);
  const sure = problems.filter((entry) => !entry.ask);
  const total = sure.reduce((sum, entry) => sum + entry.ranges.length, 0);
  const marks = useMemo(() => marksOf(found), [found]);
  const stats = useMemo(() => countText(shown), [shown]);
  const inside = useMemo(
    () =>
      [
        ["email", "emails", extractEmails(shown).matches],
        ["link", "links", extractUrls(shown).matches],
      ] as const,
    [shown],
  );

  async function paste() {
    setOwn(true);
    try {
      const value = plain(await navigator.clipboard.readText());
      if (value) {
        put(value, "Pasted");
        return;
      }
    } catch {
      // The browser said no; an empty sheet with the cursor in it will do.
    }
    put("", "Cleared");
    area.current?.focus();
    setStatus("The sheet is empty. Paste or type your text.");
  }

  function step(from: Past[], back: boolean) {
    const last = from.at(-1);
    if (!last) return;
    const other: Past = { text, label: last.label };
    if (back) {
      setPast(from.slice(0, -1));
      setFuture((list) => [...list, other]);
    } else {
      setFuture(from.slice(0, -1));
      setPast((list) => [...list, other]);
    }
    setText(last.text);
    setStatus(`${back ? "Undone" : "Done again"}: ${last.label}.`);
  }

  async function copy(value: string, what: string) {
    if (await copyText(value)) {
      if (what === "Text") setCopied(true);
      notify(`${what} copied.`);
    } else notify("Copying was blocked. Select the text instead.");
  }

  function save() {
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "zappykit-text.txt";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <section
      className="im-hero tx-hero"
      data-dragging={dragging || undefined}
      aria-labelledby="text-title"
    >
      <h1 id="text-title">
        <span className="tx-first">
          <WeightText>Paste it messy.</WeightText>
        </span>{" "}
        <span className="tx-marker">
          <WeightText>Copy it clean.</WeightText>
        </span>
      </h1>
      <p className="im-lead">
        The desk reads your text, marks what is off and fixes it in one press.
      </p>
      <p className="sr-only" role="status">
        {status}
      </p>

      <div className="tx-desk">
        <div className="tx-sheet">
          <div className="tx-bar">
            <button
              type="button"
              className="is-main"
              onClick={() => void paste()}
            >
              <ClipboardPaste aria-hidden="true" /> Paste yours
            </button>
            <button
              type="button"
              aria-label="Open a file"
              onClick={() => picker.current?.click()}
            >
              <FolderOpen aria-hidden="true" /> <span>Open</span>
            </button>
            <input
              ref={picker}
              type="file"
              className="sr-only"
              tabIndex={-1}
              accept=".txt,.md,.csv,.html,.htm,.json,.log,.srt,text/*"
              aria-label="Open a text file"
              onChange={(event) => {
                void receive(Array.from(event.target.files ?? []));
                event.target.value = "";
              }}
            />
            <i />
            <button
              type="button"
              aria-label="Undo"
              disabled={!past.length}
              onClick={() => step(past, true)}
            >
              <Undo2 aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Redo"
              disabled={!future.length}
              onClick={() => step(future, false)}
            >
              <Redo2 aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Download as a text file"
              disabled={!text}
              onClick={save}
            >
              <Download aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Empty the sheet"
              disabled={!text}
              onClick={() => {
                setOwn(true);
                put("", "Cleared");
                area.current?.focus();
              }}
            >
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="tx-page">
            <div className="tx-paint" ref={paper} aria-hidden="true">
              <Painted text={shown} marks={marks} />
            </div>
            <textarea
              ref={area}
              value={text}
              maxLength={MAX_TEXT_CHARS}
              spellCheck={false}
              aria-label="Your text"
              placeholder="Paste or type here, or drop a text file."
              onScroll={(event) => {
                if (paper.current)
                  paper.current.scrollTop = event.currentTarget.scrollTop;
              }}
              onChange={(event) => {
                setOwn(true);
                setProblem("");
                setText(event.target.value);
              }}
            />
          </div>
          <dl className="tx-stats">
            {(
              [
                ["Words", count.format(stats.words)],
                ["Characters", count.format(stats.characters)],
                ["Sentences", count.format(stats.sentences)],
                [
                  "To read",
                  stats.words ? formatDuration(stats.readingMinutes) : "0 sec",
                ],
              ] as const
            ).map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{counted ? value : "–"}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="tx-side" data-clean={!total || undefined}>
          <p className="tx-score">
            <strong key={total}>
              {total ? count.format(total) : text.trim() ? "Clean" : "Ready"}
            </strong>
            <span>
              {total
                ? `thing${total === 1 ? "" : "s"} to fix${own ? "" : " in this sample"}`
                : text.trim()
                  ? "Nothing left to fix."
                  : "Waiting for your text."}
            </span>
          </p>
          <ul>
            {problems.map(({ id, one, many, ranges, ask, fix }) => (
              <li key={id}>
                <i className={`is-${id}`} aria-hidden="true" />
                <span>
                  <b>{count.format(ranges.length)}</b>{" "}
                  {ranges.length === 1 ? one : many}
                  {ask && <small>Your call</small>}
                </span>
                <button
                  type="button"
                  aria-label={`Fix ${many}`}
                  onClick={() => put(fix(text), `Fix ${many}`)}
                >
                  Fix
                </button>
              </li>
            ))}
            {inside.map(
              ([one, many, values]) =>
                values.length > 0 && (
                  <li key={one} className="is-inside">
                    <i aria-hidden="true" />
                    <span>
                      <b>{values.length}</b> {values.length === 1 ? one : many}{" "}
                      inside
                    </span>
                    <button
                      type="button"
                      aria-label={`Copy ${many}`}
                      onClick={() =>
                        void copy(
                          values.join("\n"),
                          values.length === 1
                            ? one[0]!.toUpperCase() + one.slice(1)
                            : many[0]!.toUpperCase() + many.slice(1),
                        )
                      }
                    >
                      Copy
                    </button>
                  </li>
                ),
            )}
          </ul>
          {problem && (
            <p className="im-problem" role="alert">
              {problem}
            </p>
          )}
          {total > 0 && (
            <button
              type="button"
              className="tx-go"
              onClick={() => put(fixAll(text), "Fix everything")}
            >
              Fix {total === 1 ? "it" : `all ${count.format(total)}`}
            </button>
          )}
          <button
            type="button"
            className={total ? "tx-copy" : "tx-go"}
            disabled={!text}
            onClick={() => void copy(text, "Text")}
          >
            {copied ? <Tick aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? "Copied" : "Copy text"}
          </button>
        </div>
      </div>

      <div className="tx-moves" role="group" aria-label="Change the whole text">
        {MOVES.map(({ title, moves }) => (
          <div key={title} role="group" aria-label={title}>
            <h2>{title}</h2>
            <p>
              {moves.map(({ label, run }) => (
                <button
                  key={label}
                  type="button"
                  disabled={!text}
                  onClick={() => {
                    try {
                      put(
                        run(text),
                        title === "Case" ? label : `${title}: ${label}`,
                      );
                    } catch (cause) {
                      setProblem(
                        cause instanceof Error
                          ? cause.message
                          : "That did not work on this text.",
                      );
                    }
                  }}
                >
                  {label}
                </button>
              ))}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The same text again, under the real one, with marker behind the finds. */
function Painted({ text, marks }: { text: string; marks: Mark[] }) {
  const parts = [];
  let at = 0;
  for (const { from, to, id } of marks) {
    if (from > at) parts.push(text.slice(at, from));
    parts.push(
      <mark key={from} className={`is-${id}`}>
        {text.slice(from, to)}
      </mark>,
    );
    at = to;
  }
  // A last line break needs something after it to take up space.
  parts.push(text.slice(at), "\n");
  return <>{parts}</>;
}
