import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { WeightText } from "@/components/home/weight-text";
import { WorkspaceOverview } from "@/components/workspace/workspace-overview";
import { getWorkspaceSection } from "@/lib/workspace-meta";

export const metadata: Metadata = {
  title: "Workspace overview",
  description: "Your local-first ZappyKit workspace overview.",
  robots: { index: false, follow: false },
};

const alsoHere = [
  {
    href: "/discover/favorites",
    title: "Discover",
    text: "Saved websites, personal collections and recently viewed resources",
  },
  {
    href: "/templates",
    title: "Template drafts",
    text: "Drafts and favorites from the template editor",
  },
  {
    href: "/opensource/favorites",
    title: "Repositories",
    text: "Open source projects you saved or follow",
  },
  {
    href: "/workspace/settings",
    title: "Privacy and data",
    text: "See what is stored here, and clear any of it",
  },
  {
    href: "/account",
    title: "Account status",
    text: "Accounts and cloud sync are not set up",
  },
];

export default function WorkspacePage() {
  return (
    <>
      <header className="wk-hero">
        <h1>
          <WeightText rest={540}>Your workspace.</WeightText>{" "}
          <WeightText rest={540}>On this device.</WeightText>
        </h1>
        <p>{getWorkspaceSection("overview")!.description}</p>
        <div className="wk-hero-actions">
          <Link href="/tools" className="button button-primary">
            Browse tools
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <Link href="/workspace/settings" className="button button-secondary">
            Settings
          </Link>
        </div>
      </header>
      <WorkspaceOverview />
      <section className="wk-also" aria-labelledby="wk-also-title">
        <div>
          <h2 id="wk-also-title">It stays in this browser.</h2>
          <p>
            Nothing in your workspace is sent to a server. Clearing your browser
            data removes it.
          </p>
        </div>
        <ul>
          {alsoHere.map(({ href, title, text }) => (
            <li key={href}>
              <Link href={href}>
                <strong>{title}</strong>
                <span>{text}</span>
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
