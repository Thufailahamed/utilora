/** Page lists as people type them: "1-3, 5", "last" or "all". */
export function parsePages(spec: string, count: number): number[] | null {
  const raw = spec.trim().toLowerCase();
  if (raw === "all") return range(1, count);
  const pages = new Set<number>();
  for (const part of raw.split(",")) {
    const token = part.trim();
    if (!token) continue;
    const match = /^(\d+|last)(?:\s*-\s*(\d+|last))?$/.exec(token);
    if (!match) return null;
    const read = (value: string) => (value === "last" ? count : Number(value));
    const start = read(match[1]!);
    const end = match[2] ? read(match[2]) : start;
    if (start < 1 || end > count || start > end) return null;
    for (const page of range(start, end)) pages.add(page);
  }
  return [...pages].sort((a, b) => a - b);
}

export function range(start: number, end: number) {
  return Array.from(
    { length: Math.max(0, end - start + 1) },
    (_, index) => start + index,
  );
}

/** Shortest way to write a set of pages, for example "1-3, 5". */
export function formatPages(pages: Iterable<number>): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i]!;
    while (sorted[i + 1] === sorted[i]! + 1) i++;
    const end = sorted[i]!;
    parts.push(start === end ? `${start}` : `${start}-${end}`);
  }
  return parts.join(", ");
}

export type SplitChoice = {
  mode: string;
  ranges: string;
  interval: number;
  selectedPages: string;
};

/** Output files a split makes, as lists of pages. Null while input is bad. */
export function splitGroups(
  choice: SplitChoice,
  count: number,
): number[][] | null {
  const all = range(1, count);
  switch (choice.mode) {
    case "individual":
      return all.map((page) => [page]);
    case "fixed": {
      const size = choice.interval;
      if (!Number.isInteger(size) || size < 1 || size > count) return null;
      return all
        .filter((page) => (page - 1) % size === 0)
        .map((page) => range(page, Math.min(count, page + size - 1)));
    }
    case "odd-even":
      return [
        all.filter((page) => page % 2 === 1),
        all.filter((page) => page % 2 === 0),
      ].filter((group) => group.length > 0);
    case "selected": {
      const picked = parsePages(choice.selectedPages, count);
      if (!picked?.length) return null;
      const rest = all.filter((page) => !picked.includes(page));
      return rest.length ? [picked, rest] : [picked];
    }
    default: {
      const groups = choice.ranges
        .split(/[;\n]+/)
        .filter((part) => part.trim())
        .map((part) => parsePages(part, count));
      if (!groups.length || groups.some((group) => !group?.length)) return null;
      return groups as number[][];
    }
  }
}

/** Add or remove a cut after a page, keeping every page in some file. */
export function toggleCut(ranges: string, after: number, count: number) {
  const groups = splitGroups(
    { mode: "ranges", ranges, interval: 0, selectedPages: "" },
    count,
  );
  const cuts = new Set(
    (groups ?? []).map((group) => group.at(-1)!).filter((page) => page < count),
  );
  if (!cuts.delete(after)) cuts.add(after);
  const ends = [...cuts, count].sort((a, b) => a - b);
  return ends
    .map((end, index) =>
      formatPages(range(index ? ends[index - 1]! + 1 : 1, end)),
    )
    .join("; ");
}
