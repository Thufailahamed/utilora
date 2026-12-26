"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { dealsApi } from "@/lib/deals/client";
import { day } from "@/lib/deals/format";
import type { DealCard } from "@/lib/deals/types";
import { DealGrid } from "./card";
import { Gate, useMember } from "./gate";
import { useDeals } from "./provider";

interface Data {
  viewed: DealCard[];
  votes: {
    kind: string;
    value: number;
    created: number;
    title: string;
    slug: string;
  }[];
  submissions: {
    title: string;
    status: string;
    decision: string | null;
    created: number;
    slug: string | null;
  }[];
  comments: {
    text: string;
    status: string;
    created: number;
    title: string;
    slug: string;
  }[];
}
const STATUS: Record<string, string> = {
  pending: "Waiting for a moderator",
  approved: "Listed",
  rejected: "Not accepted",
  published: "Public",
};
export function Profile() {
  const { me, reload: reloadMe, withProfile } = useDeals();
  const { data, error, reload } = useMember<Data>("/member/history");
  const [asking, setAsking] = useState<"" | "deals" | "all">("");
  const close = useCallback(() => setAsking(""), []);
  const act = (path: string, body: object) =>
    withProfile(async () => {
      await dealsApi(path, body);
      await Promise.all([reload(), reloadMe()]);
    });
  return (
    <Gate
      title={me ? me.nickname : "Profile"}
      intro="One ZappyKit profile for Deals and Play."
      error={error}
      loading={!data}
      retry={() => void reload()}
    >
      {me && data && (
        <>
          <dl className="dl-stats">
            <div>
              <dt>Reputation</dt>
              <dd>{me.reputation}</dd>
            </div>
            <div>
              <dt>Saved</dt>
              <dd>{me.saved.length}</dd>
            </div>
            <div>
              <dt>Submitted</dt>
              <dd>{data.submissions.length}</dd>
            </div>
          </dl>
          <div className="dl-row">
            <Link className="button button-secondary" href="/deals/saved">
              Saved offers
            </Link>
            <Link className="button button-secondary" href="/deals/alerts">
              Alerts
            </Link>
            <Link className="button button-secondary" href="/deals/submit">
              Submit an offer
            </Link>
            {me.merchant && (
              <Link className="button button-secondary" href="/deals/merchant">
                Merchant portal
              </Link>
            )}
            {me.role && (
              <Link className="button button-secondary" href="/deals/desk">
                Staff desk
              </Link>
            )}
          </div>
          {me.follows.length > 0 && (
            <section className="dl-section">
              <h2>Following</h2>
              <ul className="chip-row">
                {me.follows.map((f) => (
                  <li key={f.kind + f.target}>
                    <Link
                      className="chip"
                      href={
                        f.kind === "merchant"
                          ? `/deals/store/${f.target}`
                          : f.kind === "category"
                            ? `/deals/category/${f.target}`
                            : `/deals/search?q=${f.target}`
                      }
                    >
                      {f.target.replaceAll("-", " ")}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {data.submissions.length > 0 && (
            <section className="dl-section">
              <h2>Your submissions</h2>
              <ul className="dl-notes">
                {data.submissions.map((s) => (
                  <li key={s.title + s.created}>
                    <span>
                      {s.slug ? (
                        <Link href={`/deals/${s.slug}`}>{s.title}</Link>
                      ) : (
                        s.title
                      )}
                      <small>
                        {STATUS[s.status]}
                        {s.decision ? `: ${s.decision}` : ""}
                      </small>
                    </span>
                    <time>{day(s.created)}</time>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {data.votes.length + data.comments.length > 0 && (
            <section className="dl-section">
              <h2>Votes and comments</h2>
              <ul className="dl-notes">
                {data.votes.map((v) => (
                  <li key={v.slug + v.kind}>
                    <span>
                      <Link href={`/deals/${v.slug}`}>{v.title}</Link>
                      <small>
                        {v.kind === "coupon"
                          ? v.value > 0
                            ? "Code worked"
                            : "Code did not work"
                          : v.value > 0
                            ? "Good offer"
                            : "Not worth it"}
                      </small>
                    </span>
                    <time>{day(v.created)}</time>
                  </li>
                ))}
                {data.comments.map((c) => (
                  <li key={c.text}>
                    <span>
                      <Link href={`/deals/${c.slug}`}>{c.title}</Link>
                      <small>
                        “{c.text}” {STATUS[c.status]}
                      </small>
                    </span>
                    <time>{day(c.created)}</time>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {data.viewed.length > 0 && (
            <section className="dl-section">
              <div className="dl-section-head">
                <h2>Recently viewed</h2>
                <button
                  type="button"
                  className="button button-ghost button-small"
                  onClick={() => void act("/member/history/clear", {})}
                >
                  Clear
                </button>
              </div>
              <DealGrid deals={data.viewed} />
            </section>
          )}
          <section className="dl-section dl-stack">
            <h2>Privacy</h2>
            <label className="dl-check">
              <input
                type="checkbox"
                checked={me.keepHistory}
                onChange={(e) =>
                  void act("/member/prefs", { keepHistory: e.target.checked })
                }
              />
              <span>
                Remember the offers I open
                <small>Turning this off deletes the list.</small>
              </span>
            </label>
            <div className="dl-row">
              <a
                className="button button-secondary"
                href="/deals-api/member/export"
                download
              >
                Download my data
              </a>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => void act("/profile/signout", {})}
              >
                Sign out
              </button>
              <button
                type="button"
                className="button button-outline-danger"
                onClick={() => setAsking("deals")}
              >
                Delete deals data
              </button>
              <button
                type="button"
                className="button button-outline-danger"
                onClick={() => setAsking("all")}
              >
                Delete whole profile
              </button>
            </div>
            <p className="dl-muted">
              Before you sign out, make sure you still have your profile key. It
              is the only way back in.
            </p>
          </section>
          <ConfirmDialog
            open={asking !== ""}
            onClose={close}
            title={
              asking === "all"
                ? "Delete the whole profile?"
                : "Delete your deals data?"
            }
            description={
              asking === "all"
                ? "This deletes saves, alerts, votes and comments, and also your ZappyKit Play progress and scores. It cannot be undone."
                : "This deletes saves, collections, follows, alerts, votes, comments and history. Your Play profile stays. It cannot be undone."
            }
            onConfirm={async () => {
              await dealsApi("/member/delete", {
                everything: asking === "all",
              });
              await reloadMe();
              await reload();
            }}
          />
        </>
      )}
    </Gate>
  );
}
