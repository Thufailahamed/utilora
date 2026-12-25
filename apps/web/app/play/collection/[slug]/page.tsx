import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Grid } from "@/components/play/game-card";
import { cards, collections } from "@/lib/play/games";

export const dynamicParams = false;
export const generateStaticParams = () =>
  collections.map((c) => ({ slug: c.slug }));
type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  return collections.find((c) => c.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await find(params);
  return c
    ? {
        title: c.name,
        description: c.blurb,
        alternates: { canonical: `/play/collection/${c.slug}` },
      }
    : {};
}

export default async function CollectionPage({ params }: Props) {
  const c = await find(params);
  if (!c) notFound();
  return (
    <>
      <h1>{c.name}</h1>
      <p className="pl-muted pl-lead">{c.blurb}</p>
      {c.slug === "two-player" && (
        <p className="pl-announce">
          Online games connect the two browsers directly by invite link, so the
          other player can learn your IP address. Only invite people you know.{" "}
          <Link href="/play/policies">More</Link>
        </p>
      )}
      <Grid
        games={cards
          .filter(c.match)
          .sort(
            (a, b) =>
              Number(Boolean(b.capabilities.online)) -
              Number(Boolean(a.capabilities.online)),
          )}
      />
    </>
  );
}
