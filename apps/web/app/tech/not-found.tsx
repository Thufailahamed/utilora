import Link from "next/link";
import { TechSearch } from "@/components/tech/search-box";

export default function TechMissing() {
  return (
    <div className="tc-empty">
      <h1>We do not have that page</h1>
      <p>
        The product may be missing from our open sources, or the address may be
        wrong. Search for its name.
      </p>
      <TechSearch label="Search products" big />
      <div className="tc-actions">
        <Link className="tc-action" href="/tech">
          All categories
        </Link>
        <Link className="tc-action" href="/tech/brands">
          All brands
        </Link>
      </div>
    </div>
  );
}
