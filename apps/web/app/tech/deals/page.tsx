import Link from "next/link";
import {
  TECH_CATEGORIES,
  techCategory,
  type Params,
} from "@utilora/tech-engine";
import { OfferTable } from "@/components/tech/offer-table";
import { Breadcrumbs } from "@/components/ui/primitives";
import { productsBySlug } from "@/lib/tech/data";
import { techOffers, techSettings } from "@/lib/tech/remote";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<Params> };
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
// Stays out of search engines while no shop has allowed its prices here.
export const metadata = techMeta({
  title: "Tech prices",
  description:
    "Current prices for electronics from shops that allow us to show them, with the date of checking and the 30-day average.",
  path: "/tech/deals",
  index: false,
});
export default async function TechDealsPage({ searchParams }: Props) {
  const q = await searchParams;
  const settings = await techSettings();
  const country =
    settings?.countries.find((c) => c.code === one(q.country))?.code ?? "US";
  const category = techCategory(one(q.category))?.slug ?? "";
  const condition = ["new", "refurbished", "used"].includes(one(q.condition))
    ? one(q.condition)
    : "";
  const drops = one(q.drops) === "1";
  const data = await techOffers({
    country,
    ...(category && { category }),
    ...(condition && { condition }),
    ...(drops && { drops: "1" }),
  });
  const names = data
    ? Object.fromEntries(
        (
          await productsBySlug([...new Set(data.offers.map((o) => o.product))])
        ).map((p) => [p.slug, p.name]),
      )
    : {};
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Prices" }]}
      />
      <header className="tc-head">
        <h1>Tech prices</h1>
        <p className="tc-lead">
          Prices from shops that gave permission. A price counts as a drop only
          against at least 14 recorded days.
        </p>
        <PhotoFan
          photos={coversOf("headphones", "monitors", "mice", "laptops")}
        />
      </header>
      {settings && (
        <form className="tc-bar">
          <label>
            Country{" "}
            <select name="country" defaultValue={country}>
              {settings.countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Kind{" "}
            <select name="category" defaultValue={category}>
              <option value="">Everything</option>
              {TECH_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Condition{" "}
            <select name="condition" defaultValue={condition}>
              <option value="">Any</option>
              <option value="new">New</option>
              <option value="refurbished">Refurbished</option>
              <option value="used">Used</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              name="drops"
              value="1"
              defaultChecked={drops}
            />{" "}
            Drops only
          </label>
          <button>Show</button>
        </form>
      )}
      {data?.offers.length ? (
        <OfferTable offers={data.offers} names={names} />
      ) : (
        <div className="tc-empty">
          <h2>
            {data
              ? "No prices to show yet"
              : "Prices cannot be loaded right now"}
          </h2>
          <p>
            {data
              ? "No approved shop sends us prices for this choice. You can set a price alert on any product page, and we check it when a shop joins."
              : "The rest of Tech does not depend on them. Try again in a moment."}
          </p>
          <div className="tc-actions">
            <Link className="grad-cta" href="/deals/category/electronics">
              Tech offers in Deals
            </Link>
            <Link className="tc-action" href="/tech/finder">
              Find a product
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
