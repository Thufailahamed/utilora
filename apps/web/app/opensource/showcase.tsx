import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import {
  guide,
  pathFor,
  repos,
  repository,
} from "@utilora/tool-registry/opensource";
import { images } from "@utilora/tool-registry/opensource/images";
import { RepoCover, RepoLogo, paint } from "./art";
import { compact, day, daysBetween, full, span, topicName } from "./facts";
import { Runner } from "./runner";

const taken = Math.max(...repos.map((r) => r.history.at(-1)!.at));
const live = repos.filter((r) => !r.archived && !r.fork);
const byStars = [...live].sort((a, b) => b.stars - a.stars);

/** Popular projects with a picture of their own, in two drifting rows. */
export function Board() {
  const picks = byStars.filter((r) => images(r.id).width).slice(0, 16);
  const rows = [
    picks.filter((_, i) => i % 2 === 0),
    picks.filter((_, i) => i % 2 === 1),
  ];
  return (
    <section className="os-board" aria-label="Most starred projects">
      {rows.map((row, n) => (
        <ul key={n}>
          {[0, 1].map((copy) =>
            row.map((r, i) => (
              <li key={r.id + "." + copy} aria-hidden={copy ? true : undefined}>
                <Link
                  href={pathFor(r)}
                  prefetch={false}
                  tabIndex={copy ? -1 : undefined}
                  className="os-tile"
                >
                  <RepoCover
                    id={r.id}
                    name={r.name}
                    art={images(r.id)}
                    eager={!copy && i < 4}
                  />
                  <span>
                    <RepoLogo
                      id={r.id}
                      name={r.name}
                      art={images(r.id)}
                      size={34}
                    />
                    <strong>{r.name.split("/")[1]}</strong>
                    <span>
                      <Star size={14} fill="currentColor" aria-hidden="true" />
                      <span className="sr-only">Stars </span>
                      {compact(r.stars)}
                    </span>
                  </span>
                </Link>
              </li>
            )),
          )}
        </ul>
      ))}
    </section>
  );
}

/** New projects by average stars per day since creation. Needs one snapshot. */
export function Rising() {
  const rows = live
    .map((r) => ({ r, days: daysBetween(r.created, r.history.at(-1)!.at) }))
    .filter(({ r, days }) => days <= 180 && r.stars >= 500)
    .map((row) => ({ ...row, rate: Math.round(row.r.stars / row.days) }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 8);
  if (!rows.length) return null;
  return (
    <section className="os-rising" aria-labelledby="os-rising-title">
      <div className="os-head">
        <h2 id="os-rising-title">Rising fast</h2>
        <p>
          Projects under six months old, by average stars per day since launch.
          Stars measure attention, not quality.
        </p>
      </div>
      <ol>
        {rows.map(({ r, days, rate }) => {
          const [owner, name] = r.name.split("/");
          return (
            <li key={r.id}>
              <Link href={pathFor(r)} prefetch={false}>
                <RepoLogo
                  id={r.id}
                  name={r.name}
                  art={images(r.id)}
                  size={56}
                />
                <span className="os-rising-name">
                  <strong>{name}</strong>
                  <span>
                    {owner} · {r.language}
                  </span>
                </span>
                <span className="os-rising-text">{r.description}</span>
                <span className="os-rising-age">{span(days)} old</span>
                <span className="os-rising-rate">
                  <strong>{full(rate)}</strong> <span>stars a day</span>
                </span>
                <i
                  aria-hidden="true"
                  style={{ width: (rate / rows[0]!.rate) * 100 + "%" }}
                />
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="os-rising-foot">Counted {day(taken)}.</p>
    </section>
  );
}

function Guides() {
  const picks = [
    "ollama/ollama",
    "fastapi/fastapi",
    "astral-sh/ruff",
    "pallets/flask",
    "encode/httpx",
  ].flatMap((name) => {
    const r = repository(name);
    const g = r && guide(r);
    if (!r || !g) return [];
    return {
      id: r.id,
      name: r.name,
      art: images(r.id),
      href: pathFor(r),
      language: r.language,
      summary: g.summary,
      steps: g.steps,
      expect: g.expect,
      facts: [
        g.difficulty,
        g.method,
        ...(g.python ? ["Python 3." + g.python + "+"] : g.os),
      ],
    };
  });
  if (!picks.length) return null;
  return (
    <section className="os-block" aria-labelledby="os-run-title">
      <div className="os-head">
        <h2 id="os-run-title">Guides you can follow</h2>
        <p>
          {repos.filter(guide).length} projects have a full guide: what you
          need, each command and what you should see.
        </p>
      </div>
      <Runner picks={picks} />
    </section>
  );
}

function Languages() {
  const counts = new Map<string, number>();
  for (const r of repos)
    if (r.language !== "Unknown")
      counts.set(r.language, (counts.get(r.language) ?? 0) + 1);
  const rows = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 10);
  return (
    <section className="os-block" aria-labelledby="os-lang-title">
      <div className="os-head">
        <h2 id="os-lang-title">Start with what you know</h2>
        <Link className="os-link" href="/opensource/languages">
          All languages <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <ul className="os-langs">
        {rows.map(([language, n]) => {
          return (
            <li key={language}>
              <Link
                href={
                  "/opensource/languages?language=" +
                  encodeURIComponent(language)
                }
                prefetch={false}
                style={paint(language)}
              >
                <strong>{language}</strong>
                <span className="os-lang-logos">
                  {byStars
                    .filter((r) => r.language === language)
                    .slice(0, 4)
                    .map((r) => (
                      <RepoLogo
                        key={r.id}
                        id={r.id}
                        name={r.name}
                        art={images(r.id)}
                        size={40}
                      />
                    ))}
                </span>
                <span>
                  {full(n)} <span className="sr-only">projects</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Topics() {
  const topics = [
    "ai-agent",
    "llm",
    "self-hosted",
    "developer-tools",
    "database",
    "image-editor",
  ];
  return (
    <section className="os-block" aria-labelledby="os-topic-title">
      <div className="os-head">
        <h2 id="os-topic-title">Best by topic</h2>
        <Link className="os-link" href="/opensource/categories">
          All topics <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="os-topics">
        {topics.map((topic) => (
          <div key={topic}>
            <h3>
              <Link
                href={"/opensource/categories?category=" + topic}
                prefetch={false}
              >
                {topicName(topic)}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </h3>
            <ol>
              {byStars
                .filter((r) => r.categories.includes(topic))
                .slice(0, 4)
                .map((r) => (
                  <li key={r.id}>
                    <Link href={pathFor(r)} prefetch={false}>
                      <RepoLogo
                        id={r.id}
                        name={r.name}
                        art={images(r.id)}
                        size={44}
                      />
                      <span>
                        <strong>{r.name.split("/")[1]}</strong>
                        <small>{r.name.split("/")[0]}</small>
                      </span>
                      <span>
                        <span className="sr-only">Stars </span>
                        {compact(r.stars)}
                      </span>
                    </Link>
                  </li>
                ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Showcase() {
  return (
    <>
      <Rising />
      <Guides />
      <Topics />
      <Languages />
    </>
  );
}
