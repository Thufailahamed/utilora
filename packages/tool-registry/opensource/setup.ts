import data from "./setup.json" with { type: "json" };
import type { Repo } from "./model.ts";

/**
 * Setup commands captured from each project's README by
 * scripts/capture-opensource-setup.mjs. Server only: the file is large.
 */
type Entry = {
  sha: string;
  readme: string;
  sections: {
    title: string;
    steps: [command: string, line: number][];
    partial?: boolean;
  }[];
  topics: [title: string, line: number][];
  needs?: [name: string, version: string][];
  manifest?: string;
};
const entries = data.repos as unknown as Record<string, Entry>;
export const setupDate = data.at;

/** Headings that say nothing about using a project. */
const NOISE =
  /^(table of )?contents?:?$|licen[sc]e|contribut|sponsor|star history|acknowledg|donat|code of conduct|citation|follow us|目录|许可/i;

export function setup(r: Repo) {
  const entry = Object.hasOwn(entries, r.name) ? entries[r.name] : undefined;
  if (!entry) return;
  const file = (path: string) =>
    "https://github.com/" + r.name + "/blob/" + entry.sha + "/" + path;
  const readme = file(entry.readme);
  // Rendered Markdown hides line anchors unless plain view is requested.
  const at = (line: number) => readme + "?plain=1#L" + line;
  return {
    sha: entry.sha,
    readme,
    sections: entry.sections.map((section) => ({
      title: section.title,
      partial: !!section.partial,
      steps: section.steps.map(([command, line]) => ({
        command,
        href: at(line),
      })),
    })),
    topics: entry.topics
      .filter(([title]) => title.length > 2 && !NOISE.test(title))
      .slice(0, 8)
      .map(([title, line]) => ({ title, href: at(line) })),
    needs: entry.needs ?? [],
    manifest: entry.manifest && file(entry.manifest),
  };
}
