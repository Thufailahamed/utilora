"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Flag } from "lucide-react";
import { hasPlayApi, playApi } from "@/lib/play/api";

export function ReportButton({ slug }: { slug: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState("");

  if (!hasPlayApi)
    return (
      <Link href="/contact" className="pl-tool">
        <Flag size={16} aria-hidden />
        <span>Report</span>
      </Link>
    );
  return (
    <>
      <button
        type="button"
        className="pl-tool"
        onClick={() => {
          setStatus("");
          dialog.current?.showModal();
        }}
      >
        <Flag size={16} aria-hidden />
        <span>Report</span>
      </button>
      <dialog ref={dialog} className="pl-dialog" aria-label="Report a problem">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            try {
              await playApi("/reports", {
                slug,
                reason: form.get("reason"),
                note: form.get("note"),
              });
              setStatus("Thank you. The report was sent.");
            } catch {
              setStatus("The report could not be sent.");
            }
          }}
        >
          <h2>Report a problem</h2>
          <label>
            What is wrong?
            <select name="reason">
              <option value="broken">Game is broken</option>
              <option value="controls">Controls do not work</option>
              <option value="content">Inappropriate content</option>
              <option value="copyright">Copyright or licence concern</option>
              <option value="score">Suspicious score</option>
              <option value="other">Something else</option>
            </select>
          </label>
          <label>
            Details (no personal information)
            <textarea name="note" maxLength={1000} rows={3} />
          </label>
          <p role="status">{status}</p>
          <button type="submit" className="pl-btn pl-primary">
            Send
          </button>{" "}
          <button
            type="button"
            className="pl-btn"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </form>
      </dialog>
    </>
  );
}
