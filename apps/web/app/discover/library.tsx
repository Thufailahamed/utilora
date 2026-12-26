"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Columns2,
  Globe2,
  Grid2x2,
  Grid3x3,
  List,
  Search,
  Share2,
  Shuffle,
  SlidersHorizontal,
  Trophy,
  Plus,
  X,
} from "lucide-react";
import {
  readJSON,
  writeJSON,
  useLocalValue,
  readSettings,
} from "@/lib/local-store";
import { useMonetization } from "@/components/ads/monetization-provider";
import {
  sites,
  bySlug,
  search,
  related,
  editors,
  collections,
  categories,
  subjects,
  tags,
  previews,
  previewCredits,
  coverFor,
  viewFor,
  pages,
  pathFor,
  awards,
  guides,
  platform,
  technologies,
  styles,
  languages,
  submission,
  type Site,
  type Filters,
} from "@utilora/tool-registry/discover";
import type { Profile } from "@utilora/tool-registry/discover/design";
import { PointerLight } from "@/components/home/pointer-light";
import { DesignTheme, Views } from "./design";
import { address, Bar, Fan, Glow, HomeTitle, matFor, Panorama } from "./look";

const root = "/discover";
const api =
  (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787").replace(
    /\/$/,
    "",
  ) + "/api/v1/discover";
const empty: string[] = [];
const label = (slug: string) => bySlug.get(slug)?.name ?? slug;
const toSites = (slugs: string[]) =>
  slugs.flatMap((slug) => bySlug.get(slug) ?? []);
function read(key: string) {
  const data = readJSON<unknown>("discover." + key, []);
  return Array.isArray(data)
    ? data.filter((s): s is string => typeof s === "string" && bySlug.has(s))
    : empty;
}
function store(key: string, items: string[]) {
  if (!writeJSON("discover." + key, items))
    alert("Browser storage is unavailable. Your changes could not be saved.");
}
function toggle(key: string, slug: string) {
  const items = read(key);
  if (items.includes(slug)) {
    if (
      key.startsWith("list.") &&
      !confirm("Remove this site from the collection?")
    )
      return;
    store(
      key,
      items.filter((s) => s !== slug),
    );
  } else {
    if (key === "compare" && items.length >= 4) {
      alert("Compare up to four resources. Remove one first.");
      return;
    }
    store(key, [slug, ...items]);
  }
}
function useItems(key: string) {
  return useLocalValue(() => read(key), empty);
}
function lists() {
  const data = readJSON<unknown>("discover.lists", []);
  return Array.isArray(data)
    ? data.filter((s): s is string => typeof s === "string" && s.length <= 40)
    : empty;
}
function Actions({ site, compact = false }: { site: Site; compact?: boolean }) {
  const saved = useItems("favorites").includes(site.slug);
  const selected = useItems("compare").includes(site.slug);
  const personal = useLocalValue(lists, empty);
  const [message, setMessage] = useState("");
  const { config, effectiveConsentState } = useMonetization();
  function record(action: "visit" | "save") {
    if (!config.analytics.firstPartyEnabled || !effectiveConsentState.analytics)
      return;
    void fetch(api + "/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      keepalive: true,
      body: JSON.stringify({ slug: site.slug, action }),
    }).catch(() => undefined);
  }
  async function share() {
    const url = location.origin + pathFor(site);
    try {
      if (navigator.share) await navigator.share({ title: site.name, url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setMessage("Copy this link: " + url);
    }
  }
  return (
    <div className="dc-actions">
      <a
        className="dc-visit"
        href={site.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={(compact ? "Visit " : "Visit website: ") + site.name}
        title="Visit website"
        onClick={() => record("visit")}
      >
        {!compact && "Visit website"}
        <ArrowUpRight size={18} />
      </a>
      <button
        aria-pressed={saved}
        title={saved ? "Unsave" : "Save"}
        aria-label={(saved ? "Unsave " : "Save ") + site.name}
        onClick={() => {
          toggle("favorites", site.slug);
          if (!saved) record("save");
        }}
      >
        <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
        {!compact && (saved ? "Saved" : "Save")}
      </button>
      <button
        aria-pressed={selected}
        title="Compare"
        aria-label={"Compare " + site.name}
        onClick={() => toggle("compare", site.slug)}
      >
        <Columns2 size={17} />
        {!compact && "Compare"}
      </button>
      <button title="Share" aria-label={"Share " + site.name} onClick={share}>
        <Share2 size={17} />
        {!compact && "Share"}
      </button>
      {!compact &&
        (personal.length ? (
          <select
            aria-label="Add to personal collection"
            value=""
            onChange={(e) => {
              if (e.target.value) toggle("list." + e.target.value, site.slug);
            }}
          >
            <option value="">Add to collection</option>
            {personal.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        ) : (
          <Link href={root + "/collections"}>
            <Plus size={17} />
            New collection
          </Link>
        ))}
      <span role="status">{message}</span>
    </div>
  );
}
const longDate = (date: string) =>
  new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(date),
  );

function Cover({ site }: { site: Site }) {
  const preview = previews[site.slug];
  if (!preview)
    return (
      <div className="dc-unavailable">
        <Globe2 size={22} />
        <span>{address(site)}</span>
        <small>Preview unavailable</small>
      </div>
    );
  return (
    <div className="dc-preview">
      <Bar site={site} />
      <img
        src={coverFor(site)}
        alt={preview.label}
        width="960"
        height="720"
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}
function Card({ site }: { site: Site }) {
  const award = awards[site.slug];
  return (
    <article className="dc-card">
      <div className="dc-frame" style={matFor(site)}>
        <Link
          href={pathFor(site)}
          className="dc-cover"
          aria-label={
            "About " +
            site.name +
            (previews[site.slug]
              ? ""
              : " " + address(site) + " Preview unavailable")
          }
        >
          <Cover site={site} />
        </Link>
        <Actions site={site} compact />
      </div>
      <div className="dc-info">
        <h3>
          <Link href={pathFor(site)}>{site.name}</Link>
        </h3>
        <small>
          {award ? "Site of the Day" : site.category}
          {site.price !== "Unknown" && " · " + site.price}
        </small>
        <p>{site.description}</p>
      </div>
    </article>
  );
}
// The most recent Site of the Day in the catalog.
const spotlight = toSites(
  Object.keys(awards).sort((a, b) =>
    awards[b]!.date.localeCompare(awards[a]!.date),
  ),
)[0]!;
function Spotlight() {
  const award = awards[spotlight.slug]!;
  return (
    <section
      className="dc-spotlight"
      style={matFor(spotlight)}
      aria-labelledby="dc-spotlight-title"
    >
      <div>
        <p>
          <Trophy size={16} aria-hidden="true" />
          Awwwards Site of the Day, {longDate(award.date)}. By {award.credit}.
        </p>
        <h2 id="dc-spotlight-title">
          <Link href={pathFor(spotlight)}>{spotlight.name}</Link>
        </h2>
        <p>{spotlight.description}</p>
        <a
          className="dc-button dc-solid"
          href={spotlight.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Visit website <ArrowUpRight size={18} />
        </a>
      </div>
      <Link
        className="dc-spotlight-shot"
        href={pathFor(spotlight)}
        aria-hidden="true"
        tabIndex={-1}
      >
        <Bar site={spotlight} />
        <img src={coverFor(spotlight)} alt="" width="960" height="720" />
      </Link>
    </section>
  );
}
function Stack({ items }: { items: Site[] }) {
  return (
    <span className="dc-stack" style={matFor(items[0])}>
      {items.slice(0, 3).map((site) => (
        <span key={site.slug}>
          <Bar site={site} />
          <img
            src={coverFor(site)}
            alt=""
            width="960"
            height="720"
            loading="lazy"
            decoding="async"
          />
        </span>
      ))}
    </span>
  );
}
function Grid({ items, view = "grid" }: { items: Site[]; view?: string }) {
  return (
    <div className={"dc-grid dc-" + view}>
      {items.map((s) => (
        <Card key={s.slug} site={s} />
      ))}
    </div>
  );
}
function Detail({ site, profile }: { site: Site; profile?: Profile }) {
  const award = awards[site.slug],
    guide = guides[site.slug],
    design = profile?.design;
  const topic = related(site);
  const similar = toSites(profile?.similar ?? []);
  useEffect(() => {
    if (readSettings().saveRecentTools)
      store(
        "recent",
        [site.slug, ...read("recent").filter((s) => s !== site.slug)].slice(
          0,
          50,
        ),
      );
  }, [site.slug]);
  return (
    <>
      <article className="dc-profile">
        <Glow site={site} />
        <header>
          <div>
            <h1>{site.name}</h1>
            <p>{site.description}</p>
          </div>
          <Actions site={site} />
        </header>
        <div
          className={
            "dc-stage" +
            (design?.views.includes("phone") ? " dc-with-phone" : "")
          }
          style={matFor(site)}
        >
          <Cover site={site} />
          {design?.views.includes("phone") && (
            <img
              className="dc-phone"
              src={viewFor(site, "phone")}
              alt={site.name + " homepage on a phone"}
              width="520"
              height="1125"
            />
          )}
        </div>
        <div className="dc-meta">
          <small>
            {previews[site.slug] ? (
              <>
                Homepage captured {longDate(previews[site.slug]!.captured)}.{" "}
                {previewCredits[site.slug] ??
                  "Shown for identification; content belongs to its owner."}
              </>
            ) : (
              "No homepage preview is available for this site."
            )}
          </small>
          <div className="dc-tags">
            {site.tags.map((t) => (
              <Link key={t} href={root + "?q=" + encodeURIComponent(t)}>
                {t}
              </Link>
            ))}
          </div>
        </div>
      </article>
      <section className="dc-section" aria-labelledby="dc-details">
        <h2 id="dc-details">At a glance</h2>
        <dl className="dc-facts">
          {Object.entries({
            Category: site.category,
            Pricing: site.price,
            Registration: site.account,
            Platform: platform(site),
            "Page language": site.lang
              ? optionLabel("language", site.lang)
              : "Unknown",
            ...(award
              ? {
                  "Awwwards Site of the Day": longDate(award.date),
                  "Made by": award.credit,
                }
              : {}),
            ...(technologies(site).length
              ? { "Reported technology": technologies(site).join(", ") }
              : {}),
            "Last checked": longDate(site.verified),
          }).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      {design && <DesignTheme site={site} design={design} />}
      {design && <Views site={site} design={design} />}
      {guide && (
        <section className="dc-guide">
          <header>
            <h2>How to use {site.name}</h2>
            <p>{guide.audience}</p>
          </header>
          <div>
            <ol>
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <h3>Why it’s useful</h3>
            <p>{guide.benefit}</p>
            <h3>Keep in mind</h3>
            <p>{guide.limit}</p>
          </div>
        </section>
      )}
      {similar.length > 0 && (
        <section className="dc-section">
          <h2>Similar colors</h2>
          <Grid items={similar} view="thirds" />
        </section>
      )}
      {topic.length > 0 && (
        <section className="dc-section">
          <h2>Related websites</h2>
          <Grid items={topic} view="thirds" />
        </section>
      )}
      <section className="dc-sources">
        <div>
          <h2>Sources</h2>
          {design && (
            <p>
              Design details were measured on the homepage on{" "}
              {longDate(design.date)} in Chrome at 1440 px wide. Colors come
              from the page styles and the screenshot. Technology is detected
              from public page signals and may be incomplete.
            </p>
          )}
          <Link href={root + "/submit?url=" + encodeURIComponent(site.url)}>
            Suggest a correction or report a problem
          </Link>
        </div>
        <div>
          {[
            ...new Set([...site.sources, ...(guide ? [guide.source] : [])]),
          ].map((url) => (
            <a
              className="dc-source"
              key={url}
              href={url}
              rel="noopener noreferrer"
              target="_blank"
            >
              {url}
              <ArrowUpRight size={16} />
            </a>
          ))}
        </div>
      </section>
    </>
  );
}
// Random picks load the design data on demand. Site pages receive it.
function RandomDetail({ site }: { site: Site }) {
  const [profile, setProfile] = useState<Profile>();
  useEffect(() => {
    let current = true;
    void import("@utilora/tool-registry/discover/design")
      .then((m) => {
        if (current) setProfile(m.profileFor(site, related(site)));
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [site]);
  return <Detail site={site} profile={profile} />;
}
function Compare() {
  const selected = useItems("compare");
  const entries = toSites(selected);
  const rows: Record<string, (s: Site) => string> = {
    Purpose: (s) => s.description,
    Features: (s) => s.tags.join(", "),
    Pricing: (s) => s.price,
    Registration: (s) => s.account,
    Platform: platform,
    Limitations: (s) => guides[s.slug]?.limit ?? "Unknown",
    Checked: (s) => s.verified.slice(0, 10),
  };
  return (
    <>
      {entries.length > 0 && (
        <div
          className="dc-table"
          tabIndex={0}
          role="region"
          aria-label="Website comparison"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Website</th>
                {entries.map((s) => (
                  <th scope="col" key={s.slug}>
                    {previews[s.slug] && (
                      <img
                        src={coverFor(s)}
                        alt=""
                        width="960"
                        height="720"
                        loading="lazy"
                      />
                    )}
                    <Link href={pathFor(s)}>{s.name}</Link>
                    <button
                      aria-label={"Remove " + s.name}
                      onClick={() => toggle("compare", s.slug)}
                    >
                      <X size={16} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(rows).map(([key, value]) => (
                <tr key={key}>
                  <th scope="row">{key}</th>
                  {entries.map((s) => (
                    <td key={s.slug}>{value(s)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h2>Add a website</h2>
      <Grid
        items={sites.filter((s) => !selected.includes(s.slug)).slice(0, 6)}
      />
    </>
  );
}
function Submit() {
  const params = useSearchParams();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(form: FormData) {
    const request = submission.safeParse(Object.fromEntries(form));
    if (!request.success) {
      setStatus(
        "Enter an HTTPS website address without credentials, query parameters or fragments.",
      );
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(api + "/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        body: JSON.stringify(request.data),
        signal: AbortSignal.timeout(10000),
      });
      setStatus(
        response.status === 202
          ? "Received for editorial review."
          : response.status === 409
            ? "This request is already awaiting review."
            : response.status === 429
              ? "Too many requests. Please try later."
              : "Submissions are unavailable right now.",
      );
    } catch {
      setStatus("Submissions are unavailable right now.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="dc-box dc-submit"
      onSubmit={(e) => {
        e.preventDefault();
        void send(new FormData(e.currentTarget));
      }}
    >
      <p>
        We review requests before changing the catalog. Leave out private
        information and credentials.
      </p>
      <label>
        Official website
        <input
          required
          type="url"
          name="url"
          maxLength={512}
          defaultValue={params.get("url") ?? ""}
          placeholder="https://"
        />
      </label>
      <label>
        Request
        <select
          name="type"
          defaultValue={params.has("url") ? "correction" : "suggestion"}
        >
          <option value="suggestion">Suggest a site</option>
          <option value="correction">Correct a listing</option>
          <option value="ownership">Claim ownership</option>
          <option value="takedown">Request removal</option>
          <option value="safety">Report a safety issue</option>
        </select>
      </label>
      <label>
        Details
        <textarea name="note" rows={5} maxLength={500} />
      </label>
      <button className="dc-dark" disabled={busy}>
        {busy ? "Sending…" : "Send for review"}
      </button>
      <p role="status">{status}</p>
    </form>
  );
}
function Personal({ name }: { name: string }) {
  const items = useItems("list." + name);
  return (
    <section>
      <h2>{name}</h2>
      {items.length ? (
        <Grid items={toSites(items)} />
      ) : (
        <p>Open a website profile to add it to this collection.</p>
      )}
      {items.map((s) => (
        <button key={s} onClick={() => toggle("list." + name, s)}>
          Remove {label(s)}
        </button>
      ))}
    </section>
  );
}
// Editors' picks lead, then one site per resource type in turn, so the first
// screens are varied. Listings without a screenshot come last.
const featured = (() => {
  const seen: Record<string, number> = {};
  return sites
    .map((site) => {
      const pick = editors.indexOf(site.slug);
      const turn = (seen[site.category] = (seen[site.category] ?? 0) + 1);
      const order = pick < 0 ? 1000 + turn : pick;
      return { site, order: previews[site.slug] ? order : 1e6 + order };
    })
    .sort((a, b) => a.order - b.order)
    .map((x) => x.site);
})();
const weekly = () => Math.floor(Date.now() / 604800000) % collections.length;
function CollectionTiles({ count }: { count?: number }) {
  const week = weekly();
  return (
    <div className="dc-collections">
      {collections.slice(0, count).map((c, i) => (
        <Link
          key={c.id}
          href={root + "?collection=" + c.id}
          className="dc-tile"
        >
          <Stack items={toSites(c.slugs).filter((s) => previews[s.slug])} />
          <h3>
            {c.name} {week === i && <small>Weekly pick</small>}
          </h3>
          <p>{c.description}</p>
        </Link>
      ))}
    </div>
  );
}
const ringSites = featured
  .filter((s) => previews[s.slug] && s.slug !== spotlight.slug)
  .slice(0, 18);
function Collections() {
  const personal = useLocalValue(lists, empty);
  const [name, setName] = useState("");
  return (
    <>
      <CollectionTiles />
      <h2>My collections</h2>
      <form
        className="dc-actions"
        onSubmit={(e) => {
          e.preventDefault();
          const title = name.trim();
          if (title && !personal.includes(title) && personal.length < 50) {
            if (!writeJSON("discover.lists", [...personal, title]))
              alert("Storage unavailable");
            else setName("");
          }
        }}
      >
        <input
          aria-label="Collection name"
          placeholder="Collection name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          required
        />
        <button
          disabled={
            !name.trim() ||
            personal.includes(name.trim()) ||
            personal.length >= 50
          }
        >
          <Plus size={17} />
          Create collection
        </button>
      </form>
      {personal.map((s) => (
        <Personal key={s} name={s} />
      ))}
    </>
  );
}

const menus: [keyof Filters, string, string[]][] = [
  ["subject", "Category", Object.keys(subjects)],
  ["style", "Style", styles],
  ["price", "Price", ["Free", "Freemium", "Paid", "Free trial", "Unknown"]],
  ["award", "Awards", ["Awwwards"]],
];
const more: [keyof Filters, string, string[]][] = [
  ["tag", "Tag", tags],
  ["technology", "Technology", [...new Set(sites.flatMap(technologies))]],
  ["category", "Resource type", categories],
  ["language", "Language", languages],
  ["account", "Registration", ["Optional", "Required", "Unknown"]],
  ["platform", "Platform", ["Web", "Desktop", "Browser extension"]],
  ["preview", "Preview", ["published"]],
];
// The large grid repeats rows of two and three cards.
const pageSize = 10;
const optionLabel = (key: keyof Filters, value: string) => {
  if (key === "preview") return "Homepage screenshot";
  if (key !== "language") return value;
  try {
    return (
      new Intl.DisplayNames(["en"], { type: "language" }).of(value) ?? value
    );
  } catch {
    return value;
  }
};
function Menu({
  name,
  title,
  options,
  value,
  disabled,
  change,
}: {
  name: keyof Filters;
  title: string;
  options: string[];
  value: string;
  disabled: boolean;
  change: (patch: Filters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = "dc-menu-" + name;
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  const shown = options.filter((option) =>
    optionLabel(name, option).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div
      className="dc-menu"
      ref={box}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={trigger}
        disabled={disabled}
        aria-expanded={open}
        aria-controls={id}
        className={value ? "is-active" : undefined}
        onClick={() => {
          setQuery("");
          setOpen(!open);
        }}
      >
        {title}
        {value && <span>{optionLabel(name, value)}</span>}
        <ChevronDown size={16} />
      </button>
      <div
        className="dc-options"
        id={id}
        role="group"
        aria-label={title + " options"}
        hidden={!open}
      >
        {options.length > 8 && (
          <div className="dc-options-search">
            <Search size={17} />
            <input
              type="search"
              aria-label={"Search " + title.toLowerCase() + " options"}
              placeholder="Search…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        )}
        <ul>
          {shown.map((option) => (
            <li key={option}>
              <button
                aria-pressed={value === option}
                onClick={() => {
                  change({ [name]: value === option ? "" : option });
                  close();
                }}
              >
                {optionLabel(name, option)}
              </button>
            </li>
          ))}
        </ul>
        {!shown.length && <p role="status">No matching options</p>}
      </div>
    </div>
  );
}
function QuerySync({ apply }: { apply: (query: string) => void }) {
  const query = useSearchParams().toString();
  useEffect(() => apply(query), [query]);
  return null;
}
function Tiles({
  title,
  param,
  groups,
}: {
  title: string;
  param: string;
  groups: [string, Site[]][];
}) {
  // Prefer different covers when sites appear in several groups.
  const used = new Set<string>();
  return (
    <section className="dc-section">
      <h2>{title}</h2>
      <div className="dc-tiles">
        {groups.map(([name, items]) => {
          const covers = items
            .filter((s) => previews[s.slug])
            .sort(
              (a, b) => Number(used.has(a.slug)) - Number(used.has(b.slug)),
            );
          for (const s of covers.slice(0, 3)) used.add(s.slug);
          return (
            <Link
              key={name}
              className="dc-tile"
              href={root + "?" + param + "=" + encodeURIComponent(name)}
            >
              <Stack items={covers} />
              <h3>
                {name} <small>{items.length}</small>
              </h3>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
function Feed({ page }: { page: string }) {
  const [collectionId, setCollectionId] = useState("");
  const collection = collections.find((c) => c.id === collectionId);
  const [filters, setFilters] = useState<Filters>({});
  const [view, setView] = useState("grid");
  const [ready, setReady] = useState(false);
  const [advanced, show] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const [days, setDays] = useState(7);
  const [rank, setRank] = useState<string[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [random, setRandom] = useState("");
  const [sort, setSort] = useState("Default");
  const favorites = useItems("favorites"),
    recent = useItems("recent");
  function sync(query: string) {
    setReady(true);
    const p = new URLSearchParams(query);
    setCollectionId(p.get("collection") ?? "");
    setFilters({
      q: p.get("q")?.slice(0, 160) ?? "",
      category: p.get("category") ?? "",
      subject: p.get("subject") ?? "",
    });
    setLimit(pageSize);
  }

  useEffect(() => {
    if (page !== "trending") return;
    const controller = new AbortController();
    setRank([]);
    setUnavailable(false);
    fetch(api + "/trending?days=" + days, {
      signal: controller.signal,
      credentials: "omit",
    })
      .then((r) => {
        if (!r.ok) throw Error("Unavailable");
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data)) setRank(data.map((row) => row.slug));
      })
      .catch(() => {
        if (!controller.signal.aborted) setUnavailable(true);
      });
    return () => controller.abort();
  }, [page, days]);

  const home = page === "home" && !collection;
  function change(patch: Filters) {
    setFilters((current) => ({ ...current, ...patch }));
    setLimit(pageSize);
  }
  const interest = new Set(
    toSites([...favorites, ...recent]).map((s) => s.category),
  );
  const priority = (s: Site) => (interest.has(s.category) ? 1 : 0);
  const modes: Record<string, Site[]> = {
    websites: sites.filter((s) => s.kind === "Website"),
    apps: sites.filter((s) => s.kind === "App"),
    inspiration: sites.filter(
      (s) =>
        s.category === "Inspiration" ||
        s.tags.some((t) => ["3D", "Typography", "Animation"].includes(t)),
    ),
    trending: toSites(rank),
    new: [...sites].sort((a, b) => b.verified.localeCompare(a.verified)),
    free: sites.filter((s) => s.price === "Free" || s.price === "Freemium"),
    interactive: sites.filter((s) => s.tags.includes("Interactive")),
    "hidden-gems": toSites(editors),
    favorites: toSites(favorites),
    home: featured,
  };
  const pool = collection ? toSites(collection.slugs) : (modes[page] ?? sites);
  const matches = search(filters, pool);
  const filtered = Object.values(filters).some(Boolean);
  const personalized = home && !filtered && interest.size > 0;
  if (personalized) matches.sort((a, b) => priority(b) - priority(a));
  if (sort === "Name") matches.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "Recently checked")
    matches.sort((a, b) => b.verified.localeCompare(a.verified));
  useEffect(() => {
    if (page === "random")
      setRandom(sites[Math.floor(Math.random() * sites.length)]!.slug);
  }, [page]);
  if (page === "random")
    return (
      <>
        <button
          className="dc-dark"
          onClick={() =>
            setRandom(
              sites.filter((s) => s.slug !== random)[
                Math.floor(Math.random() * (sites.length - 1))
              ]!.slug,
            )
          }
        >
          <Shuffle size={17} />
          Surprise me again
        </button>
        {random && <RandomDetail key={random} site={bySlug.get(random)!} />}
      </>
    );
  if (page === "categories")
    return (
      <>
        <Tiles
          title="By category"
          param="subject"
          groups={Object.entries(subjects).map(([name, slugs]) => [
            name,
            toSites(slugs),
          ])}
        />
        <Tiles
          title="By resource type"
          param="category"
          groups={categories.map((name) => [
            name,
            sites.filter((s) => s.category === name),
          ])}
        />
      </>
    );
  const active = Object.entries(filters).filter(
    ([key, value]) => key !== "q" && value,
  ).length;
  const heading =
    collection?.name || filters.subject || filters.category || pages[page]!;
  const intro =
    collection?.description ??
    {
      home: personalized
        ? "Your interests come first, picked from sites you saved or viewed."
        : "A reviewed collection of useful, beautiful and curious places on the web.",
      trending:
        "Ranked by visits and saves on ZappyKit over the last " +
        (days === 1 ? "UTC day." : days + " UTC days."),
      "hidden-gems":
        "Our editors’ picks for a less familiar corner of the web.",
      free: "Free resources and apps with a free tier. Some features require payment.",
      new: "Most recently checked first. Dates reflect our catalog checks.",
      favorites: "Saved in this browser only.",
    }[filters.subject || filters.category ? "" : page];
  const featuring = home && !filtered && sort === "Default";
  const shown = featuring
    ? matches.filter((s) => s.slug !== spotlight.slug)
    : matches;
  const extra = more.filter(([key]) => advanced || filters[key]);
  // Typing in the search field leaves the picture beside the heading alone.
  const faces = home ? [] : search({ ...filters, q: "" }, pool);
  const searchBar = (
    <div className="dc-top">
      <div className="dc-search dc-internal">
        <Search size={20} />
        <input
          disabled={!ready}
          type="search"
          aria-label="Search websites and apps"
          placeholder={
            home ? "Search websites and apps" : "Search this selection"
          }
          value={filters.q ?? ""}
          maxLength={160}
          onChange={(e) => change({ q: e.target.value })}
        />
      </div>
      <Link
        className="dc-button dc-solid"
        href={root + "/random"}
        title="Surprise me"
        aria-label="Surprise me"
      >
        <Shuffle size={18} />
      </Link>
    </div>
  );
  return (
    <>
      <Suspense fallback={null}>
        <QuerySync apply={sync} />
      </Suspense>
      {home ? (
        <Panorama items={ringSites} open={featuring}>
          <header className="dc-hero dc-hero-home">
            <HomeTitle />
            <p>{intro}</p>
            {searchBar}
          </header>
        </Panorama>
      ) : (
        <header className="dc-hero">
          <Glow site={faces.find((s) => previews[s.slug])} />
          <div>
            <h1>{heading}</h1>
            {intro && <p>{intro}</p>}
            {searchBar}
          </div>
          <Fan items={faces} />
        </header>
      )}
      {featuring && <Spotlight />}
      {page === "trending" && (
        <div className="dc-actions">
          {[1, 7, 30].map((d) => (
            <button
              key={d}
              aria-pressed={days === d}
              onClick={() => setDays(d)}
            >
              {d === 1 ? "Today" : d === 7 ? "This week" : "This month"}
            </button>
          ))}
        </div>
      )}
      <div className="dc-toolbar" role="group" aria-label="Filter websites">
        {[...menus, ...extra].map(([key, title, options]) => (
          <Menu
            key={key}
            name={key}
            title={title}
            options={options}
            value={String(filters[key] ?? "")}
            disabled={!ready}
            change={change}
          />
        ))}
        <button
          disabled={!ready}
          aria-expanded={advanced}
          onClick={() => show(!advanced)}
        >
          <SlidersHorizontal size={16} /> {advanced ? "Fewer" : "More"}
        </button>
        {filtered && (
          <button
            className="dc-reset"
            onClick={() => {
              setFilters({});
              setLimit(pageSize);
            }}
          >
            <X size={16} /> Reset filters{active > 0 && " (" + active + ")"}
          </button>
        )}
        <div className="dc-view">
          <span aria-live="polite">
            {matches.length} {matches.length === 1 ? "site" : "sites"}
          </span>
          <select
            aria-label="Sort websites"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setLimit(pageSize);
            }}
          >
            <option value="Default">Featured</option>
            <option>Recently checked</option>
            <option>Name</option>
          </select>
          <div className="dc-switch">
            {(
              [
                ["grid", Grid2x2],
                ["compact", Grid3x3],
                ["list", List],
              ] as const
            ).map(([name, Icon]) => (
              <button
                key={name}
                title={name + " view"}
                aria-label={name + " view"}
                aria-pressed={view === name}
                onClick={() => setView(name)}
              >
                <Icon size={18} />
              </button>
            ))}
          </div>
        </div>
      </div>
      {matches.length ? (
        <Grid items={shown.slice(0, limit)} view={view} />
      ) : (
        <div className="dc-box dc-empty">
          <span className="dc-ghosts" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <h3>
            {page === "trending" && !rank.length
              ? unavailable
                ? "Trending is unavailable right now"
                : "No engagement data for this period yet"
              : page === "favorites" && !favorites.length
                ? "Save a website to see it here"
                : "No matching websites"}
          </h3>
          <Link href={root}>
            Explore all websites <ArrowUpRight size={16} />
          </Link>
        </div>
      )}
      {shown.length > limit && (
        <button className="dc-more" onClick={() => setLimit(limit + pageSize)}>
          Show more
        </button>
      )}
      {page === "favorites" && (
        <>
          <h2>Recently viewed</h2>
          {recent.length ? (
            <Grid items={toSites(recent)} />
          ) : (
            <p>Viewed profiles appear here when recent history is enabled.</p>
          )}
          <Link href={root + "/collections"}>
            Manage personal collections <ArrowUpRight size={16} />
          </Link>
        </>
      )}
      {featuring && (
        <>
          <section className="dc-section" aria-labelledby="dc-sets">
            <div className="dc-section-head">
              <h2 id="dc-sets">Collections</h2>
              <Link href={root + "/collections"}>
                See all {collections.length} <ArrowRight size={16} />
              </Link>
            </div>
            <CollectionTiles count={3} />
          </section>
          <section className="dc-invite">
            <h2>Know a site that belongs here?</h2>
            <p>
              Send the address. An editor checks each site before it is listed.
            </p>
            <Link className="dc-button" href={root + "/submit"}>
              Submit a website <ArrowRight size={18} />
            </Link>
          </section>
        </>
      )}
      <p className="dc-caption">
        Thumbnails are dated homepage screenshots and may differ from the live
        site. Check the official site for current prices and access.{" "}
        <Link href={root + "/submit"}>Submit a website</Link>
      </p>
    </>
  );
}
const nav: [string, string][] = [
  ["home", "Explore"],
  ["websites", "Websites"],
  ["apps", "Apps"],
  ["inspiration", "Inspiration"],
  ["categories", "Categories"],
  ["collections", "Collections"],
  ["interactive", "Interactive"],
  ["free", "Free"],
  ["hidden-gems", "Hidden gems"],
  ["new", "New"],
  ["trending", "Trending"],
  ["compare", "Compare"],
  ["favorites", "Saved"],
];
const headText: Record<string, string> = {
  categories: "Browse by subject, or by the kind of resource you need.",
  collections: "Short lists for one mood or one task, picked by our editors.",
  compare: "Select up to four websites using the compare button on any card.",
  random: "One listing at a time, picked by chance.",
  submit: "Suggest a site, correct a listing or ask us to remove one.",
};
const headSites: Record<string, Site[]> = {
  categories: toSites(["chawan", "lusion", "stay-veluwe", "monet-100"]),
  collections: toSites(collections.slice(0, 4).map((c) => c.slugs[0]!)),
};
export function Library({
  page,
  site,
  profile,
}: {
  page: string;
  site?: Site;
  profile?: Profile;
}) {
  const selected = useItems("compare");
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    // The bar scrolls on small screens: bring the current page into it.
    const el = bar.current!;
    const now = el.querySelector<HTMLElement>("[aria-current]");
    if (now)
      el.scrollLeft = now.offsetLeft - (el.clientWidth - now.offsetWidth) / 2;
  }, [page]);
  return (
    <>
      <PointerLight
        tiles=".dc-frame, .dc-stack, .dc-spotlight, .dc-stage, .dc-face, .dc-invite"
        groups=".dc-grid, .dc-tiles, .dc-collections"
        glow=".dc-glow"
      />
      <nav
        ref={bar}
        className="dc-nav"
        aria-label="Discover sections"
        tabIndex={0}
      >
        {nav.map(([key, title]) => (
          <Link
            key={key}
            href={key === "home" ? root : root + "/" + key}
            aria-current={key === page ? "page" : undefined}
          >
            {title}
          </Link>
        ))}
      </nav>
      {["categories", "collections", "compare", "random", "submit"].includes(
        page,
      ) && (
        <header className="dc-hero">
          <Glow site={headSites[page]?.[0]} />
          <div>
            <h1>{pages[page]}</h1>
            {headText[page] && <p>{headText[page]}</p>}
          </div>
          {headSites[page] && <Fan items={headSites[page]} />}
        </header>
      )}
      {site ? (
        <Detail site={site} profile={profile} />
      ) : page === "compare" ? (
        <Compare />
      ) : page === "collections" ? (
        <Collections />
      ) : page === "submit" ? (
        <Suspense fallback={<p>Loading form…</p>}>
          <Submit />
        </Suspense>
      ) : (
        <Feed page={page} />
      )}
      {selected.length > 0 && page !== "compare" && (
        <Link className="dc-compare" href={root + "/compare"}>
          <Columns2 size={18} />
          Compare {selected.length} {selected.length === 1 ? "site" : "sites"}{" "}
          <ChevronRight size={17} />
        </Link>
      )}
    </>
  );
}
