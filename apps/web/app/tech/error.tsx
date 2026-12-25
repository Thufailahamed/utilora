"use client";
import Link from "next/link";

export default function TechFailure({ reset }: { reset: () => void }) {
  return (
    <div className="tc-empty" role="alert">
      <h1>This page did not load</h1>
      <p>
        Something went wrong while reading the catalogue. Your saved products
        are safe in this browser.
      </p>
      <div className="tc-actions">
        <button type="button" className="grad-cta" onClick={reset}>
          Try again
        </button>
        <Link className="tc-action" href="/tech">
          Back to Tech
        </Link>
      </div>
    </div>
  );
}
