import Link from "next/link";
import {
  fold,
  modelMemory,
  type AiModel,
  type Params,
} from "@utilora/tech-engine";
import { Breadcrumbs } from "@/components/ui/primitives";
import { gib, isLanguage, size, TASKS } from "@/lib/tech/ai";
import { models } from "@/lib/tech/data";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

type Props = { searchParams: Promise<Params> };
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
export const generateMetadata = async ({ searchParams }: Props) =>
  techMeta({
    title: "Open AI models and the memory they need",
    description: `${models.total} open-weight AI models with parameter counts, licences, context length and the memory each one needs.`,
    path: "/tech/ai-models",
    index: !Object.keys(await searchParams).length,
  });
const SIZE = 50;
export default async function ModelsPage({ searchParams }: Props) {
  const q = await searchParams;
  const [text, task, sort] = [one(q.q).slice(0, 60), one(q.task), one(q.sort)];
  const page = Math.max(1, Math.floor(Number(one(q.page))) || 1);
  const words = fold(text).split(" ").filter(Boolean);
  const by: Record<string, (a: AiModel, b: AiModel) => number> = {
    new: (a, b) => b.created.localeCompare(a.created),
    small: (a, b) => a.params - b.params,
    large: (a, b) => b.params - a.params,
  };
  const found = models.models
    .filter(
      (m) =>
        (!(task in TASKS) || m.task === task) &&
        words.every((w) => fold(`${m.name} ${m.id}`).includes(w)),
    )
    .sort(by[sort] ?? ((a, b) => b.downloads - a.downloads));
  const link = (o: Record<string, string>) => {
    const p = new URLSearchParams(
      Object.entries({ q: text, task, sort, ...o }).filter(([, v]) => v),
    );
    return `/tech/ai-models${p.size ? `?${p}` : ""}`;
  };
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "AI models" }]}
      />
      <header className="tc-head">
        <h1>Open AI models</h1>
        <p className="tc-lead">
          {models.total} models whose weights you can download, with the memory
          they need at 4-bit precision.{" "}
          <Link href="/tech/ai-hardware">See what fits your PC</Link>
        </p>
        <PhotoFan photos={coversOf("servers", "cpus", "ram", "gpus")} />
      </header>
      <form className="tc-bar" role="search">
        <label>
          <span className="sr-only">Find a model</span>
          <input
            type="search"
            name="q"
            defaultValue={text}
            placeholder="Qwen, Gemma, Whisper"
          />
        </label>
        {task && <input type="hidden" name="task" value={task} />}
        <label>
          Sort{" "}
          <select name="sort" defaultValue={sort}>
            <option value="">Most downloaded</option>
            <option value="new">Newest</option>
            <option value="small">Smallest</option>
            <option value="large">Largest</option>
          </select>
        </label>
        <button>Show</button>
      </form>
      <ul className="tc-chips" style={{ marginBottom: 20 }}>
        {["", ...Object.keys(TASKS)].map((t) => (
          <li key={t}>
            <Link
              href={link({ task: t })}
              aria-current={t === task ? "true" : undefined}
              scroll={false}
            >
              {t ? TASKS[t as AiModel["task"]] : "All tasks"}
            </Link>
          </li>
        ))}
      </ul>
      {found.length ? (
        <div
          className="tc-scroll"
          tabIndex={0}
          role="region"
          aria-label="AI models"
        >
          <table className="tc-table">
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Does</th>
                <th scope="col" className="is-num">
                  Parameters
                </th>
                <th scope="col" className="is-num">
                  Context
                </th>
                <th scope="col" className="is-num">
                  Memory at 4-bit
                </th>
                <th scope="col">Licence</th>
                <th scope="col">Published</th>
              </tr>
            </thead>
            <tbody>
              {found.slice((page - 1) * SIZE, page * SIZE).map((m) => (
                <tr key={m.slug}>
                  <th scope="row">
                    <Link href={`/tech/ai-models/${m.slug}`} prefetch={false}>
                      {m.name}
                    </Link>
                  </th>
                  <td>{TASKS[m.task]}</td>
                  <td className="is-num">{size(m.params)}</td>
                  <td className="is-num">
                    {m.context?.toLocaleString("en") ?? (
                      <span className="tc-unknown">Unknown</span>
                    )}
                  </td>
                  <td className="is-num">
                    {isLanguage(m) ? (
                      gib(modelMemory(m, "q4", 8192).total)
                    ) : (
                      <span className="tc-unknown">See model</span>
                    )}
                  </td>
                  <td>
                    {m.license ?? (
                      <span className="tc-unknown">Not stated</span>
                    )}
                  </td>
                  <td>{m.created}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="tc-empty">
          <h2>No model with that name</h2>
          <Link className="grad-cta" href="/tech/ai-models">
            Show all
          </Link>
        </div>
      )}
      {found.length > SIZE && (
        <nav className="tc-pages" aria-label="Pages">
          {page > 1 && (
            <Link
              className="tc-action"
              href={link({ page: page > 2 ? String(page - 1) : "" })}
            >
              Previous
            </Link>
          )}
          <span>
            Page {page} of {Math.ceil(found.length / SIZE)}
          </span>
          {page * SIZE < found.length && (
            <Link className="tc-action" href={link({ page: String(page + 1) })}>
              Next
            </Link>
          )}
        </nav>
      )}
      <p className="tc-small" style={{ marginTop: 16 }}>
        Facts come from the public model pages on Hugging Face, checked{" "}
        {models.checked}. Read the licence itself before commercial use.
      </p>
    </>
  );
}
