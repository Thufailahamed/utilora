"use client";
import { useState } from "react";
export function Feedback() {
  const [message, setMessage] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="panel"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setStatus("");
        try {
          const response = await fetch(
            new URL(
              "/api/v1/feedback",
              process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787",
            ),
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ message }),
            },
          );
          if (!response.ok) throw Error("Request failed");
          setMessage("");
          setStatus("Feedback received.");
        } catch {
          setStatus("Feedback could not be sent. Please try again later.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Send feedback</h2>
      <label>
        Message
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          maxLength={2000}
          required
        />
      </label>
      <p className="muted">
        Please avoid private documents or sensitive information.
      </p>
      <button className="primary" disabled={busy}>
        {busy ? "Sending…" : "Send feedback"}
      </button>
      <p role="status">{status}</p>
    </form>
  );
}
