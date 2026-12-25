"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { readFavorites, readRecents } from "@/lib/local-store";
import {
  filterPdfGroups,
  type PdfToolGroup,
  type PdfToolSummary,
} from "@/lib/pdf-groups";
import { handOff, pdfToolsFor, pdfTray } from "@/lib/pdf-tray";
import { PdfIcon } from "./pdf-icon";

/** A plain link that also carries the files waiting in the studio. */
function PdfToolLink({
  tool,
  className,
  children,
}: {
  tool: PdfToolSummary;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Link
      href={`/pdf/${tool.slug}`}
      className={className}
      prefetch={false}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        if (!pdfToolsFor(pdfTray.get()).has(tool.id)) return;
        try {
          const href = handOff(tool.id, tool.slug);
          event.preventDefault();
          router.push(href);
        } catch {
          // No room for another transfer: open the tool without the file.
        }
      }}
    >
      {children}
    </Link>
  );
}

export function PdfCatalog({ groups }: { groups: PdfToolGroup[] }) {
  const [query, setQuery] = useState("");
  const total = groups.reduce((sum, group) => sum + group.tools.length, 0);
  const shown = filterPdfGroups(groups, query);
  const hits = shown.reduce((sum, group) => sum + group.tools.length, 0);
  return (
    <div className="pd-catalog">
      <label className="pd-search">
        <Search aria-hidden="true" />
        <span className="sr-only">Search PDF tools</span>
        <input
          type="search"
          value={query}
          placeholder="Try merge, sign, JPG or 200 KB"
          autoComplete="off"
          aria-describedby="pdf-search-status"
          onChange={(event) => setQuery(event.target.value)}
        />
        <small id="pdf-search-status" role="status">
          {query ? `${hits} of ${total}` : `${total} tools`}
        </small>
      </label>
      {shown.map((group) => (
        <section
          key={group.id}
          id={`pdf-group-${group.id}`}
          className="pd-group"
          aria-labelledby={`pdf-group-${group.id}-title`}
        >
          <header>
            <h3 id={`pdf-group-${group.id}-title`}>{group.title}</h3>
            <p>{group.description}</p>
          </header>
          <ul>
            {group.tools.map((tool) => {
              return (
                <li key={tool.id}>
                  <PdfToolLink tool={tool} className="pd-tool">
                    <PdfIcon id={tool.id} />
                    <strong>{tool.name}</strong>
                    <span>{tool.description}</span>
                  </PdfToolLink>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {hits === 0 && (
        <p className="pd-none">
          No published PDF tool matches “{query}”. Try a task such as merge,
          split, compress, sign, OCR or compare.
        </p>
      )}
    </div>
  );
}

/** Tools this browser remembers. Shows nothing until there is something. */
export function PdfPersonalTools({ groups }: { groups: PdfToolGroup[] }) {
  const [saved, setSaved] = useState<PdfToolSummary[]>([]);
  useEffect(() => {
    const all = groups.flatMap((group) => group.tools);
    const ids = [...new Set([...readFavorites(), ...readRecents()])];
    setSaved(
      ids.flatMap((id) => all.find((tool) => tool.id === id) ?? []).slice(0, 6),
    );
  }, [groups]);
  if (!saved.length) return null;
  return (
    <nav className="pd-saved" aria-label="Your PDF tools">
      <span>Pick up again</span>
      {saved.map((tool) => (
        <PdfToolLink key={tool.id} tool={tool}>
          {tool.name}
        </PdfToolLink>
      ))}
    </nav>
  );
}
