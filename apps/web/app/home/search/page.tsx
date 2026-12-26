import { HomeSearchAll } from "@/components/home/hub";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import "../../gradients/gradients.css";
import "../../design/design.css";
import "../home.css";

export const metadata = {
  title: "Search ZappyKit Home",
  description: "Search houses, rooms, gardens, furniture and materials.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/home/search" },
};
export default function Page() {
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          { label: "Search" },
        ]}
      />
      <PageHeader title="Search ZappyKit Home" />
      <HomeSearchAll />
    </div>
  );
}
