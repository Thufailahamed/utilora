"use client";

import { range } from "@/lib/pdf-pages";
import { PageImage } from "./page-image";
import type { PdfDoc } from "./use-pdf-docs";

export type PageChange = { page: number; tone: "same" | "changed" | "only" };

/** The two documents side by side, page against page. */
export function Compare({
  docs,
  changes,
}: {
  docs: PdfDoc[];
  changes?: Map<number, string>;
}) {
  const [a, b] = docs;
  const most = Math.max(a?.pages ?? 0, b?.pages ?? 0);
  return (
    <>
      <div className="pt-pair-head">
        {[a, b].map((doc, index) => (
          <span key={index} title={doc?.name}>
            {index === 0 ? "Original" : "New version"}
            <b>{doc?.name ?? "Add a second PDF"}</b>
          </span>
        ))}
      </div>
      <div
        className="pt-scroll"
        tabIndex={0}
        role="region"
        aria-label="Both documents"
      >
        <ol className="pt-pairs" aria-label="Pages side by side">
          {range(1, most).map((page) => {
            const change = changes?.get(page);
            return (
              <li key={page} data-changed={change ? "" : undefined}>
                <h2>
                  Page {page}
                  {changes && <span>{change ?? "Same"}</span>}
                </h2>
                {[a, b].map((doc, index) =>
                  doc && page <= doc.pages ? (
                    <PageImage key={index} doc={doc} page={page} width={720} />
                  ) : (
                    <span key={index} className="pt-missing">
                      {doc ? "No such page" : ""}
                    </span>
                  ),
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
