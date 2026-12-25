"use client";
import { useEffect, useState } from "react";
import { Copy, ExternalLink, Flag, ThumbsDown, ThumbsUp } from "lucide-react";
import { COUNTRIES } from "@utilora/deals-engine/catalog";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { copyText } from "@/lib/clipboard";
import { dealsApi, messageFor } from "@/lib/deals/client";
import { day, money } from "@/lib/deals/format";
import type { Config, DealPage } from "@/lib/deals/types";
import { HumanCheck } from "./human";
import { useDeals } from "./provider";

export function GetDeal({
  id,
  merchant,
  affiliate,
  campaign,
  placement = "page",
}: {
  id: string;
  merchant: string;
  affiliate: boolean;
  campaign?: string;
  placement?: string;
}) {
  return (
    <a
      className="button button-primary button-large"
      href={`/deals-api/out/${id}?p=${placement}${campaign ? `&k=${campaign}` : ""}`}
      target="_blank"
      rel={`noopener nofollow${affiliate || campaign ? " sponsored" : ""}`}
    >
      Go to {merchant}
      <ExternalLink size={17} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
/** An estimate in the visitor's own currency, with the date of the rate. */
export function Estimate({
  minor,
  currency,
}: {
  minor: number;
  currency: string;
}) {
  const { country } = useDeals();
  const [rates, setRates] = useState<Config["rates"]>([]);
  const wanted = COUNTRIES.find(([c]) => c === country)?.[2];
  const needed = Boolean(wanted && wanted !== currency && minor > 0);
  useEffect(() => {
    if (needed)
      dealsApi<Config>("/config")
        .then((c) => setRates(c.rates))
        .catch(() => {});
  }, [needed]);
  const rate = (code: string) =>
    code === "USD" ? 1 : rates.find((r) => r.currency === code)?.per_usd;
  const from = rate(currency);
  const to = wanted && rate(wanted);
  if (!needed || !from || !to || !rates.length) return null;
  const digits = (code: string) =>
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: code,
    }).resolvedOptions().maximumFractionDigits ?? 2;
  const value = Math.round(
    (minor / 10 ** digits(currency) / from) * to * 10 ** digits(wanted!),
  );
  return (
    <p className="dl-estimate">
      About {money(value, wanted!)} at the {rates[0]!.provider} rate of{" "}
      {rates[0]!.as_of}. The store decides the real rate.
    </p>
  );
}

export function Coupons({
  deal,
  coupons,
  live,
}: {
  deal: string;
  coupons: DealPage["coupons"];
  live: boolean;
}) {
  const { withProfile } = useDeals();
  const { notify } = useToast();
  const [copied, setCopied] = useState("");
  const vote = (value: 1 | -1) =>
    withProfile(async () => {
      await dealsApi("/member/vote", { deal, kind: "coupon", value });
      notify("Thanks. Your report helps the next person.");
    });
  return (
    <div className="dl-coupons">
      {coupons.map((c) => (
        <div key={c.code} className="dl-coupon">
          <code>{c.code}</code>
          <button
            type="button"
            className="button button-accent"
            disabled={!live}
            onClick={async () => {
              if (await copyText(c.code)) setCopied(c.code);
              else notify("Select the code and copy it.", "error");
            }}
          >
            <Copy size={16} aria-hidden="true" />
            {copied === c.code ? "Copied" : "Copy code"}
          </button>
          <p>
            {c.note}
            {c.note ? " " : ""}
            {c.working + c.broken > 0
              ? `${c.working} of ${c.working + c.broken} members said it worked${c.last_reported ? `, last on ${day(c.last_reported)}` : ""}.`
              : "Nobody has reported on this code yet."}
          </p>
        </div>
      ))}
      {live && (
        <div className="dl-row">
          <span>Did it work?</span>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() => void vote(1)}
          >
            It worked
          </button>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() => void vote(-1)}
          >
            It did not
          </button>
        </div>
      )}
    </div>
  );
}

const REASONS = [
  ["expired", "It has ended"],
  ["coupon_invalid", "The code does not work"],
  ["price_wrong", "The price is different"],
  ["country", "Not available in my country"],
  ["duplicate", "It is listed twice"],
  ["scam", "It looks like a scam"],
  ["rights", "It uses my content or brand without permission"],
  ["other", "Something else"],
] as const;
export function ReportButton({ deal }: { deal: string }) {
  const { me } = useDeals();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [close] = useState(() => () => setOpen(false));
  return (
    <>
      <button
        type="button"
        className="button button-ghost"
        onClick={() => setOpen(true)}
      >
        <Flag size={16} aria-hidden="true" />
        Report a problem
      </button>
      <Dialog open={open} onClose={close} title="What is wrong?" size="small">
        <form
          className="dl-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              await dealsApi("/report", {
                deal,
                reason: f.get("reason"),
                note: String(f.get("note") ?? ""),
                token: f.get("cf-turnstile-response") ?? undefined,
              });
              setOpen(false);
              notify("Report sent. A moderator will check it.");
            } catch (err) {
              setError(messageFor(err));
            }
          }}
        >
          <fieldset className="dl-flags">
            <legend className="sr-only">Reason</legend>
            {REASONS.map(([id, label], i) => (
              <label key={id}>
                <input
                  type="radio"
                  name="reason"
                  value={id}
                  required
                  defaultChecked={i === 0}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          <label className="field">
            <span className="field-label">Details, if you have any</span>
            <textarea name="note" maxLength={500} />
          </label>
          {!me && <HumanCheck />}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button button-primary">Send report</button>
        </form>
      </Dialog>
    </>
  );
}

export function Feedback({ page, live }: { page: DealPage; live: boolean }) {
  const { deal, comments } = page;
  const { me, withProfile } = useDeals();
  const { notify } = useToast();
  const [votes, setVotes] = useState({
    up: deal.votes_up,
    down: deal.votes_down,
  });
  const [mine, setMine] = useState(0);
  const [helpful, setHelpful] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!me) return;
    if (me.keepHistory)
      void dealsApi("/member/view", { deal: deal.id }).catch(() => {});
    dealsApi<{ kind: string; value: number }[]>(`/member/votes/${deal.id}`)
      .then((v) => setMine(v.find((x) => x.kind === "vote")?.value ?? 0))
      .catch(() => {});
    // The profile loads once; later changes to it do not matter here.
  }, [Boolean(me), deal.id]);
  const vote = (value: 1 | -1) =>
    withProfile(async () => {
      const next = mine === value ? 0 : value;
      const r = await dealsApi<{ votes_up: number; votes_down: number }>(
        "/member/vote",
        { deal: deal.id, kind: "vote", value: next },
      );
      setVotes({ up: r.votes_up, down: r.votes_down });
      setMine(next);
    });
  return (
    <section className="dl-section" aria-labelledby="feedback">
      <div className="dl-section-head">
        <h2 id="feedback">What members say</h2>
      </div>
      {live && (
        <div className="dl-row">
          <button
            type="button"
            className="button button-secondary"
            aria-pressed={mine === 1}
            onClick={() => void vote(1)}
          >
            <ThumbsUp size={16} aria-hidden="true" />
            Good offer ({votes.up})
          </button>
          <button
            type="button"
            className="button button-secondary"
            aria-pressed={mine === -1}
            onClick={() => void vote(-1)}
          >
            <ThumbsDown size={16} aria-hidden="true" />
            Not worth it ({votes.down})
          </button>
        </div>
      )}
      {comments.length > 0 && (
        <ul className="dl-comments">
          {comments.map((c) => (
            <li key={c.id}>
              <p>
                <strong>{c.nickname}</strong>{" "}
                <time dateTime={new Date(c.created).toISOString()}>
                  {day(c.created)}
                </time>
              </p>
              <p>{c.text}</p>
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={() =>
                  void withProfile(async () => {
                    const r = await dealsApi<{ helpful: number }>(
                      `/member/comments/${c.id}/helpful`,
                      {},
                    );
                    setHelpful((h) => ({ ...h, [c.id]: r.helpful }));
                  })
                }
              >
                Helpful ({helpful[c.id] ?? c.helpful})
              </button>
            </li>
          ))}
        </ul>
      )}
      {live ? (
        <form
          className="dl-stack dl-comment-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const text = String(new FormData(form).get("text"));
            void withProfile(async () => {
              const r = await dealsApi<{ status: string }>("/member/comment", {
                deal: deal.id,
                text,
              });
              form.reset();
              notify(
                r.status === "published"
                  ? "Comment added. It appears within a minute."
                  : "Thanks. A moderator reads it first.",
              );
            });
          }}
        >
          <label className="field">
            <span className="field-label">
              {comments.length
                ? "Add your experience"
                : "Nobody has written yet. Did you try it?"}
            </span>
            <textarea name="text" minLength={3} maxLength={800} required />
          </label>
          <button className="button button-secondary">Send comment</button>
        </form>
      ) : (
        !comments.length && (
          <p className="dl-muted">
            There are no comments, and the offer has ended.
          </p>
        )
      )}
    </section>
  );
}
