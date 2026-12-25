import { notFound } from "next/navigation";
import { techCategory } from "@utilora/tech-engine/categories";

/** Checked here, above the loading state, so an unknown address answers 404. */
export default async function CategoryLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ category: string }>;
}) {
  if (!techCategory((await params).category)) notFound();
  return children;
}
