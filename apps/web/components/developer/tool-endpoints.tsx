"use client";

import { useState } from "react";
import Link from "next/link";
import { CodeBlock } from "@/components/ui/code-block";

type Endpoint = { id: string; name: string; description: string };
type Examples = { input: unknown; output: unknown };

const HEADING = { margin: "14px 0 6px" };

function ToolEndpoint({ tool }: { tool: Endpoint }) {
  const [examples, setExamples] = useState<Examples | "loading" | "failed">();

  async function load() {
    setExamples("loading");
    try {
      const response = await fetch(`/developers/examples/${tool.id}`);
      if (!response.ok) throw new Error(String(response.status));
      setExamples((await response.json()) as Examples);
    } catch {
      setExamples("failed");
    }
  }

  return (
    <details
      className="dev-access"
      onToggle={(event) => {
        if (event.currentTarget.open && !examples) void load();
      }}
    >
      <summary>
        <div>
          <strong>POST /api/v1/tools/{tool.id}/execute</strong>
          <span>
            {tool.name} · {tool.description}
          </span>
        </div>
        <svg
          width={18}
          height={18}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <use href="#dev-chevron" />
        </svg>
      </summary>
      <div className="dev-access-body">
        <div className="row" style={{ marginTop: 14 }}>
          <Link
            href={`/developers/tools/${tool.id}`}
            prefetch={false}
            className="button button-secondary button-small"
          >
            Full contract
            <svg
              width={14}
              height={14}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <use href="#dev-arrow" />
            </svg>
          </Link>
          <Link
            href="/developers/playground"
            prefetch={false}
            className="button button-ghost button-small"
          >
            Open playground
          </Link>
        </div>
        <div role="status">
          {examples === "loading" && <p style={HEADING}>Loading examples…</p>}
          {examples === "failed" && (
            <p style={HEADING}>
              The examples could not be loaded.{" "}
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={() => void load()}
              >
                Try again
              </button>
            </p>
          )}
        </div>
        {typeof examples === "object" && (
          <>
            <p className="eyebrow" style={HEADING}>
              Example request body
            </p>
            <CodeBlock
              code={JSON.stringify(examples.input, null, 2)}
              language="json"
              title="input.json"
            />
            <p className="eyebrow" style={HEADING}>
              Example response output
            </p>
            <CodeBlock
              code={JSON.stringify(examples.output, null, 2)}
              language="json"
              title="output.json"
            />
          </>
        )}
      </div>
    </details>
  );
}

/** Rows of the API reference; examples load when a row is opened. */
export function ToolEndpoints({ tools }: { tools: Endpoint[] }) {
  return (
    <div className="stack-sm">
      <svg style={{ display: "none" }} aria-hidden="true" width={0} height={0}>
        <symbol id="dev-chevron" viewBox="0 0 24 24">
          <path d="m6 9 6 6 6-6" />
        </symbol>
        <symbol id="dev-arrow" viewBox="0 0 24 24">
          <path d="M7 7h10v10" />
          <path d="M7 17 17 7" />
        </symbol>
      </svg>
      {tools.map((tool) => (
        <ToolEndpoint key={tool.id} tool={tool} />
      ))}
    </div>
  );
}
