import { catalogTools } from "@utilora/tool-registry/catalog";
import { categoryHref, publishedCategoryGroups } from "@/lib/catalog";

export type HomeCategory = {
  id: string;
  name: string;
  href: string;
  count: number;
  line: string;
  tools: string[];
  /** Base names of stills in public/home, first one on the wheel. */
  art: string[];
  clip?: string;
};

/** Categories with a looping render, and the still it starts from. */
const CLIPS: Record<string, string> = {
  image: "image-b",
  pdf: "pdf-a",
  calculators: "calculators-a",
  generators: "generators-b",
  daily: "daily-a",
  audio: "audio-a",
};
/** Wheel order: neighbours differ in colour. */
const WHEEL: Record<string, string> = {
  image: "Convert, compress and edit pictures.",
  pdf: "Merge, split, reorder and sign pages.",
  calculators: "Maths, science and engineering, step by step.",
  text: "Count, compare and clean up writing.",
  audio: "Trim, clean up and inspect sound.",
  finance: "Loans, savings and tax, worked out.",
  generators: "QR codes, test data and documents.",
  files: "Look inside, check and pack files.",
  daily: "Timers, dates, plans and lists.",
  developer: "Format, encode, hash and test.",
  video: "Plan cuts, sizes and GIFs.",
  converters: "Any unit to any other.",
};

export function homeCategories(): HomeCategory[] {
  const order = Object.keys(WHEEL);
  const place = (id: string) =>
    order.includes(id) ? order.indexOf(id) : order.length;
  return publishedCategoryGroups()
    .filter((category) => category.toolCount > 0)
    .sort((a, b) => place(a.id) - place(b.id))
    .map((category) => {
      const clip = CLIPS[category.id];
      const shots = ["a1", "b1", "a2", "b2"].map(
        (shot) => `${category.id}-${shot}`,
      );
      const first = clip ? `${clip}1` : shots[0]!;
      return {
        id: category.id,
        name: category.name,
        href: categoryHref(category),
        count: category.toolCount,
        line: WHEEL[category.id] ?? category.description,
        tools: catalogTools
          .filter((tool) => tool.category === category.id)
          .slice(0, 3)
          .map((tool) => tool.name),
        art: order.includes(category.id)
          ? [first, ...shots.filter((shot) => shot !== first)]
          : [],
        clip,
      };
    });
}
