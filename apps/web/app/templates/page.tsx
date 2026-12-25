import officialForms from "@utilora/tool-registry/official-forms";
import { communityTemplates } from "@utilora/tool-registry/community-templates";
import { templateCatalog } from "@utilora/tool-registry/templates-catalog";
import { AdSlot } from "@/components/ads/ad-slot";
import { Library } from "@/components/templates/library";
import { Breadcrumbs } from "@/components/ui/primitives";
import { DesignSky, DesignTiles } from "@/components/design/home-motion";
import "./gallery.css";
import "../design/home.css";
import "./home.css";

const total = communityTemplates.length + templateCatalog.length;

export const metadata = {
  title: "Free templates for resumes, slides, websites and diagrams",
  description: `Browse ${total.toLocaleString("en")} free, openly licensed templates: resumes, presentations, invoices, websites, diagrams, papers and books. No account required.`,
  alternates: { canonical: "/templates" },
};

export default function Templates() {
  return (
    <div className="content-page tg tg-home dsn-home">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Templates" }]}
      />
      <Library formCount={officialForms.length} />
      <DesignSky control={false} />
      <DesignTiles />
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
