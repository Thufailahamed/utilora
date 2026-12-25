import { redirect } from "next/navigation";
import { AdminShell } from "../components/admin-shell";
import { api, authorized } from "../actions";
import { repos, guide } from "@utilora/tool-registry/opensource";
import { sources } from "@utilora/tool-registry/opensource/model";
export const dynamic = "force-dynamic";
type Overview = {
  configured: boolean;
  stats: {
    total: number;
    calls: number | null;
    snapshots: number;
    stale: number | null;
  };
  jobs: {
    id: string;
    target: string;
    state: string;
    attempts: number;
    last_http: number | null;
    remaining: number | null;
  }[];
  rows: {
    id: number;
    name: string;
    stars: number;
    status: string;
    stale: number;
  }[];
};
async function update(form: FormData) {
  "use server";
  const url = form.get("url");
  try {
    await api(
      "repositories",
      url
        ? { url }
        : { id: Number(form.get("id")), status: form.get("status") },
    );
  } catch {
    redirect("/opensource?error=1");
  }
  redirect("/opensource");
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!(await authorized()))
    return (
      <AdminShell>
        <p>Sign in to manage repositories.</p>
      </AdminShell>
    );
  const live = await api<Overview>("repositories").catch(() => null);
  return (
    <AdminShell>
      <h1>Open source</h1>
      <p>
        Public snapshot · {repos.length} projects · {repos.filter(guide).length}{" "}
        documented guides · No paid AI enabled
      </p>
      <details>
        <summary>GitHub discovery topics</summary>
        {sources.join(", ")}
      </details>
      <h2>Guide verification</h2>
      {repos.filter(guide).map((r) => (
        <p key={r.id}>
          <a href={guide(r)!.sources[0]}>{r.name}</a> ·{" "}
          {r.details!.sha.slice(0, 10)} · documented, no isolated test
        </p>
      ))}
      <h2>Import and review</h2>
      {(await searchParams).error && (
        <p role="alert">
          Request failed. Check the URL, credentials and queue configuration.
        </p>
      )}
      {!live?.configured && (
        <p>
          Live acquisition unavailable. Check operator API, migration, queue and
          OS_ENABLED configuration.
        </p>
      )}
      <form action={update}>
        <label>
          Public GitHub repository URL
          <input
            type="url"
            required
            maxLength={180}
            name="url"
            placeholder="https://github.com/owner/name"
          />
        </label>
        <button className="button button-primary" disabled={!live?.configured}>
          Queue analysis
        </button>
      </form>
      {live && (
        <>
          <p>
            {live.stats.total} records · {live.stats.calls ?? 0} HTTP responses
            · {live.stats.snapshots} snapshots · {live.stats.stale ?? 0} pending
            documentation review
          </p>
          <h2>Recent jobs</h2>
          {live.jobs.map((j) => (
            <p key={j.id}>
              {j.target} · {j.state} · {j.attempts} attempts · HTTP{" "}
              {j.last_http ?? "pending"} · quota remaining{" "}
              {j.remaining ?? "unknown"}
            </p>
          ))}
          <h2>Editorial decisions</h2>
          <p>
            Changes affect the D1 publication set. The bundled catalog needs a
            separate rebuild.
          </p>
          {live.rows.map((r) => (
            <form key={r.id} action={update}>
              <input type="hidden" name="id" value={r.id} />
              <a href={"https://github.com/" + r.name}>{r.name}</a> · {r.stars}{" "}
              stars · {r.stale ? "Review changes" : "Metadata"}{" "}
              <select
                aria-label={"Publication " + r.name}
                name="status"
                defaultValue={r.status}
              >
                <option>review</option>
                <option>published</option>
                <option>hidden</option>
              </select>
              <button className="button">Update</button>
            </form>
          ))}
        </>
      )}
    </AdminShell>
  );
}
