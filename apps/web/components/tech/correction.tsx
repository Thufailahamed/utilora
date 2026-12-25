"use client";
import { useState } from "react";
import { HumanCheck } from "@/components/deals/human";
import { techApi, techMessage } from "@/lib/tech/store";

export function CorrectionForm({
  product,
  fields,
}: {
  product: string;
  fields: { key: string; label: string }[];
}) {
  const [say, setSay] = useState("");
  return (
    <details className="tc-report">
      <summary>Report a wrong value</summary>
      <form
        className="tc-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const d = new FormData(form);
          const text = (k: string) =>
            String(d.get(k) ?? "").trim() || undefined;
          setSay("Sending…");
          try {
            await techApi("/corrections", {
              product,
              field: text("field"),
              value: text("value"),
              source: text("source"),
              note: text("note"),
              token: text("cf-turnstile-response"),
            });
            form.reset();
            setSay(
              "Thank you. A person checks the source before anything changes.",
            );
          } catch (err) {
            setSay(techMessage(err));
          }
        }}
      >
        <div className="tc-pair">
          <label>
            Field
            <select name="field" required>
              {fields.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Correct value
            <input name="value" required maxLength={300} />
          </label>
        </div>
        <label>
          Page that proves it
          <input
            name="source"
            type="url"
            placeholder="https://"
            maxLength={600}
          />
          <small>The maker&apos;s own page is best.</small>
        </label>
        <label>
          Note
          <textarea name="note" rows={3} maxLength={600} />
        </label>
        <HumanCheck />
        <button className="grad-cta">Send correction</button>
        <p role="status">{say}</p>
      </form>
    </details>
  );
}
