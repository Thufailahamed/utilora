import "@/components/home/home.css";
import "./workspace-page.css";
import type { ReactNode } from "react";
import { WeightText } from "@/components/home/weight-text";
import {
  getWorkspaceSection,
  type WorkspaceSectionKey,
} from "@/lib/workspace-meta";
import { WorkspaceNav } from "./workspace-nav";

/** Full-width frame around every workspace page. */
export function WorkspaceFrame({ children }: { children: ReactNode }) {
  return (
    <div className="ut wk">
      <WorkspaceNav />
      {children}
    </div>
  );
}

/** The section's own render, on whatever colour is behind it. */
export function SectionArt({
  section,
  eager = false,
}: {
  section: WorkspaceSectionKey;
  eager?: boolean;
}) {
  return (
    <img
      className="wk-art"
      src={`/workspace/${section}.webp`}
      alt=""
      width={800}
      height={800}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}

/** Colour banner and content for one section. */
export function WorkspaceSection({
  section,
  children,
}: {
  section: WorkspaceSectionKey;
  children: ReactNode;
}) {
  const { label, description } = getWorkspaceSection(section)!;
  return (
    <div className="wk-page" data-section={section}>
      <header className="wk-banner">
        <div>
          <h1>
            <WeightText>{label}</WeightText>
          </h1>
          <p>{description}</p>
        </div>
        <SectionArt section={section} eager />
      </header>
      <div className="wk-body">{children}</div>
    </div>
  );
}
