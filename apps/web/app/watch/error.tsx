"use client";

import Link from "next/link";

export default function WatchError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#151619] p-10 text-center space-y-4">
      <h1 className="text-2xl font-bold text-white">Something went wrong</h1>
      <p className="text-sm text-[#acadb1]">
        {error.message || "Unexpected rendering error."}
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <button type="button" onClick={reset} className="uw-btn uw-btn-primary">
          Try again
        </button>
        <Link href="/watch" className="uw-btn uw-btn-ghost">
          Back to Home
        </Link>
      </div>
    </div>
  );
}
