import {
  FOLDER_COLLECTIONS,
  folderDesigns,
  FOLDERS,
} from "@utilora/tool-registry/folders";
import { Breadcrumbs } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { FolderShelf } from "@/components/folders/shelf";
import { FolderGallery } from "@/components/folders/gallery";
import { ApplyGuide } from "@/components/folders/guide";
import { JsonLd } from "@/components/seo/json-ld";
import { DesignSky, DesignTiles } from "@/components/design/home-motion";
import "./folders.css";
import "../design/home.css";
import "./home.css";

const designs = folderDesigns();

export const metadata = {
  title: `${FOLDERS.length.toLocaleString("en")} free folder icons for Mac and Windows`,
  description: `${designs.length} original 3D folder designs you can recolour, stamp with a symbol and download as ICNS, ICO or PNG. Free, with no account.`,
  alternates: { canonical: "/folders" },
  openGraph: { images: ["/folders/cover.jpg"] },
};

export default function Page() {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return (
    <div className="content-page fold fold-home dsn-home">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Folder Studio",
          url: `${site}/folders`,
          image: `${site}/folders/cover.jpg`,
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: designs.length,
            itemListElement: designs.slice(0, 100).map(({ folder }, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: folder.name,
              url: `${site}/folders/${folder.id}`,
            })),
          },
        }}
      />
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Folder icons" }]}
      />
      <FolderShelf designs={designs.length} />
      <DesignSky control={false} />
      <FolderGallery collections={FOLDER_COLLECTIONS} />
      <ApplyGuide />
      <AdSlot placement="category_below_content" pageType="directory" />
      <DesignTiles />
    </div>
  );
}
