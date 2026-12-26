import type { Metadata } from "next";
import { Browse } from "@/components/play/browse";
import { cards, categories } from "@/lib/play/games";

export const metadata: Metadata = {
  title: "All games",
  description:
    "Browse and filter every game on ZappyKit Play by category, difficulty and play style.",
  alternates: { canonical: "/play/games" },
};

export default function GamesPage() {
  return (
    <>
      <h1>All games</h1>
      <Browse
        all={cards}
        categories={categories.map(({ id, name }) => ({ id, name }))}
      />
    </>
  );
}
