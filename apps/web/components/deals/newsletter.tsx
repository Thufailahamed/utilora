"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Callout } from "@/components/ui/primitives";
import { dealsApi, messageFor } from "@/lib/deals/client";
import type { Config } from "@/lib/deals/types";
import { HumanCheck } from "./human";

export function Newsletter() {
  const query = useSearchParams();
  const action = query.get("confirm")
    ? "confirm"
    : query.get("unsubscribe")
      ? "unsubscribe"
      : null;
  const token = action && query.get(action);
  const [email, setEmail] = useState<boolean | null>(null);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    dealsApi<Config>("/config")
      .then((c) => setEmail(c.email))
      .catch(() => setEmail(false));
  }, []);
  const run = async (work: () => Promise<string>) => {
    setError("");
    try {
      setDone(await work());
    } catch (e) {
      setError(messageFor(e));
    }
  };
  if (done)
    return (
      <Callout tone="accent" title={done}>
        You can close this page.
      </Callout>
    );
  // A button, not an automatic call: mail scanners open every link.
  if (action && token)
    return (
      <div className="dl-stack">
        <p>
          {action === "confirm"
            ? "Press the button to start the newsletter."
            : "Press the button to stop the newsletter and delete your address."}
        </p>
        <button
          type="button"
          className="button button-primary"
          onClick={() =>
            void run(async () => {
              await dealsApi(`/newsletter/${action}`, { token });
              return action === "confirm"
                ? "You are on the list."
                : "Your address is deleted.";
            })
          }
        >
          {action === "confirm" ? "Confirm" : "Unsubscribe"}
        </button>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  if (email === null) return <p role="status">Checking…</p>;
  if (!email)
    return (
      <Callout title="Email is not set up yet">
        The newsletter cannot be sent from this site at the moment. The{" "}
        <a className="dl-link" href="/deals/feed.xml">
          RSS feed
        </a>{" "}
        has the same offers, and alerts inside ZappyKit already work.
      </Callout>
    );
  return (
    <form
      className="dl-stack"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void run(async () => {
          await dealsApi("/newsletter", {
            email: f.get("email"),
            frequency: f.get("frequency"),
            token: f.get("cf-turnstile-response") ?? undefined,
          });
          return "Check your inbox and confirm the address.";
        });
      }}
    >
      <label className="field">
        <span className="field-label">Email address</span>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          maxLength={200}
        />
      </label>
      <label className="field">
        <span className="field-label">How often</span>
        <select name="frequency" defaultValue="weekly">
          <option value="weekly">Once a week</option>
          <option value="daily">Every day</option>
        </select>
      </label>
      <HumanCheck />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button button-primary">Sign up</button>
      <p className="dl-muted">
        We use the address for this newsletter only. Every message has an
        unsubscribe link that deletes it.
      </p>
    </form>
  );
}
