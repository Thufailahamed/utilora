import { HomeCompare } from "@/components/home/compare";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import "../../gradients/gradients.css";
import "../../design/design.css";
import "../home.css";

export const metadata = {
  title: "Compare home ideas",
  description:
    "Put up to four houses, rooms, pieces or materials side by side.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/home/compare" },
};
export default function Page() {
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          { label: "Compare" },
        ]}
      />
      <PageHeader
        title="Compare side by side"
        description="Up to four entries. Only values that a source states are shown."
      />
      <HomeCompare />
    </div>
  );
}
