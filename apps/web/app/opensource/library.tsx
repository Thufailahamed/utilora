"use client";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  repos,
  guide,
  growth,
  search,
  pathFor,
  pages,
  modes,
  collections,
  type Repo,
  type Filters,
} from "@utilora/tool-registry/opensource";
import { WeightText } from "@/components/home/weight-text";
import { images } from "@utilora/tool-registry/opensource/images";
import { RepoLogo } from "./art";
import { day as date, full as num, topicName } from "./facts";
import { Card, toggle, useIds, useLists } from "./local";
const root = "/opensource";
const unique = (a: string[]) => [...new Set(a)].sort();
function Comparison({ items }: { items: Repo[] }) {
  const fields: Record<string, (r: Repo) => string | number | undefined> = {
    Purpose: (r) => guide(r)?.summary ?? r.description,
    Stars: (r) => num(r.stars),
    "7-day change": (r) => growth(r, 7)?.stars,
    License: (r) => r.license,
    Language: (r) => r.language,
    "Last push": (r) => date(r.pushed),
    Archived: (r) => (r.archived ? "Yes" : "No"),
    Setup: (r) => guide(r)?.method,
    Difficulty: (r) => guide(r)?.difficulty,
    Runtime: (r) =>
      guide(r)?.release?.runtime
        ? "Python " + guide(r)?.release?.runtime
        : guide(r)?.python
          ? "Python 3." + guide(r)?.python + "+"
          : undefined,
    Hardware: () => undefined,
    "Self-hosted topic": (r) =>
      r.categories.includes("self-hosted") ? "Listed" : undefined,
    "Deployment references": (r) =>
      r.details?.files
        .filter((f) => /docker|compose|vercel/i.test(f))
        .join(", "),
    "Editorial notes": (r) => guide(r)?.assessment,
  };
  return (
    <section className="os-block">
      <p className="os-lead">
        Select two to four projects. Unknown means the index lacks evidence.
        Check each license and dependency before commercial use.
      </p>
      {items.length > 0 && (
        <div
          className="os-scroll"
          role="region"
          aria-label="Project comparison"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th>Repository</th>
                {items.map((r) => (
                  <th key={r.id}>
                    <Link href={pathFor(r)}>{r.name}</Link>
                    <button
                      className="os-chip"
                      onClick={() => toggle("compare", r.id)}
                    >
                      Remove
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(fields).map(([label, fn]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {items.map((r) => (
                    <td key={r.id}>{fn(r) ?? "Unknown"}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th>Documentation</th>
                {items.map((r) => (
                  <td key={r.id}>
                    <a href={"https://github.com/" + r.name + "#readme"}>
                      GitHub
                    </a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
const labels = {
  popular: "Most stars",
  active: "Last push",
  new: "Newest",
  trending: "ZappyKit Trending",
  fastest: "Fastest growing",
  emerging: "Emerging",
  guides: "Setup guides",
  releases: "Latest releases",
};
const heroes: Record<string, [title: string, text: string]> = {
  explore: [
    "Explore everything.",
    "Every project in the catalog, in one list.",
  ],
  trending: [
    "What is moving now.",
    "Projects gaining stars, measured between ZappyKit snapshots.",
  ],
  new: ["Fresh off the first commit.", "The newest repositories come first."],
  categories: ["Pick a topic.", "Thirty topics, from databases to robotics."],
  languages: ["Pick a language.", "Find projects written in what you know."],
  ai: ["Build with AI.", "Agents, model runners and machine learning."],
  "self-hosted": [
    "Run it yourself.",
    "Software for your own server or home lab.",
  ],
  alternatives: [
    "Swap the subscription.",
    "Open projects that cover similar ground to paid apps.",
  ],
  releases: [
    "Just shipped.",
    "Latest captured releases from tracked projects.",
  ],
  compare: ["Side by side.", "Put up to four projects in one table."],
  collections: ["Good places to start.", "Short lists for common jobs."],
  favorites: [
    "Your shelf.",
    "Saved, followed and recent projects on this device.",
  ],
};
/** Applies ?q=, ?language= and ?category= from links elsewhere on the site. */
function QuerySync({ apply }: { apply: (f: Filters) => void }) {
  const params = useSearchParams();
  const q = params.get("q")?.slice(0, 200) ?? "",
    language = params.get("language")?.slice(0, 50) ?? "",
    category = params.get("category")?.slice(0, 80) ?? "";
  useEffect(() => {
    if (!q && !language && !category) return;
    apply({
      ...(q && { query: q }),
      ...(language && { language }),
      ...(category && { category }),
    });
  }, [q, language, category]);
  return null;
}
export function Directory({
  page,
  crumbs,
  board,
  children,
}: {
  page: string;
  crumbs?: ReactNode;
  board?: ReactNode;
  /** Editorial sections, shown until a search starts. */
  children?: ReactNode;
}) {
  const home = page === "home";
  const [f, set] = useState<Filters>({
    query: "",
    sort: home
      ? "guides"
      : page === "new"
        ? "new"
        : page === "trending"
          ? "trending"
          : page === "releases"
            ? "releases"
            : "popular",
  });
  const [compact, view] = useState(false),
    [count, more] = useState(18),
    [tab, select] = useState("favorites");
  const change = (patch: Filters) => {
    set((old) => ({ ...old, ...patch }));
    more(18);
  };
  const saved = useIds(tab),
    compared = useIds("compare"),
    followed = useIds("follow"),
    lists = useLists();
  const domain = repos.filter((r) =>
    page === "favorites"
      ? saved.includes(r.id)
      : page === "ai"
        ? r.categories.some((c) =>
            [
              "ai-agent",
              "llm",
              "machine-learning",
              "artificial-intelligence",
            ].includes(c),
          )
        : page === "self-hosted"
          ? r.categories.includes(page)
          : page === "releases" && tab === "follow"
            ? followed.includes(r.id)
            : true,
  );
  const results = search(f, domain);
  if (page === "favorites" && tab === "recent" && f.sort === "popular")
    results.sort((a, b) => saved.indexOf(a.r.id) - saved.indexOf(b.r.id));
  const ranked = ["trending", "emerging", "fastest"].includes(f.sort ?? "");
  const facets = {
    language: unique(domain.map((r) => r.language)),
    category: unique(domain.flatMap((r) => r.categories)),
    license: unique(domain.map((r) => r.license)),
    method: unique(domain.flatMap((r) => guide(r)?.method ?? [])),
    os: unique(domain.flatMap((r) => guide(r)?.os ?? [])),
    difficulty: unique(domain.flatMap((r) => guide(r)?.difficulty ?? [])),
  };
  const active = (
    [
      "language",
      "category",
      "license",
      "method",
      "os",
      "difficulty",
      "stars",
      "gain",
      "active",
    ] as const
  ).filter((k) => f[k]);
  const searching = !!f.query?.trim();
  const covers = results.length ? results : search({ sort: "popular" });
  const field = (
    <label className="os-search">
      <Search size={21} aria-hidden="true" />
      <input
        type="search"
        aria-label="Search repositories"
        maxLength={200}
        placeholder="Search projects, topics or languages"
        value={f.query}
        onChange={(e) =>
          change({
            query: e.target.value,
            sort: home ? (e.target.value ? "popular" : "guides") : f.sort,
          })
        }
      />
    </label>
  );
  const picker =
    page === "languages"
      ? "language"
      : page === "categories"
        ? "category"
        : null;
  return (
    <>
      <Suspense fallback={null}>
        <QuerySync
          apply={(patch) =>
            change({ ...patch, ...(patch.query && { sort: "popular" }) })
          }
        />
      </Suspense>
      <header className={home ? "os-hero is-home" : "os-hero"}>
        {crumbs}
        <h1>
          {home ? (
            <>
              <WeightText rest={540}>Find the repo.</WeightText>
              <br />
              <WeightText rest={540}>Get it running.</WeightText>
            </>
          ) : (
            <WeightText rest={540}>{heroes[page]![0]}</WeightText>
          )}
        </h1>
        <p>
          {home
            ? num(repos.length) +
              " open source projects, with setup steps taken from each project’s own docs."
            : heroes[page]![1]}
        </p>
        {field}
        {!home && (
          <div className="os-hero-covers" aria-hidden="true">
            {covers.slice(0, 6).map(({ r }) => (
              <RepoLogo
                key={r.id}
                id={r.id}
                name={r.name}
                art={images(r.id)}
                size={118}
                eager
              />
            ))}
          </div>
        )}
      </header>
      {home && !searching && board}
      <nav className="os-nav os-sections" aria-label="Open source">
        {Object.entries(pages).map(([key, label]) => (
          <Link
            aria-current={key === page ? "page" : undefined}
            key={key}
            href={key === "home" ? root : root + "/" + key}
          >
            {label}
            {key === "compare" && compared.length > 0 && (
              <b>{compared.length}/4</b>
            )}
          </Link>
        ))}
      </nav>
      {page === "compare" && (
        <Comparison items={repos.filter((r) => compared.includes(r.id))} />
      )}
      {!searching && children}
      <section className="os-block" aria-labelledby="os-list-title">
        {page === "favorites" && (
          <div className="os-row">
            {[
              "favorites",
              "follow",
              "recent",
              ...lists.map((x) => "list." + x),
            ].map((t) => (
              <button
                className="os-chip"
                key={t}
                aria-pressed={t === tab}
                onClick={() => select(t)}
              >
                {t.replace(/^list\./, "")}
              </button>
            ))}
            <Link className="os-link" href={root + "/releases"}>
              Release feed
            </Link>
          </div>
        )}
        {page === "releases" && (
          <div className="os-row">
            <button
              className="os-chip"
              aria-pressed={tab === "follow"}
              onClick={() => select(tab === "follow" ? "favorites" : "follow")}
            >
              Followed only
            </button>
            <p>This feed updates with catalog imports.</p>
          </div>
        )}
        {picker && (
          <div className="os-row os-picks">
            {facets[picker].map((v) => (
              <button
                className="os-chip"
                key={v}
                aria-pressed={f[picker] === v}
                onClick={() => change({ [picker]: f[picker] === v ? "" : v })}
              >
                {picker === "category" ? topicName(v) : v}
              </button>
            ))}
          </div>
        )}
        {["alternatives", "collections"].includes(page) && (
          <>
            <div className="os-row os-picks">
              {Object.entries(collections).map(([name, q]) => (
                <button
                  className="os-chip"
                  key={name}
                  aria-pressed={f.query === q}
                  onClick={() => change({ query: f.query === q ? "" : q })}
                >
                  {name}
                </button>
              ))}
            </div>
            <p>Check the features you need before switching.</p>
          </>
        )}
        <div className="os-list-head">
          <div>
            <h2 id="os-list-title">
              {searching
                ? "Results"
                : home && f.sort === "guides"
                  ? "Setup guides"
                  : "Repositories"}
            </h2>
            <p role="status">
              {results.length
                ? num(results.length) +
                  (results.length === 1 ? " project" : " projects")
                : ranked && !repos.some((r) => growth(r, f.days ?? 7))
                  ? "Insufficient snapshot history for this period. Browse most stars or last push instead."
                  : page === "favorites" && !searching
                    ? "Nothing here yet. Save a project and it appears on this device."
                    : "No matching projects in this catalog."}
            </p>
          </div>
          <div className="os-row">
            <select
              className="os-input"
              aria-label="Sort repositories"
              value={f.sort}
              onChange={(e) =>
                change({ sort: e.target.value as Filters["sort"] })
              }
            >
              {modes.map((m) => (
                <option value={m} key={m}>
                  {labels[m]}
                </option>
              ))}
            </select>
            {ranked && (
              <select
                className="os-input"
                aria-label="Growth period"
                value={f.days ?? 7}
                onChange={(e) =>
                  change({ days: Number(e.target.value) as Filters["days"] })
                }
              >
                {[1, 7, 30].map((d) => (
                  <option key={d} value={d}>
                    {d} day{d === 1 ? "" : "s"}
                  </option>
                ))}
              </select>
            )}
            <button
              className="os-chip is-icon"
              aria-label="Compact list"
              aria-pressed={compact}
              onClick={() => view(!compact)}
            >
              {compact ? <LayoutGrid size={18} /> : <List size={18} />}
            </button>
          </div>
        </div>
        <details className="os-filters">
          <summary>
            <SlidersHorizontal size={17} aria-hidden="true" /> Filters
            {active.length > 0 && <b>{active.length}</b>}
          </summary>
          <div>
            {(Object.keys(facets) as (keyof typeof facets)[]).map((k) => (
              <label key={k}>
                {k === "os" ? "System" : k}
                <select
                  className="os-input"
                  value={f[k] ?? ""}
                  onChange={(e) => change({ [k]: e.target.value })}
                >
                  <option value="">All</option>
                  {facets[k].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
            {(["stars", "gain", "active"] as const).map((k, i) => (
              <label key={k}>
                {
                  ["Minimum stars", "Minimum star gain", "Pushed within days"][
                    i
                  ]
                }
                <input
                  className="os-input"
                  type="number"
                  min={0}
                  value={f[k] ?? ""}
                  onChange={(e) =>
                    change({ [k]: Number(e.target.value) || undefined })
                  }
                />
              </label>
            ))}
          </div>
        </details>
        {active.length > 0 && (
          <div className="os-row os-active">
            {active.map((k) => (
              <button
                className="os-chip"
                key={k}
                aria-label={"Clear " + k + " filter"}
                onClick={() => change({ [k]: undefined })}
              >
                {k === "category" ? topicName(f[k]!) : k + ": " + f[k]}
                <X size={15} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        {ranked && (
          <p className="os-note">
            ZappyKit Trending uses observed star and fork changes, relative
            growth, age and push activity. Projects need 25 baseline stars, five
            new stars and a push within 90 days. Forks and archived projects are
            excluded. Emerging projects have fewer than 1,000 stars.
          </p>
        )}
        {f.query?.match(/rtx|gpu|vram/i) && (
          <p>Text matches do not establish hardware compatibility.</p>
        )}
        <div className={"os-grid" + (compact ? " compact" : "")}>
          {results.slice(0, count).map(({ r, delta }) => (
            <div key={r.id}>
              <Card
                r={r}
                art={images(r.id)}
                guided={!!guide(r)}
                delta={delta}
              />
              {page === "releases" &&
                r.details?.releases.slice(0, 1).map((x) => (
                  <a className="os-link" key={x.url} href={x.url}>
                    {x.tag} · {date(x.date)}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                ))}
            </div>
          ))}
        </div>
        {results.length > count && (
          <button className="os-btn os-more" onClick={() => more(count + 18)}>
            Show more
          </button>
        )}
      </section>
    </>
  );
}
