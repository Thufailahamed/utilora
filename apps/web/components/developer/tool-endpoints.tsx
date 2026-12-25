"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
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
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div className="dev-access-body">
        <div className="row" style={{ marginTop: 14 }}>
          <Link
            href={`/developers/tools/${tool.id}`}
            className="button button-secondary button-small"
          >
            Full contract
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <Link
            href="/developers/playground"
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
      {tools.map((tool) => (
        <ToolEndpoint key={tool.id} tool={tool} />
      ))}
    </div>
  );
}
