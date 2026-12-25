"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { Badge, Callout } from "@/components/ui/primitives";
import { CopyButton } from "@/components/ui/copy-button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { DealsError, dealsApi, messageFor } from "@/lib/deals/client";
import { countryName, day, plural } from "@/lib/deals/format";
import { Gate, useMember } from "./gate";
import { OfferForm } from "./offer-form";
import { useDeals } from "./provider";

interface Shop {
  slug: string;
  name: string;
  url: string | null;
  description: string;
  status: string;
  deals: number;
  saves: number;
  clicks: number;
}
interface Data {
  merchants: Shop[];
  claims: {
    id: string;
    token: string;
    status: string;
    created: number;
    name: string;
    domain: string;
  }[];
  submissions: {
    title: string;
    status: string;
    decision: string | null;
    created: number;
    merchant: string;
    slug: string | null;
  }[];
  campaigns: {
    id: string;
    placement: string;
    status: string;
    clicks: number;
    title: string | null;
  }[];
  proofPath: string;
  images: boolean;
}
interface Stats {
  days: { day: number; clicks: number }[];
  countries: { country: string; clicks: number }[];
  deals: {
    id: string;
    title: string;
    slug: string;
    state: string;
    clicks: number;
    saves: number;
    votes_up: number;
    votes_down: number;
  }[];
}

function ShopPanel({ shop, images }: { shop: Shop; images: boolean }) {
  const { withProfile } = useDeals();
  const { notify } = useToast();
  const { data, reload } = useMember<Stats>(
    `/merchant-portal/${shop.slug}/analytics`,
  );
  const [ending, setEnding] = useState<{ id: string; title: string } | null>(
    null,
  );
  const [image, setImage] = useState("");
  const close = useCallback(() => setEnding(null), []);
  const live = data?.deals.filter((d) => d.state === "published") ?? [];
  return (
    <section className="dl-section">
      <div className="dl-section-head">
        <h2>{shop.name}</h2>
        <Link href={`/deals/store/${shop.slug}`}>Public page</Link>
      </div>
      <dl className="dl-stats">
        <div>
          <dt>Live offers</dt>
          <dd>{shop.deals}</dd>
        </div>
        <div>
          <dt>Clicks, 30 days</dt>
          <dd>{shop.clicks}</dd>
        </div>
        <div>
          <dt>Saves</dt>
          <dd>{shop.saves}</dd>
        </div>
      </dl>
      {data && data.deals.length > 0 && (
        <div className="dl-table" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Offer</th>
                <th>Clicks</th>
                <th>Saves</th>
                <th>Votes</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {data.deals.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link href={`/deals/${d.slug}`}>{d.title}</Link>
                  </td>
                  <td>{d.clicks}</td>
                  <td>{d.saves}</td>
                  <td>
                    {d.votes_up} good, {d.votes_down} not
                  </td>
                  <td>
                    {d.state === "published" ? (
                      <button
                        type="button"
                        className="button button-ghost button-small"
                        onClick={() => setEnding(d)}
                      >
                        End now
                      </button>
                    ) : (
                      "Ended"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.countries.length > 0 && (
        <p className="dl-muted">
          Clicks by country:{" "}
          {data.countries
            .map(
              (c) =>
                `${c.country ? countryName(c.country) : "unknown"} ${c.clicks}`,
            )
            .join(", ")}
          .
        </p>
      )}
      <details>
        <summary>Add an offer</summary>
        <OfferForm
          merchant={shop.name}
          send={async (offer) => {
            await dealsApi(`/merchant-portal/${shop.slug}/offers`, {
              ...offer,
              image: image || undefined,
            });
            setImage("");
          }}
        >
          {images ? (
            <label className="field">
              <span className="field-label">
                Picture
                <small>
                  PNG, JPEG or WebP under 2 MB. By adding it you confirm that
                  you own it.
                </small>
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const r = await fetch(
                    `/deals-api/merchant-portal/${shop.slug}/images`,
                    {
                      method: "POST",
                      headers: {
                        "X-Rights": "owner",
                        "Content-Type": file.type,
                      },
                      body: file,
                    },
                  );
                  const answer = (await r.json().catch(() => null)) as {
                    id?: string;
                    error?: { code: string };
                  } | null;
                  if (answer?.id) {
                    setImage(answer.id);
                    notify("Picture added.");
                  } else {
                    e.target.value = "";
                    notify(
                      messageFor(new DealsError(answer?.error?.code ?? "")),
                      "error",
                    );
                  }
                }}
              />
            </label>
          ) : (
            <p className="dl-muted">
              Pictures cannot be uploaded on this site yet.
            </p>
          )}
        </OfferForm>
      </details>
      <details>
        <summary>Describe your store</summary>
        <form
          className="dl-stack"
          onSubmit={(e) => {
            e.preventDefault();
            const description = String(
              new FormData(e.currentTarget).get("description"),
            );
            void withProfile(async () => {
              await dealsApi(`/merchant-portal/${shop.slug}/profile`, {
                description,
              });
              notify("Saved.");
            });
          }}
        >
          <label className="field">
            <span className="field-label">Shown on your public page</span>
            <textarea
              name="description"
              maxLength={600}
              defaultValue={shop.description}
            />
          </label>
          <button className="button button-secondary">Save</button>
        </form>
      </details>
      {live.length > 0 && (
        <details>
          <summary>Ask for a sponsored place</summary>
          <form
            className="dl-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void withProfile(async () => {
                await dealsApi(`/merchant-portal/${shop.slug}/campaigns`, {
                  deal: f.get("deal"),
                  placement: f.get("placement"),
                  note: f.get("note"),
                });
                notify("Request sent.");
              });
            }}
          >
            <label className="field">
              <span className="field-label">Offer</span>
              <select name="deal">
                {live.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Place</span>
              <select name="placement">
                <option value="home">Deals home page</option>
                <option value="category">Category page</option>
                <option value="listing">All offers</option>
                <option value="search">Search results</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">Note</span>
              <textarea name="note" maxLength={500} />
            </label>
            <p className="dl-muted">
              This is only a request. Sponsored places are labelled, and they
              never change the score, the check label or the normal order.
            </p>
            <button className="button button-secondary">Send request</button>
          </form>
        </details>
      )}
      <ConfirmDialog
        open={Boolean(ending)}
        onClose={close}
        title="End this offer?"
        description={`“${ending?.title}” will be marked as ended at once.`}
        confirmLabel="End offer"
        onConfirm={async () => {
          await dealsApi(
            `/merchant-portal/${shop.slug}/offers/${ending!.id}/end`,
            {},
          );
          await reload();
        }}
      />
    </section>
  );
}
export function MerchantPortal() {
  const { data, error, reload } = useMember<Data>("/merchant-portal");
  const { reload: reloadMe } = useDeals();
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<unknown>) => {
    setProblem("");
    setBusy(true);
    try {
      await work();
      await Promise.all([reload(), reloadMe()]);
    } catch (e) {
      setProblem(messageFor(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Gate
      title="Merchant portal"
      intro="Claim your store, add offers and see how they do. It is free, and it cannot buy a check label or a better score."
      error={error}
      loading={!data}
      retry={() => void reload()}
    >
      {problem && (
        <p className="form-error" role="alert">
          {problem}
        </p>
      )}
      {data?.merchants.map((m) => (
        <ShopPanel key={m.slug} shop={m} images={data.images} />
      ))}
      {data?.claims
        .filter((c) => c.status === "pending")
        .map((c) => (
          <Callout key={c.id} title={`Prove that you run ${c.domain}`}>
            <p>
              Put this line in a text file at{" "}
              <code>
                https://{c.domain}
                {data.proofPath}
              </code>
              , then press Check.
            </p>
            <code className="dl-key">{c.token}</code>
            <div className="dl-row">
              <CopyButton text={c.token} label="Copy line" />
              <button
                type="button"
                className="button button-primary button-small"
                disabled={busy}
                onClick={() =>
                  void run(() =>
                    dealsApi(`/merchant-portal/claim/${c.id}/check`, {}),
                  )
                }
              >
                {busy ? "Checking the file…" : "Check"}
              </button>
            </div>
          </Callout>
        ))}
      {data && data.submissions.length > 0 && (
        <section className="dl-section">
          <h2>Sent offers</h2>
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
                    {s.merchant}
                    {s.decision ? `: ${s.decision}` : ""}
                  </small>
                </span>
                <Badge
                  tone={
                    s.status === "approved"
                      ? "success"
                      : s.status === "rejected"
                        ? "danger"
                        : "neutral"
                  }
                >
                  {s.status}
                </Badge>
                <time>{day(s.created)}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
      {data && data.campaigns.length > 0 && (
        <section className="dl-section">
          <h2>Sponsored places</h2>
          <ul className="dl-notes">
            {data.campaigns.map((c) => (
              <li key={c.id}>
                <span>
                  {c.title}
                  <small>
                    {c.placement}, {plural(c.clicks, "click")}
                  </small>
                </span>
                <Badge>{c.status}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="dl-section dl-narrow">
        <h2>
          {data?.merchants.length ? "Claim another store" : "Claim your store"}
        </h2>
        <form
          className="dl-stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run(() =>
              dealsApi("/merchant-portal/claim", {
                name: f.get("name"),
                url: f.get("url"),
              }),
            );
          }}
        >
          <label className="field">
            <span className="field-label">Store name</span>
            <input name="name" required minLength={2} maxLength={80} />
          </label>
          <label className="field">
            <span className="field-label">Website</span>
            <input
              name="url"
              type="url"
              required
              placeholder="https://"
              maxLength={300}
            />
          </label>
          <button className="button button-primary" disabled={busy}>
            Start
          </button>
        </form>
      </section>
    </Gate>
  );
}
