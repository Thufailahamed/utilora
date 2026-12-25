import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Grid } from "@/components/play/game-card";
import { cards, categories } from "@/lib/play/games";

export const dynamicParams = false;
export const generateStaticParams = () =>
  categories.map((c) => ({ slug: c.id }));
type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  return categories.find((c) => c.id === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await find(params);
  return c
    ? {
        title: `${c.name} games`,
        description: c.blurb,
        alternates: { canonical: `/play/category/${c.id}` },
      }
    : {};
}

export default async function CategoryPage({ params }: Props) {
  const c = await find(params);
  if (!c) notFound();
  return (
    <>
      <h1>{c.name} games</h1>
      <p className="pl-muted pl-lead">{c.blurb}</p>
      <Grid games={cards.filter((g) => g.category === c.id)} />
    </>
  );
}
