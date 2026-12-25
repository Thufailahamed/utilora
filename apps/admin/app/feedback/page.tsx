import type { Metadata } from "next";
import { AdminShell } from "../components/admin-shell";
import { FeedbackPanel } from "../components/feedback-panel";
import { api, authorized } from "../actions";

export const metadata: Metadata = { title: "Feedback" };
export const dynamic = "force-dynamic";

type FeedbackRow = {
  id: string;
  message: string;
  created_at: number;
  reviewed_at: number | null;
};

export default async function FeedbackPage() {
  if (!(await authorized())) {
    return (
      <AdminShell>
        <div />
      </AdminShell>
    );
  }
  let feedback: FeedbackRow[] = [];
  let available = true;
  try {
    feedback = await api<FeedbackRow[]>("feedback");
  } catch {
    available = false;
  }
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Users</p>
          <h1>Feedback</h1>
          <p>
            Messages submitted through the public feedback form and stored in
            the configured API database. Marking a message reviewed records a
            timestamp.
          </p>
        </div>
        <span
          className={`badge ${available ? "badge-success" : "badge-warning"}`}
        >
          {available ? "Operator API connected" : "Operator API unavailable"}
        </span>
      </div>
      {available ? (
        <FeedbackPanel items={feedback} />
      ) : (
        <div className="callout callout-warning">
          <div>
            <strong>Operational API unavailable.</strong> Feedback could not be
            loaded from the configured API. No placeholder messages are shown.
          </div>
        </div>
      )}
    </AdminShell>
  );
}
