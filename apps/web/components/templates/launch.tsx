"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { Design } from "@utilora/tool-registry/templates";
const Editor = dynamic(() => import("./editor"), {
  ssr: false,
  loading: () => <p role="status">Loading editor…</p>,
});
export function Launch({ design }: { design: Design }) {
  const [open, set] = useState(false);
  return (
    <>
      <button className="button button-primary" onClick={() => set(true)}>
        Edit template
      </button>
      {open && <Editor design={design} close={() => set(false)} />}
    </>
  );
}
