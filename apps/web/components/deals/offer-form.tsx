"use client";
import { useState } from "react";
import { CATEGORIES, COUNTRIES, TYPES } from "@utilora/deals-engine/catalog";
import { messageFor } from "@/lib/deals/client";
import { HumanCheck } from "./human";

const tri = (v: FormDataEntryValue | null) =>
  v === "yes" ? true : v === "no" ? false : undefined;
/** Shared by members and merchants. Unknown stays unknown: nothing is preselected. */
export function OfferForm({
  merchant,
  send,
  human = false,
  children,
}: {
  merchant?: string;
  send(offer: Record<string, unknown>): Promise<void>;
  human?: boolean;
  children?: React.ReactNode;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (done)
    return (
      <div className="dl-stack" role="status">
        <p>
          <strong>Sent.</strong> A moderator checks every offer before it is
          listed. The result appears in your profile.
        </p>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => setDone(false)}
        >
          Send another
        </button>
      </div>
    );
  return (
    <form
      className="dl-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const text = (k: string) => String(f.get(k) ?? "").trim() || undefined;
        const countries = f.getAll("countries").map(String);
        if ((text("price") || text("original")) && !text("currency"))
          return setError("Choose the currency of the price.");
        setBusy(true);
        setError("");
        try {
          await send({
            title: text("title"),
            url: text("url"),
            merchant: merchant ?? text("merchant"),
            summary: text("summary"),
            type: text("type"),
            category: text("category"),
            price: text("price"),
            original: text("original"),
            currency: text("currency"),
            coupon: text("coupon"),
            expires: text("expires"),
            countries: countries.length ? countries : undefined,
            cardRequired: tri(f.get("cardRequired")),
            subscriptionRequired: tri(f.get("subscriptionRequired")),
            student: f.has("student") || undefined,
            startup: f.has("startup") || undefined,
            eligibility: text("eligibility"),
            redemption: text("redemption"),
            terms: text("terms"),
            token: text("cf-turnstile-response"),
          });
          setDone(true);
        } catch (err) {
          setError(messageFor(err));
        }
        setBusy(false);
      }}
    >
      <div className="form-grid">
        <label className="field field-span">
          <span className="field-label">Address of the offer</span>
          <input
            name="url"
            type="url"
            required
            placeholder="https://"
            maxLength={1000}
          />
        </label>
        <label className="field field-span">
          <span className="field-label">Title</span>
          <input name="title" required minLength={5} maxLength={160} />
        </label>
        {!merchant && (
          <label className="field">
            <span className="field-label">Store or maker</span>
            <input name="merchant" required minLength={2} maxLength={80} />
          </label>
        )}
        <label className="field">
          <span className="field-label">Offer type</span>
          <select name="type" required defaultValue="">
            <option value="" disabled>
              Choose
            </option>
            {TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Category</span>
          <select name="category" required defaultValue="">
            <option value="" disabled>
              Choose
            </option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field field-span">
          <span className="field-label">What is the offer?</span>
          <textarea name="summary" required minLength={10} maxLength={800} />
        </label>
        <label className="field">
          <span className="field-label">Price now</span>
          <input
            name="price"
            inputMode="decimal"
            pattern="\d{1,9}(\.\d{1,2})?"
            title="A number such as 19.99"
          />
        </label>
        <label className="field">
          <span className="field-label">Usual price</span>
          <input
            name="original"
            inputMode="decimal"
            pattern="\d{1,9}(\.\d{1,2})?"
            title="A number such as 19.99"
          />
        </label>
        <label className="field">
          <span className="field-label">Currency</span>
          <select name="currency" defaultValue="">
            <option value="">Not stated</option>
            {[...new Set(COUNTRIES.map((c) => c[2]))].sort().map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Code</span>
          <input name="coupon" maxLength={40} autoComplete="off" />
        </label>
        <label className="field">
          <span className="field-label">Last day</span>
          <input name="expires" type="date" />
        </label>
        <label className="field">
          <span className="field-label">Payment card</span>
          <select name="cardRequired" defaultValue="">
            <option value="">Not stated</option>
            <option value="yes">Needed</option>
            <option value="no">Not needed</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">Subscription</span>
          <select name="subscriptionRequired" defaultValue="">
            <option value="">Not stated</option>
            <option value="yes">Needed</option>
            <option value="no">Not needed</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">Who can use it</span>
          <input name="eligibility" maxLength={400} />
        </label>
        <fieldset className="dl-flags">
          <legend>Only for</legend>
          <label>
            <input type="checkbox" name="student" />
            <span>Students</span>
          </label>
          <label>
            <input type="checkbox" name="startup" />
            <span>Startups</span>
          </label>
        </fieldset>
        <details className="field-span">
          <summary>Countries, steps and terms</summary>
          <div className="dl-stack">
            <label className="field">
              <span className="field-label">
                Countries<small>Leave empty when the page does not say.</small>
              </span>
              <select name="countries" multiple size={6}>
                {COUNTRIES.map(([c, n]) => (
                  <option key={c} value={c}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">How to get it</span>
              <textarea name="redemption" maxLength={1000} />
            </label>
            <label className="field">
              <span className="field-label">Terms</span>
              <textarea name="terms" maxLength={800} />
            </label>
          </div>
        </details>
      </div>
      {children}
      {human && <HumanCheck />}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button button-primary" disabled={busy}>
        Send for review
      </button>
    </form>
  );
}
