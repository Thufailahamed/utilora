import type { Metadata } from "next";
import { AdminShell } from "../components/admin-shell";
import { CategoriesExplorer } from "../components/registry-explorer";
import { categories } from "@utilora/tool-registry";

export const metadata: Metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Platform</p>
          <h1>Categories</h1>
          <p>
            The canonical category registry defines {categories.length}{" "}
            definitions including internal surfaces. Product categories are
            grouped for navigation and never duplicated in a separate config.
          </p>
        </div>
        <span className="badge badge-accent">Registry source of truth</span>
      </div>
      <CategoriesExplorer />
    </AdminShell>
  );
}
