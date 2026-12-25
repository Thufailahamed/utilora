"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Download, Heart, Scale, FolderPlus } from "lucide-react";
import { useEffect, useState } from "react";
import {
  homeCredit,
  homePreview,
  type HomeResource,
} from "@utilora/tool-registry/home";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  homeKey,
  readCompare,
  readSaved,
  rememberViewed,
  toggleCompare,
  toggleSaved,
} from "@/lib/home-browser";
import {
  addToBoard,
  createHomeProject,
  readHomeProjects,
  type HomeProject,
} from "@/lib/home-projects";
import { HomeArt } from "./art";

const ModelViewer = dynamic(
  () => import("./model-viewer").then((m) => m.ModelViewer),
  { ssr: false, loading: () => <p role="status">Loading 3D view…</p> },
);

export function HomeStage({ item }: { item: HomeResource }) {
  const key = homeKey(item);
  const { notify } = useToast();
  const [saved, setSaved] = useState(false);
  const [compared, setCompared] = useState(false);
  const [solid, setSolid] = useState(false);
  const [adding, setAdding] = useState(false);
  const [projects, setProjects] = useState<HomeProject[]>([]);
  const [name, setName] = useState("");
  useEffect(() => {
    rememberViewed(key);
    setSaved(readSaved().includes(key));
    setCompared(readCompare().includes(key));
  }, [key]);
  const add = (id: string, title: string) => {
    if (addToBoard(id, key)) {
      setAdding(false);
      notify(`Added to ${title}.`);
    } else notify("Your browser could not save this. Free some space first.");
  };
  return (
    <>
      <div
        className={`hom-stage is-${item.category}${item.model ? " is-object" : ""}`}
      >
        {solid && item.model ? (
          <ModelViewer path={item.model.path} label={item.name} />
        ) : (
          <HomeArt item={item} eager />
        )}
      </div>
      <div className="grad-bar hom-actions">
        {item.type === "external" && (
          <a
            className="grad-cta"
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Read it at {item.author}
          </a>
        )}
        {item.model && (
          <>
            <Link
              className="grad-cta"
              href={`/home/planner?add=${encodeURIComponent(item.id)}`}
            >
              Place in planner
            </Link>
            <button aria-pressed={solid} onClick={() => setSolid(!solid)}>
              {solid ? "Show picture" : "View in 3D"}
            </button>
          </>
        )}
        <button
          aria-pressed={saved}
          onClick={() => setSaved(toggleSaved(key).includes(key))}
        >
          <Heart size={18} aria-hidden /> {saved ? "Saved" : "Save"}
        </button>
        <button
          onClick={() => {
            setProjects(readHomeProjects());
            setAdding(true);
          }}
        >
          <FolderPlus size={18} aria-hidden /> Add to project
        </button>
        {item.type === "hosted" && (
          <>
            <button
              aria-pressed={compared}
              onClick={() => {
                const next = toggleCompare(key);
                setCompared(next.includes(key));
                if (!compared && !next.includes(key))
                  notify("Compare holds four entries. Remove one first.");
              }}
            >
              <Scale size={18} aria-hidden /> Compare
            </button>
            <a href={homePreview(item)} download={`${item.id}.webp`}>
              <Download size={18} aria-hidden /> Preview
            </a>
            <CopyButton text={homeCredit(item)} label="Copy credit" />
          </>
        )}
        {compared && <Link href="/home/compare">Open comparison</Link>}
      </div>
      <Dialog
        open={adding}
        onClose={() => setAdding(false)}
        title="Add to a project"
        description="Projects stay in this browser."
      >
        <ul className="hom-pick-project">
          {projects.map((p) => (
            <li key={p.id}>
              <button
                className="button button-secondary"
                onClick={() => add(p.id, p.name)}
              >
                {p.name}
                {p.board.includes(key) ? " (already added)" : ""}
              </button>
            </li>
          ))}
        </ul>
        <form
          className="hom-inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            const p = createHomeProject(name.trim().slice(0, 80));
            add(p.id, p.name);
            setName("");
          }}
        >
          <label>
            New project
            <input
              value={name}
              maxLength={80}
              placeholder="Kitchen refresh"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button className="button button-primary" disabled={!name.trim()}>
            Create and add
          </button>
        </form>
      </Dialog>
    </>
  );
}
