import type { Metadata } from "next";
import { categories } from "@utilora/tool-registry";
import {
  PLACEMENT_IDS,
  PLACEMENT_REGISTRY,
} from "@utilora/product-infrastructure";
import { authorized, api, saveMonetizationCategoryRule } from "../../actions";
import type { AdminCategoryRules } from "../../../lib/monetization";

export const metadata: Metadata = { title: "Category-level rules" };
export const dynamic = "force-dynamic";

export default async function MonetizationCategoriesPage() {
  if (!(await authorized())) return null;
  let data: AdminCategoryRules | null = null;
  let available = true;
  try {
    data = await api<AdminCategoryRules>("monetization/category-rules");
  } catch {
    available = false;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Category-level advertising rules</h1>
          <p>
            Enable or disable ads for a registry category and cap placement
            density. Rules apply to category pages and tool pages in that
            category; immutable path exclusions still win.
          </p>
        </div>
        <span
          className={`badge ${available ? "badge-success" : "badge-warning"}`}
        >
          {available ? "Operator API connected" : "Operator API unavailable"}
        </span>
      </div>

      {!available || !data ? (
        <div className="callout callout-warning">
          <div>
            <strong>Category rules could not be loaded.</strong> No category
            rule is modified without a connected operator API.
          </div>
        </div>
      ) : (
        <div className="card-grid">
          {categories.map((category) => {
            const rule = data!.categoryRules[category.id];
            const enabled = rule?.enabled ?? true;
            const maxPlacements = rule?.maxPlacements ?? null;
            const restricted =
              rule?.allowedPlacements !== null &&
              rule?.allowedPlacements !== undefined;
            const allowed = rule?.allowedPlacements ?? [...PLACEMENT_IDS];
            return (
              <section className="panel" key={category.id}>
                <div className="panel-head">
                  <div>
                    <h2>{category.name}</h2>
                    <p>
                      <code>{category.id}</code> ·{" "}
                      {category.published
                        ? "Row: published"
                        : "Row: planned/unpublished"}
                    </p>
                  </div>
                  <span
                    className={`badge ${enabled ? "badge-success" : "badge-outline"}`}
                  >
                    {enabled ? "Ads allowed" : "Ads disabled"}
                  </span>
                </div>
                <form
                  action={saveMonetizationCategoryRule}
                  className="form-stack"
                >
                  <input type="hidden" name="categoryId" value={category.id} />
                  <label className="toolbar" style={{ margin: 0, gap: 8 }}>
                    <input
                      type="checkbox"
                      name="enabled"
                      defaultChecked={enabled}
                    />
                    Allow ads in this category
                  </label>
                  <div className="field">
                    <label htmlFor={`cat-max-${category.id}`}>
                      Maximum placements per page (blank = device default)
                    </label>
                    <input
                      id={`cat-max-${category.id}`}
                      name="maxPlacements"
                      type="number"
                      min={0}
                      max={8}
                      defaultValue={maxPlacements ?? ""}
                      placeholder="Device default"
                    />
                  </div>
                  <label className="toolbar" style={{ margin: 0, gap: 8 }}>
                    <input
                      type="checkbox"
                      name="restrictPlacements"
                      defaultChecked={restricted}
                    />
                    Restrict to selected placements
                  </label>
                  <div
                    className="toolbar"
                    style={{ margin: 0, gap: "6px 14px" }}
                  >
                    {PLACEMENT_IDS.map((placementId) => (
                      <label
                        key={placementId}
                        className="toolbar"
                        style={{ margin: 0, gap: 6, fontSize: 12.5 }}
                      >
                        <input
                          type="checkbox"
                          name="allowedPlacements"
                          value={placementId}
                          defaultChecked={allowed.includes(placementId)}
                        />
                        {PLACEMENT_REGISTRY[placementId].label}
                      </label>
                    ))}
                  </div>
                  <div>
                    <button
                      type="submit"
                      className="button button-primary button-small"
                    >
                      Save category rule
                    </button>
                  </div>
                </form>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
