import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  FOLDER_COLLECTIONS,
  folderFile,
  FOLDERS,
  folderThumb,
  folderVersions,
  similarFolders,
  type FolderIcon,
} from "@utilora/tool-registry/folders";
import { Breadcrumbs } from "@/components/ui/primitives";
import { JsonLd } from "@/components/seo/json-ld";
import { AdSlot } from "@/components/ads/ad-slot";
import { FolderStudio } from "@/components/folders/studio";
import { ApplyGuide } from "@/components/folders/guide";
import "../folders.css";

export const dynamicParams = false;
export const generateStaticParams = () => FOLDERS.map(({ id }) => ({ id }));

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const folder = FOLDERS.find((f) => f.id === id);
  if (!folder) return {};
  return {
    title: `${folder.name} folder icon for Mac and Windows`,
    description: `Free ${folder.name} folder icon. Shift the colour, add a symbol or initials, then download ICNS, ICO or a 1024 px PNG.`,
    alternates: { canonical: `/folders/${id}` },
    openGraph: { images: [folderFile(id)] },
  };
}

function Grid({ folders }: { folders: FolderIcon[] }) {
  return (
    <ul className="fold-grid">
      {folders.map((other) => (
        <li key={other.id}>
          <Link href={`/folders/${other.id}`} className="fold-card">
            <img
              src={folderThumb(other.id)}
              alt=""
              width={400}
              height={400}
              loading="lazy"
            />
            <span>{other.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const folder = FOLDERS.find((f) => f.id === id);
  if (!folder) notFound();
  const collection = FOLDER_COLLECTIONS.find(
    (c) => c.slug === folder.collection,
  )!;
  const versions = folderVersions(folder);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return (
    <div className="content-page fold">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ImageObject",
          name: `${folder.name} folder icon`,
          url: `${site}/folders/${id}`,
          contentUrl: `${site}${folderFile(id)}`,
          creator: { "@type": "Organization", name: "ZappyKit" },
        }}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Folder icons", href: "/folders" },
          { label: folder.name },
        ]}
      />
      <FolderStudio folder={folder} collection={collection.title} />
      {versions.length > 0 && (
        <section aria-labelledby="fold-versions">
          <div className="fold-head">
            <h2 id="fold-versions">Other versions</h2>
          </div>
          <Grid folders={versions} />
        </section>
      )}
      <section aria-labelledby="fold-more">
        <div className="fold-head">
          <h2 id="fold-more">Goes well with</h2>
          <Link href="/folders">All folders</Link>
        </div>
        <Grid folders={similarFolders(folder)} />
      </section>
      <ApplyGuide />
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
