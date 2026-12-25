"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCatalogTool as getTool } from "@utilora/tool-registry/catalog";
import { toolHref } from "@/lib/format";
import {
  readCollections,
  readDownloads,
  readFavorites,
  readProjects,
  readRecents,
  readWorkflowRuns,
  readWorkflows,
  useLocalValue,
} from "@/lib/local-store";
import { listLocalFiles, listSavedItems } from "@/lib/workspace-db";
import {
  getWorkspaceSection,
  type WorkspaceSectionKey,
} from "@/lib/workspace-meta";
import { SectionArt } from "./workspace-frame";

type Item = { key: string; label: string; href?: string };

function toolItems(ids: string[]): Item[] {
  return ids.flatMap((id) => {
    const tool = getTool(id);
    return tool ? [{ key: id, label: tool.name, href: toolHref(tool) }] : [];
  });
}

const named = (list: { id: string; name: string }[]): Item[] =>
  list.map(({ id, name }) => ({ key: id, label: name }));

/** One section: its count, its newest entries and its render. */
function Tile({
  section,
  count,
  items,
  hint,
  show = 2,
}: {
  section: WorkspaceSectionKey;
  /** Null when this browser's storage cannot be read. */
  count: number | null;
  items: Item[];
  hint: string;
  show?: number;
}) {
  const { href, label } = getWorkspaceSection(section)!;
  return (
    <article className="wk-tile" data-section={section}>
      <SectionArt section={section} />
      <h2>
        <Link href={href}>
          {label} <sup>{count ?? "—"}</sup>
        </Link>
      </h2>
      {items.length > 0 ? (
        <ul>
          {items.slice(0, show).map((item) => (
            <li key={item.key}>
              {item.href ? (
                <Link href={item.href}>
                  <span>{item.label}</span>
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              ) : (
                <span>{item.label}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{hint}</p>
      )}
    </article>
  );
}

export function WorkspaceOverview() {
  const favorites = useLocalValue(readFavorites, []);
  const recents = useLocalValue(readRecents, []);
  const collections = useLocalValue(readCollections, []);
  const projects = useLocalValue(readProjects, []);
  const downloads = useLocalValue(readDownloads, []);
  const workflows = useLocalValue(readWorkflows, []);
  const workflowRuns = useLocalValue(readWorkflowRuns, []);
  const [saved, setSaved] = useState<Item[] | null>(null);
  const [files, setFiles] = useState<Item[] | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [items, localFiles] = await Promise.all([
          listSavedItems(),
          listLocalFiles(),
        ]);
        if (!active) return;
        setSaved(named(items));
        setFiles(named(localFiles));
      } catch {
        if (!active) return;
        setSaved(null);
        setFiles(null);
      }
    }
    void load();
    const onChange = () => void load();
    window.addEventListener("utilora:store", onChange);
    window.addEventListener("focus", onChange);
    return () => {
      active = false;
      window.removeEventListener("utilora:store", onChange);
      window.removeEventListener("focus", onChange);
    };
  }, []);

  return (
    <section className="wk-board" aria-label="Workspace summary">
      <Tile
        section="recent"
        count={recents.length}
        items={toolItems(recents)}
        show={4}
        hint="Open any tool and it shows up here."
      />
      <Tile
        section="favorites"
        count={favorites.length}
        items={toolItems(favorites)}
        show={3}
        hint="Star a tool to keep it here."
      />
      <Tile
        section="files"
        count={files?.length ?? null}
        items={files ?? []}
        hint="Keep a small file here for later."
      />
      <Tile
        section="saved"
        count={saved?.length ?? null}
        items={saved ?? []}
        hint="Run a tool, then choose Save result."
      />
      <Tile
        section="collections"
        count={collections.length}
        items={named(collections)}
        hint="Group the tools you use together."
      />
      <Tile
        section="projects"
        count={projects.length}
        items={named(projects)}
        hint="Pin tools to one piece of work."
      />
      <Tile
        section="workflows"
        count={workflows.length}
        items={named(workflows)}
        hint={
          workflowRuns.length
            ? `${workflowRuns.length} ${workflowRuns.length === 1 ? "run" : "runs"} so far, none saved.`
            : "Chain tools and run them in one go."
        }
      />
      <Tile
        section="downloads"
        count={downloads.length}
        items={downloads.map(({ id, filename }) => ({
          key: id,
          label: filename,
        }))}
        hint="Exports are listed here by name."
      />
    </section>
  );
}
