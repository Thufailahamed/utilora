import Link from "next/link";
import { Compass, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="content-page">
      <div className="empty-state" style={{ marginTop: 24 }}>
        <span className="eyebrow">404 · Page unavailable</span>
        <h1 style={{ fontSize: "clamp(36px, 5vw, 56px)", marginTop: 6 }}>
          This page is not part of the toolkit.
        </h1>
        <p>
          The link may be outdated, the division may not be published yet, or
          the tool may have moved. Published tools and live categories are
          always available from the directory.
        </p>
        <div className="empty-state-actions">
          <Link href="/tools" className="button button-primary">
            <Search size={16} aria-hidden="true" />
            Browse all tools
          </Link>
          <Link href="/explore" className="button button-secondary">
            <Compass size={16} aria-hidden="true" />
            Explore divisions
          </Link>
          <Link href="/" className="button button-ghost">
            Back home
          </Link>
        </div>
        <p className="muted small" style={{ marginTop: 16 }}>
          Looking for a developer page? Try the{" "}
          <Link href="/developers" style={{ textDecoration: "underline" }}>
            developer portal
          </Link>{" "}
          or the{" "}
          <Link href="/agents" style={{ textDecoration: "underline" }}>
            Agent Hub
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
