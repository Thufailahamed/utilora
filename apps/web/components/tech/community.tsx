"use client";
import { useEffect, useState } from "react";
import { JoinDialog } from "@/components/deals/join";
import { techApi, techMessage } from "@/lib/tech/store";

type Post = {
  id: string;
  kind: "review" | "question" | "answer";
  parent_id: string | null;
  rating: number | null;
  body: string;
  created: number;
  nickname: string;
};
type Extras = {
  community: boolean;
  posts: Post[];
  overrides: {
    field: string;
    value: unknown;
    source_url: string;
    created: number;
  }[];
};
const asked = new Map<string, Promise<Extras>>();
function useExtras(product: string) {
  const [data, setData] = useState<Extras | null>(null);
  useEffect(() => {
    let live = true;
    const p = asked.get(product) ?? techApi<Extras>(`/products/${product}`);
    asked.set(product, p);
    p.then((d) => live && setData(d)).catch(() => asked.delete(product));
    return () => {
      live = false;
    };
  }, [product]);
  return data;
}
const day = (t: number) =>
  new Date(t).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
/** Values that staff checked against a source after the last catalogue build. */
export function Corrections({
  product,
  fields,
}: {
  product: string;
  fields: Record<string, string>;
}) {
  const list = useExtras(product)?.overrides ?? [];
  if (!list.length) return null;
  return (
    <div className="tc-note" role="note">
      <strong>Checked corrections</strong>
      <ul>
        {list.map((o) => (
          <li key={o.field}>
            {fields[o.field] ?? o.field}:{" "}
            {Array.isArray(o.value) ? o.value.join(", ") : String(o.value)}.{" "}
            <a href={o.source_url} rel="nofollow noopener">
              Source
            </a>
            , {day(o.created)}
          </li>
        ))}
      </ul>
    </div>
  );
}
/** Shown only while staff have switched the community on. */
export function Community({ product }: { product: string }) {
  const data = useExtras(product);
  const [say, setSay] = useState("");
  const [kind, setKind] = useState<"review" | "question">("question");
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  if (!data?.community) return null;
  const top = data.posts.filter((p) => !p.parent_id);
  const send = async (body: Record<string, unknown>) => {
    try {
      await techApi("/member/posts", body);
      setDraft(null);
      setSay("Sent. A person reads it before it appears.");
    } catch (e) {
      if ((e as Error).message === "SIGNED_OUT") setDraft(body);
      else setSay(techMessage(e));
    }
  };
  return (
    <section id="community" aria-labelledby="community-h">
      <h2 id="community-h">From owners</h2>
      {top.length ? (
        <ul className="tc-checks">
          {top.map((p) => (
            <li key={p.id}>
              <strong>
                {p.nickname}
                {p.rating ? `, ${p.rating} of 5` : ""}
              </strong>
              <p>{p.body}</p>
              <small className="tc-small">
                {p.kind === "review" ? "Review" : "Question"}, {day(p.created)}.
                Ownership is not verified.
              </small>
              {data.posts
                .filter((a) => a.parent_id === p.id)
                .map((a) => (
                  <p key={a.id}>
                    <strong>{a.nickname}:</strong> {a.body}
                  </p>
                ))}
            </li>
          ))}
        </ul>
      ) : (
        <p>No questions or reviews yet.</p>
      )}
      <form
        className="tc-panel tc-form"
        style={{ marginTop: 16 }}
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          void send({
            product,
            kind,
            body: String(d.get("body")).trim(),
            ...(kind === "review" && { rating: Number(d.get("rating")) }),
          });
        }}
      >
        <div className="tc-pair">
          <label>
            Kind
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as "review")}
            >
              <option value="question">Question</option>
              <option value="review">Review</option>
            </select>
          </label>
          {kind === "review" && (
            <label>
              Rating
              <select name="rating" defaultValue="5">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} of 5
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <label>
          Text
          <textarea
            name="body"
            required
            minLength={20}
            maxLength={2000}
            rows={4}
          />
        </label>
        <button className="grad-cta" style={{ justifySelf: "start" }}>
          Send
        </button>
        <p role="status" className="tc-small">
          {say}
        </p>
      </form>
      <JoinDialog
        open={draft !== null}
        onClose={() => setDraft(null)}
        onDone={async () => {
          if (draft) await send(draft);
        }}
      />
    </section>
  );
}
