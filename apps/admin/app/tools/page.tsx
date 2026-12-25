import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "../components/admin-shell";
import { ToolsExplorer } from "../components/registry-explorer";
import { registry } from "@utilora/tool-registry";

export const metadata: Metadata = { title: "Tools" };

export default function ToolsPage() {
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Platform</p>
          <h1>Tools</h1>
          <p>
            All {registry.length} published tool contracts. Select a tool to
            inspect its input/output schemas, runtime metadata, agent details
            and exposed interfaces.
          </p>
        </div>
        <Link className="button button-secondary" href="/categories">
          Browse categories
        </Link>
      </div>
      <ToolsExplorer />
    </AdminShell>
  );
}
