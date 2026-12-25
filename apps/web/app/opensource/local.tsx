"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Columns2, GitFork, Star } from "lucide-react";
import type { Repo } from "@utilora/tool-registry/opensource";
import type { RepoImages } from "@utilora/tool-registry/opensource/images";
import {
  readJSON,
  readSettings,
  useLocalValue,
  writeJSON,
} from "@/lib/local-store";
import { RepoCover, RepoLogo } from "./art";
import { compact, full } from "./facts";

const none: number[] = [];
const noLists: string[] = [];
export function readIds(key: string) {
  const data = readJSON<unknown>("opensource." + key, []);
  return Array.isArray(data)
    ? (data.filter((x) => Number.isSafeInteger(x)) as number[])
    : none;
}
function save(key: string, data: number[]) {
  if (!writeJSON("opensource." + key, data))
    window.alert("Browser storage is unavailable. Changes were not saved.");
}
export function useIds(key: string) {
  return useLocalValue(() => readIds(key), none);
}
const getLists = () => {
  const v = readJSON<unknown>("opensource.lists", []);
  return Array.isArray(v)
    ? (v.filter((x) => typeof x === "string" && x.length <= 40) as string[])
    : [];
};
export const useLists = () => useLocalValue(getLists, noLists);
export function toggle(key: string, id: number) {
  const a = readIds(key);
  if (
    a.includes(id) &&
    key.startsWith("list.") &&
    !confirm("Remove from this collection?")
  )
    return;
  save(key, a.includes(id) ? a.filter((x) => x !== id) : [id, ...a]);
}

export function Actions({ id, name }: { id: number; name: string }) {
  const saved = useIds("favorites").includes(id),
    compare = useIds("compare"),
    selected = compare.includes(id);
  return (
    <div className="os-actions">
      <button
        className="os-chip"
        aria-label={(saved ? "Saved " : "Save ") + name}
        aria-pressed={saved}
        onClick={() => toggle("favorites", id)}
      >
        <Bookmark size={16} aria-hidden="true" />
        {saved ? "Saved" : "Save"}
      </button>
      <button
        className="os-chip"
        aria-pressed={selected}
        disabled={!selected && compare.length >= 4}
        title={
          !selected && compare.length >= 4
            ? "Remove a project from the comparison first"
            : undefined
        }
        onClick={() => toggle("compare", id)}
      >
        <Columns2 size={16} aria-hidden="true" />
        {selected ? "Selected" : "Compare"}
      </button>
    </div>
  );
}

export function Card({
  r,
  art,
  guided,
  delta,
}: {
  art: RepoImages;
  r: Pick<
    Repo,
    "id" | "name" | "description" | "language" | "license" | "stars" | "forks"
  >;
  guided?: boolean;
  delta?: { stars: number };
}) {
  const [owner, repo] = r.name.split("/");
  return (
    <article className="os-card">
      <div className="os-card-art">
        <RepoCover id={r.id} name={r.name} art={art} />
        {guided && <span className="os-card-flag">Setup guide</span>}
      </div>
      <div className="os-card-body">
        <div className="os-card-name">
          <RepoLogo id={r.id} name={r.name} art={art} size={52} />
          <h3>
            <Link href={"/opensource/repo/" + r.name} prefetch={false}>
              <span>{owner} / </span>
              {repo}
            </Link>
          </h3>
        </div>
        <p>{r.description || "No description supplied."}</p>
        <ul className="os-meta">
          <li>
            <Star size={15} aria-hidden="true" />
            <span className="sr-only">Stars </span>
            <span title={full(r.stars)}>{compact(r.stars)}</span>
          </li>
          <li>
            <GitFork size={15} aria-hidden="true" />
            <span className="sr-only">Forks </span>
            <span title={full(r.forks)}>{compact(r.forks)}</span>
          </li>
          <li>{r.language}</li>
          <li>{r.license}</li>
          {delta && (
            <li>
              <strong>
                {delta.stars > 0 ? "+" : ""}
                {full(delta.stars)} stars
              </strong>
            </li>
          )}
        </ul>
        <Actions id={r.id} name={r.name} />
      </div>
    </article>
  );
}

/** Follow, collections and recents for one project. */
export function Library({ id }: { id: number }) {
  const following = useIds("follow").includes(id),
    lists = useLists();
  const [list, setList] = useState("");
  const selected = useIds("list." + list);
  useEffect(() => {
    if (readSettings().saveRecentTools)
      save(
        "recent",
        [id, ...readIds("recent").filter((x) => x !== id)].slice(0, 50),
      );
  }, [id]);
  return (
    <div className="os-library">
      <button
        className="os-chip"
        aria-pressed={following}
        onClick={() => toggle("follow", id)}
      >
        {following ? "Following" : "Follow"}
      </button>
      <input
        className="os-input"
        aria-label="Collection name"
        list="os-lists"
        placeholder="Collection name"
        maxLength={40}
        value={list}
        onChange={(e) => setList(e.target.value)}
      />
      <datalist id="os-lists">
        {lists.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </datalist>
      <button
        className="os-chip"
        disabled={!list.trim() || list.trim() !== list}
        onClick={() => {
          if (!lists.includes(list))
            writeJSON("opensource.lists", [...lists, list]);
          toggle("list." + list, id);
        }}
      >
        {selected.includes(id) ? "Remove from list" : "Add to list"}
      </button>
      <Link className="os-link" href="/opensource/favorites">
        My library
      </Link>
      <Link className="os-link" href="/opensource/compare">
        View comparison
      </Link>
    </div>
  );
}

export function PythonCheck({ minimum }: { minimum: number }) {
  const [runtime, check] = useState("");
  return (
    <div className="os-check">
      <label htmlFor="os-python">Installed Python version</label>
      <input
        id="os-python"
        className="os-input"
        placeholder="3.11"
        value={runtime}
        onChange={(e) => check(e.target.value)}
      />
      <p role="status">
        {!/^3\.\d{1,2}(?:\.\d+)?$/.test(runtime)
          ? "Enter a Python 3 version."
          : Number(runtime.split(".")[1]) >= minimum
            ? "Meets the stated Python minimum only."
            : "Below the required Python minimum."}
      </p>
    </div>
  );
}
