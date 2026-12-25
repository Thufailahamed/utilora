import { Library } from "@/components/tech/library";
import { Breadcrumbs } from "@/components/ui/primitives";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

export const metadata = techMeta({
  title: "Saved products and my devices",
  description: "Your saved products, devices, builds and price alerts.",
  path: "/tech/saved",
  index: false,
});
export default function SavedPage() {
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Saved" }]}
      />
      <header className="tc-head">
        <h1>Saved</h1>
        <p className="tc-lead">
          These lists stay in this browser unless you copy them to a profile.
        </p>
        <PhotoFan
          photos={coversOf("laptops", "cameras", "keyboards", "headphones")}
        />
      </header>
      <Library />
    </>
  );
}
