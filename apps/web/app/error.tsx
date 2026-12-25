"use client";

import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  void error;
  return (
    <div className="content-page">
      <div className="error-state" style={{ marginTop: 28, padding: 24 }}>
        <TriangleAlert size={24} aria-hidden="true" />
        <div>
          <p className="eyebrow">Something went wrong</p>
          <h1 style={{ fontSize: "clamp(30px, 4vw, 44px)", marginTop: 4 }}>
            This page could not load.
          </h1>
          <p style={{ maxWidth: "62ch" }}>
            Your local workspace data is safe. Try loading the page again, or
            return to the tools directory. If the problem continues, send
            feedback without including sensitive information.
          </p>
          <div
            className="empty-state-actions"
            style={{ justifyContent: "flex-start" }}
          >
            <button
              type="button"
              className="button button-primary"
              onClick={reset}
            >
              <RotateCcw size={16} aria-hidden="true" />
              Try again
            </button>
            <Link href="/tools" className="button button-secondary">
              Browse tools
            </Link>
            <Link href="/" className="button button-ghost">
              Go home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
