import { SearchAll } from "@/components/design/hub";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import "../../gradients/gradients.css";
import "../design.css";

export const metadata = {
  title: "Search design resources",
  description: "Search every design category at once.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/design/search" },
};
export default function Page() {
  return (
    <div className="content-page grad dsn">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Design", href: "/design" },
          { label: "Search" },
        ]}
      />
      <PageHeader title="Search design resources" />
      <SearchAll />
    </div>
  );
}
