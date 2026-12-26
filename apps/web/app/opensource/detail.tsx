import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import {
  guide,
  growth,
  related,
  type Repo,
} from "@utilora/tool-registry/opensource";
import { setup, setupDate } from "@utilora/tool-registry/opensource/setup";
import { CopyButton } from "@/components/ui/copy-button";
import { images } from "@utilora/tool-registry/opensource/images";
import { RepoCover, RepoLogo } from "./art";
import {
  compact,
  day,
  daysBetween,
  full,
  licenseFacts,
  span,
  starter,
  toolsIn,
  topicName,
} from "./facts";
import { Actions, Card, Library, PythonCheck } from "./local";

type Guide = NonNullable<ReturnType<typeof guide>>;
type Setup = ReturnType<typeof setup>;

function Command({ children, guided }: { children: string; guided?: boolean }) {
  return (
    <div className={guided ? "os-cmd os-code" : "os-cmd"}>
      <code>{children}</code>
      <CopyButton
        text={children}
        iconOnly
        className="os-copy"
        ariaLabel={"Copy " + children}
      />
    </div>
  );
}
function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="os-link" href={href} rel="noreferrer">
      {children} <ArrowUpRight size={15} aria-hidden="true" />
    </a>
  );
}

function GuideSteps({ r, g }: { r: Repo; g: Guide }) {
  const base = "https://github.com/" + r.name;
  return (
    <>
      <section className="os-part">
        <h3>Before you start</h3>
        <ul className="os-facts">
          <li>{g.difficulty}</li>
          <li>{g.method}</li>
          {g.release ? (
            <li>
              {g.release.runtime
                ? "Python " + g.release.runtime
                : "No Python constraint in the release metadata"}
            </li>
          ) : (
            g.python && <li>Python 3.{g.python}+</li>
          )}
          {g.os.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p>{g.configuration}</p>
        {g.release && (
          <>
            <p>
              These steps install {g.release.name} {g.release.version}. Use a
              fresh virtual environment with package network access. The pin
              applies to the main package only.
            </p>
            {g.release.dependencies.length > 0 && (
              <p>
                Selected release requirements ·{" "}
                {g.release.dependencies.join(", ")}
              </p>
            )}
            <div className="os-row">
              <Out
                href={
                  "https://pypi.org/project/" +
                  g.release.name +
                  "/" +
                  g.release.version +
                  "/"
                }
              >
                Release details
              </Out>
              <Out href="https://packaging.python.org/en/latest/tutorials/installing-packages/">
                Environment setup
              </Out>
            </div>
          </>
        )}
        {g.python && <PythonCheck minimum={g.python} />}
      </section>
      <section className="os-part">
        <h3>Install and run</h3>
        <ol className="os-steps">
          {g.steps.map(([text, command], i) => (
            <li key={command}>
              <p>{text}</p>
              <Command guided>{command}</Command>
              {g.examples[i] && (
                <Out href={g.examples[i]}>View example at source</Out>
              )}
            </li>
          ))}
        </ol>
        {g.release &&
          g.steps.some(([, cmd]) => /^(from |import )/.test(cmd)) && (
            <p>
              A Python import usually returns to the prompt without a message.
              Continue with the linked project example for the full workflow.
            </p>
          )}
      </section>
      <div className="os-pair">
        <section>
          <h3>Expected result</h3>
          <p>{g.expect}</p>
        </section>
        <section>
          <h3>Troubleshooting</h3>
          <p>{g.fix}</p>
        </section>
      </div>
      <section className="os-part os-evidence">
        <h3>Where this comes from</h3>
        <p>
          {g.status} · No isolated test recorded. Based on{" "}
          <a href={base + "/commit/" + g.sha}>{g.sha.slice(0, 10)}</a>.
          {g.release
            ? g.release.tagged
              ? " The example comes from the corresponding release tag."
              : " The startup example also appears in the publisher’s release description. The GitHub snapshot is separate from the release."
            : " Package commands can resolve newer versions. Check the sources before running them."}{" "}
          CPU, memory, GPU and disk needs are not verified.
        </p>
        <div className="os-row">
          {g.sources.map((url) => (
            <Out key={url} href={url}>
              {url.startsWith("https://pypi.org/")
                ? "Release metadata"
                : url.split("/").at(-1)}
            </Out>
          ))}
        </div>
      </section>
    </>
  );
}

function Source({ r, cloned }: { r: Repo; cloned?: boolean }) {
  const base = "https://github.com/" + r.name;
  return (
    <section className="os-part">
      <h3>Get the source code</h3>
      <p>
        {cloned
          ? "Prefer not to use Git? Download the files or open them in the browser."
          : "Copy the " +
            r.branch +
            " branch to your computer with Git, or open it in the browser."}
      </p>
      {!cloned && (
        <>
          <Command>{"git clone " + base + ".git"}</Command>
          <Command>{"cd " + r.name.split("/")[1]}</Command>
        </>
      )}
      <div className="os-row">
        <Out
          href={
            base +
            "/archive/refs/heads/" +
            r.branch.split("/").map(encodeURIComponent).join("/") +
            ".zip"
          }
        >
          Download ZIP
        </Out>
        <Out href={"https://codespaces.new/" + r.name}>Open in Codespaces</Out>
        <Out href={"https://github.dev/" + r.name}>Read in a web editor</Out>
      </div>
    </section>
  );
}

function ReadmeSteps({ r, s }: { r: Repo; s: Setup }) {
  const base = "https://github.com/" + r.name;
  const start = starter(r.language);
  const documented = !!s?.sections.length;
  const needs = s?.needs ?? [];
  const commands =
    s?.sections.flatMap((x) => x.steps.map((step) => step.command)) ?? [];
  const tools = toolsIn(
    documented ? commands : ["git clone", ...(start?.steps ?? [])],
  );
  const manager = needs.find(([name]) => /^(pnpm|yarn|bun)$/.test(name))?.[0];
  return (
    <>
      <section className="os-part">
        <h3>Before you start</h3>
        <ul className="os-facts">
          {needs.map(([name, version]) => (
            <li key={name}>
              {name} {version}
            </li>
          ))}
          {tools
            .filter(([name]) => !needs.some(([x]) => x === name))
            .map(([name]) => (
              <li key={name}>{name}</li>
            ))}
        </ul>
        <p>
          {documented
            ? tools.length
              ? "The commands below use these programs."
              : "Check the README for the tools this project needs."
            : start
              ? "Git copies the code. " +
                r.language +
                " projects usually need " +
                start.tool +
                "."
              : r.language === "Unknown"
                ? "GitHub lists no main programming language here. It may be a list or documentation with nothing to install."
                : "Check the README for the tools this project needs."}
          {needs.length > 0 && (
            <>
              {" "}
              Versions come from the project’s{" "}
              <a href={s!.manifest}>{s!.manifest!.split("/").at(-1)}</a>.
            </>
          )}
        </p>
        <div className="os-row">
          {tools.map(([name, site]) => (
            <Out key={name} href={site}>
              Get {name}
            </Out>
          ))}
        </div>
      </section>
      {documented &&
        s.sections.map((section, i) => (
          <section className="os-part" key={section.title + i}>
            <h3>{section.title}</h3>
            <ol className="os-steps is-tight">
              {section.steps.map(({ command, href }) => (
                <li key={command}>
                  <Command>{command}</Command>
                  <a
                    className="os-line"
                    href={href}
                    aria-label={
                      "line " +
                      href.split("#L")[1] +
                      " of the README, for " +
                      command
                    }
                  >
                    line {href.split("#L")[1]}
                  </a>
                </li>
              ))}
            </ol>
            {section.partial && (
              <p>
                This part of the README has more lines than shown here.{" "}
                <a href={section.steps[0]!.href}>Read the full block</a>.
              </p>
            )}
          </section>
        ))}
      <Source r={r} cloned={commands.some((x) => x.includes("git clone"))} />
      {!documented && start && (
        <section className="os-part">
          <h3>Typical first commands</h3>
          <p>
            Common for {r.language} projects, not taken from this one. Look for{" "}
            {start.manifest} first. The README takes priority.
          </p>
          {start.steps
            .map((command) =>
              manager ? command.replace(/^npm/, manager) : command,
            )
            .map((command) => (
              <Command key={command}>{command}</Command>
            ))}
        </section>
      )}
      <div className="os-pair">
        <section>
          <h3>Before you run anything</h3>
          <p>
            {documented
              ? "Commands listed together can be alternatives, such as npm or pnpm. Read each one, because installers can run code on your computer."
              : "Read the install section on GitHub, because installers can run code on your computer."}
          </p>
        </section>
        <section>
          <h3>If it does not work</h3>
          <p>
            Search the project’s{" "}
            <a
              href={
                base + "/issues?q=" + encodeURIComponent("is:issue install")
              }
            >
              install issues
            </a>{" "}
            or check its <a href={base + "/releases"}>releases</a> for a ready
            build.
          </p>
        </section>
      </div>
      {s && (
        <section className="os-part os-evidence">
          <h3>Where this comes from</h3>
          <p>
            {documented
              ? "Commands are copied from the project’s README"
              : "The README has no plain install commands we could copy"}
            , at commit{" "}
            <a href={base + "/commit/" + s.sha}>{s.sha.slice(0, 10)}</a> on{" "}
            {setupDate}. ZappyKit has not run them.
          </p>
          <Out href={s.readme}>Open the README</Out>
        </section>
      )}
    </>
  );
}

const swatches = ["#8656f5", "#0eac81", "#ff6937", "#ffc62e", "#8cc6ff"];
function Languages({ bytes }: { bytes: Record<string, number> }) {
  const rows = Object.entries(bytes).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, [, n]) => sum + n, 0);
  if (!total) return null;
  const share = (n: number) => (n / total) * 100;
  return (
    <div className="os-mix">
      <div aria-hidden="true">
        {rows.slice(0, 5).map(([name, n], i) => (
          <i
            key={name}
            style={{ width: share(n) + "%", background: swatches[i] }}
          />
        ))}
      </div>
      <ul>
        {rows.slice(0, 5).map(([name, n], i) => (
          <li key={name}>
            <i aria-hidden="true" style={{ background: swatches[i] }} />
            {name}{" "}
            {share(n) < 0.1
              ? "<0.1"
              : rows.length > 1 && share(n) > 99.9
                ? ">99.9"
                : share(n).toFixed(1)}
            %
          </li>
        ))}
        {rows.length > 5 && <li>and {rows.length - 5} more</li>}
      </ul>
    </div>
  );
}

export function Detail({ r, crumbs }: { r: Repo; crumbs: ReactNode }) {
  const g = guide(r),
    s = setup(r),
    d = r.details,
    base = "https://github.com/" + r.name,
    [owner, name] = r.name.split("/") as [string, string],
    taken = r.history.at(-1)!.at,
    age = daysBetween(r.created, taken),
    quiet = Math.round((taken - Date.parse(r.pushed)) / 86400000),
    law = licenseFacts(r.license),
    week = growth(r, 7),
    art = images(r.id),
    similar = related(r).slice(0, 3);
  const jumps = [
    ["overview", "Overview"],
    ["setup", "Setup"],
    ["project", "Project health"],
    ["license", "License"],
    ...(similar.length ? [["similar", "Similar"]] : []),
  ] as [string, string][];
  return (
    <>
      <header className="os-top">
        <div className="os-top-words">
          {crumbs}
          {/* Without a cover, the picture beside this is already the logo. */}
          {art.width && (
            <RepoLogo id={r.id} name={r.name} art={art} size={92} eager />
          )}
          <h1 data-long={name.length > 14 || undefined}>
            <span>{owner} /</span> {name}
          </h1>
          <p>{g?.summary ?? (r.description || "No description supplied.")}</p>
          <div className="os-row">
            <a className="os-btn is-solid" href="#setup">
              Set it up <ArrowDown size={18} aria-hidden="true" />
            </a>
            <a className="os-btn" href={base} rel="noreferrer">
              GitHub <ArrowUpRight size={18} aria-hidden="true" />
            </a>
            {r.site && (
              <a className="os-btn" href={r.site} rel="nofollow noreferrer">
                Website <ArrowUpRight size={18} aria-hidden="true" />
              </a>
            )}
          </div>
          <Actions id={r.id} name={r.name} />
        </div>
        <figure className="os-poster">
          <RepoCover
            id={r.id}
            name={r.name}
            art={art}
            alt={name + " preview from its GitHub project"}
            eager
          />
        </figure>
        {art.width && (
          <img
            className="os-glow"
            src={"/opensource/cover/" + r.id + ".webp"}
            alt=""
            aria-hidden="true"
          />
        )}
      </header>

      <dl className="os-figures">
        {(
          [
            ["Stars", compact(r.stars), full(r.stars)],
            ["Forks", compact(r.forks), full(r.forks)],
            ["Last push", quiet < 1 ? "Today" : span(quiet), day(r.pushed)],
            ["Age", span(age), "since " + day(r.created)],
            ["License", r.license, law?.kind ?? "See repository"],
          ] as const
        ).map(([label, value, note]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {value}
              {label === "Last push" && quiet >= 1 && <small> ago</small>}
            </dd>
            <dd>{note}</dd>
          </div>
        ))}
      </dl>
      <p className="os-stamp">Counted {day(taken)} from GitHub.</p>

      <nav className="os-nav os-jump" aria-label="On this page">
        {jumps.map(([id, label]) => (
          <a key={id} href={"#" + id}>
            {label}
          </a>
        ))}
      </nav>

      <div className="os-cols">
        <div className="os-main">
          <section id="overview" aria-labelledby="overview-title">
            <h2 id="overview-title">Overview</h2>
            {g ? (
              <>
                <p className="os-lead">{g.assessment}</p>
                <h3>How it works</h3>
                <ol className="os-flow">
                  {g.flow.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
              </>
            ) : null}
            {g && r.description && g.summary !== r.description && (
              <p>In the project’s words: {r.description}</p>
            )}
            {!g && !!s?.topics.length && (
              <>
                <h3>What the README covers</h3>
                <ul className="os-toc">
                  {s.topics.map((x) => (
                    <li key={x.href}>
                      <a href={x.href}>
                        {x.title}
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {!g && !s?.topics.length && (
              <p>
                This page shows GitHub metadata.{" "}
                <a href={base + "#readme"}>Read the project README</a> for
                features and screenshots.
              </p>
            )}
            {(r.topics.length > 0 || r.categories.length > 0) && (
              <ul className="os-tags" aria-label="Topics">
                {[...new Set([...r.categories, ...r.topics])]
                  .slice(0, 14)
                  .map((t) => (
                    <li key={t}>
                      <Link
                        className="os-chip"
                        href={
                          r.categories.includes(t)
                            ? "/opensource/categories?category=" + t
                            : "/opensource/explore?q=" + encodeURIComponent(t)
                        }
                        prefetch={false}
                      >
                        {r.categories.includes(t) ? topicName(t) : t}
                      </Link>
                    </li>
                  ))}
              </ul>
            )}
          </section>

          <section id="setup" aria-labelledby="setup-title">
            <h2 id="setup-title">Set up {name}</h2>
            {g ? (
              <>
                <GuideSteps r={r} g={g} />
                <Source r={r} />
              </>
            ) : (
              <ReadmeSteps r={r} s={s} />
            )}
          </section>

          <section id="project" aria-labelledby="project-title">
            <h2 id="project-title">Project health</h2>
            <ul className="os-signals">
              <li data-tone={quiet <= 90 ? "good" : "watch"}>
                <strong>
                  {quiet <= 30
                    ? "Active"
                    : quiet <= 90
                      ? "Recently active"
                      : "Quiet"}
                </strong>
                <span>
                  Last code push{" "}
                  {quiet < 1
                    ? "on the day we checked"
                    : span(quiet) + " before we checked"}
                  .
                </span>
              </li>
              <li>
                <strong>{full(r.openItems)} open</strong>
                <span>Issues and pull requests, counted together.</span>
              </li>
              <li>
                <strong>{full(Math.round(r.stars / age))} stars a day</strong>
                <span>
                  Average since launch.{" "}
                  {week
                    ? full(week.stars) + " in the last 7 days."
                    : "Recent growth needs more snapshots."}
                </span>
              </li>
              <li data-tone={r.archived ? "watch" : undefined}>
                <strong>{r.archived ? "Archived" : "Not archived"}</strong>
                <span>
                  {r.fork
                    ? "A fork of another project."
                    : "An original repository."}
                </span>
              </li>
            </ul>
            <p>
              Activity does not prove security.{" "}
              <a href={base + "/security/advisories"}>Check advisories</a>{" "}
              before you depend on it.
            </p>
            {d && Object.keys(d.languages).length > 0 && (
              <>
                <h3>Languages by code size</h3>
                <Languages bytes={d.languages} />
              </>
            )}
            {!!d?.dependencies.length && (
              <>
                <h3>Selected direct dependencies</h3>
                <ul className="os-facts">
                  {d.dependencies.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </>
            )}
            {d?.commit && (
              <>
                <h3>Files at the top level</h3>
                <ul className="os-files">
                  {d.files.map((x) => (
                    <li key={x}>
                      <a
                        href={
                          base + "/tree/" + d.sha + "/" + encodeURIComponent(x)
                        }
                      >
                        {x}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section id="license" aria-labelledby="license-title">
            <h2 id="license-title">License</h2>
            <p className="os-lead">
              {law ? law.name + ". " + law.note : r.license}
            </p>
            <p>
              A short summary, not legal advice. Dependencies can have other
              terms.{" "}
              <a href={"https://spdx.org/licenses/" + r.license + ".html"}>
                Read the license text
              </a>
            </p>
            <p>
              Names, logos and pictures belong to their owners. Showing them
              does not mean the project endorses ZappyKit.
            </p>
          </section>
        </div>

        <aside className="os-side" aria-label="Project details">
          <section>
            <h2>Keep track</h2>
            <Library id={r.id} />
          </section>
          <section>
            <h2>Releases</h2>
            {!!d?.releases.length && (
              <ul className="os-releases">
                {d.releases.map((x) => (
                  <li key={x.url}>
                    <a href={x.url}>{x.tag}</a>
                    <span>{day(x.date)}</span>
                  </li>
                ))}
              </ul>
            )}
            {g?.release && <p>Guide version · {g.release.version}</p>}
            <Out href={base + "/releases"}>All releases</Out>
          </section>
          <section>
            <h2>Details</h2>
            <dl>
              <div>
                <dt>Branch</dt>
                <dd>{r.branch}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{day(r.created)}</dd>
              </div>
              <div>
                <dt>Updated</dt>
                <dd>{day(r.updated)}</dd>
              </div>
              {r.subscribers !== undefined && (
                <div>
                  <dt>Subscribers</dt>
                  <dd>{full(r.subscribers)}</dd>
                </div>
              )}
              {!!d?.contributors.length && (
                <div className="is-long">
                  <dt>Contributors include</dt>
                  <dd>{d.contributors.join(", ")}</dd>
                </div>
              )}
            </dl>
            <Out href={base + "/issues"}>Issues</Out>
            <Out href={base + "/graphs/contributors"}>Contributors</Out>
            <Out href={"https://api.github.com/repos/" + r.name}>
              GitHub metadata
            </Out>
          </section>
          <nav className="os-here" aria-label="Sections">
            {jumps.map(([id, label]) => (
              <a key={id} href={"#" + id}>
                {label}
              </a>
            ))}
          </nav>
        </aside>
      </div>

      {similar.length > 0 && (
        <section
          id="similar"
          className="os-block"
          aria-labelledby="similar-title"
        >
          <div className="os-head">
            <h2 id="similar-title">Similar projects</h2>
            <p>Matched by shared topics and language.</p>
          </div>
          <div className="os-grid">
            {similar.map((x) => (
              <Card
                key={x.id}
                art={images(x.id)}
                guided={!!guide(x)}
                r={{
                  id: x.id,
                  name: x.name,
                  description: x.description,
                  language: x.language,
                  license: x.license,
                  stars: x.stars,
                  forks: x.forks,
                }}
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
