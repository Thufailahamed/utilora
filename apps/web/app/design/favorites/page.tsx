import { Favorites } from "@/components/design/hub";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import "../../gradients/gradients.css";
import "../design.css";

export const metadata = {
  title: "Saved design resources",
  description: "Design resources you saved in this browser.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/design/favorites" },
};
export default function Page() {
  return (
    <div className="content-page grad dsn">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Design", href: "/design" },
          { label: "Saved" },
        ]}
      />
      <PageHeader
        title="Saved resources"
        description="Kept in this browser only. Export the credits when your project is done."
      />
      <Favorites />
    </div>
  );
}
