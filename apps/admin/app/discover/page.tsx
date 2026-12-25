import { redirect } from "next/navigation";
import { api, authorized } from "../actions";
import { AdminShell } from "../components/admin-shell";
import { sites, guides } from "@utilora/tool-registry/discover";
import checks from "../../../../packages/tool-registry/discover/checks.json";
export const dynamic = "force-dynamic";
type Review = {
  requests: {
    id: string;
    url: string;
    note: string;
    status: string;
    kind: string;
    created: number;
  }[];
  decisions: { slug: string; status: string }[];
};
async function review(data: FormData) {
  "use server";
  try {
    await api("discover", {
      kind: data.get("kind"),
      id: data.get("id"),
      status: data.get("status"),
    });
  } catch {
    redirect("/discover?error=1");
  }
  redirect("/discover");
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!(await authorized()))
    return (
      <AdminShell>
        <p>Sign in to manage Discover.</p>
      </AdminShell>
    );
  const live = await api<Review>("discover").catch(() => null);
  return (
    <AdminShell>
      <h1>Discover</h1>
      <p>
        {sites.length} published · {Object.keys(guides).length} guides ·{" "}
        {Object.keys(checks).length} source checks
      </p>
      {(await searchParams).error && (
        <p role="alert">
          The review could not be saved. Refresh and check the request status.
        </p>
      )}
      <h2>Community requests</h2>
      {!live ? (
        <p>
          Connect the operator API and apply the Discover migration to review
          submissions.
        </p>
      ) : live.requests.length === 0 ? (
        <p>No requests yet.</p>
      ) : (
        live.requests.map((r) => (
          <article key={r.id} className="card">
            <h3>
              {r.kind} · {r.status}
            </h3>
            <p style={{ overflowWrap: "break-word" }}>{r.url}</p>
            <p>{r.note}</p>
            {r.status === "pending" && (
              <form action={review}>
                <input type="hidden" name="kind" value="request" />
                <input type="hidden" name="id" value={r.id} />
                <button className="button" name="status" value="accepted">
                  Accept for review
                </button>
                <button className="button" name="status" value="rejected">
                  Reject
                </button>
              </form>
            )}
          </article>
        ))
      )}
      <h2>Editorial review</h2>
      <p>
        Decisions apply to the next catalog build. Review the official sources,
        pricing and safety before approval. Artwork is original editorial
        illustration.
      </p>
      <details>
        <summary>Held or unavailable source checks</summary>
        {Object.entries(checks)
          .filter(
            ([, v]) =>
              v.state !== "checked" ||
              ("title" in v && v.title?.includes("Challenge")),
          )
          .map(([url, v]) => (
            <p key={url}>
              {url} · {v.state === "checked" ? "Challenge" : v.state}
            </p>
          ))}
      </details>
      {sites.map((s) => (
        <details key={s.slug}>
          <summary>
            {s.name} · {s.category} ·{" "}
            {live?.decisions.find((d) => d.slug === s.slug)?.status ??
              "Published snapshot"}
          </summary>
          <p>
            {s.description} · {s.verified} · {s.price} · {s.account}
          </p>
          {s.sources.map((url) => (
            <p key={url}>{url}</p>
          ))}
          {live && (
            <form action={review}>
              <input type="hidden" name="kind" value="site" />
              <input type="hidden" name="id" value={s.slug} />
              <button className="button" name="status" value="hold">
                Hold for next build
              </button>
              <button className="button" name="status" value="approved">
                Approve
              </button>
            </form>
          )}
        </details>
      ))}
    </AdminShell>
  );
}
