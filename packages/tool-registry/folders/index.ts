import { CLASSICS } from "./classics.ts";
import { LIBRARY } from "./library.ts";

/**
 * Folder Studio catalog. Every icon is original artwork, modelled and rendered by
 * scripts/art/render-folders.py; `art` is the design id in that script.
 */
export type FolderCollection = { slug: string; title: string; blurb: string };
export type FolderIcon = {
  id: string;
  art: string;
  name: string;
  collection: string;
  /** Shared by the versions of one subject, such as “warm-mug”. */
  family?: string;
  tags: string[];
};

export const FOLDER_COLLECTIONS: FolderCollection[] = [
  { slug: "pal", title: "Pals", blurb: "Folders that look back at you." },
  {
    slug: "sweet",
    title: "Sweet things",
    blurb: "Baked, glazed and dripping.",
  },
  {
    slug: "world",
    title: "Small worlds",
    blurb: "A tiny place on every front.",
  },
  {
    slug: "nature",
    title: "Nature and weather",
    blurb: "Petals, paws and passing storms.",
  },
  {
    slug: "food",
    title: "Food and drink",
    blurb: "Breakfast through midnight snack.",
  },
  { slug: "travel", title: "Travel", blurb: "Packed and ready to go." },
  {
    slug: "media",
    title: "Music, film and games",
    blurb: "For everything you play.",
  },
  {
    slug: "desk",
    title: "Desk and workshop",
    blurb: "Built like the things you work with.",
  },
  {
    slug: "work",
    title: "Work and money",
    blurb: "Projects, invoices and big ideas.",
  },
  {
    slug: "learn",
    title: "School and science",
    blurb: "Homework never looked this good.",
  },
  {
    slug: "life",
    title: "Home and celebrations",
    blurb: "Family, health and party plans.",
  },
  {
    slug: "satin",
    title: "Satin",
    blurb: "Soft-touch colour for every project.",
  },
  {
    slug: "soft",
    title: "Soft goods",
    blurb: "Stitched, quilted and inflated.",
  },
  {
    slug: "fluff",
    title: "Fur and garden",
    blurb: "Grown one strand at a time.",
  },
  {
    slug: "glass",
    title: "Glass and jelly",
    blurb: "See what is filed inside.",
  },
  { slug: "metal", title: "Metal", blurb: "Brushed, beaten and polished." },
  { slug: "stone", title: "Stone and clay", blurb: "Heavy, in the best way." },
  { slug: "paper", title: "Paper and timber", blurb: "Desk drawer classics." },
  { slug: "print", title: "Prints", blurb: "Pattern, edge to edge." },
];

export const FOLDERS: FolderIcon[] = [
  ...CLASSICS,
  ...LIBRARY.map(([id, name, collection, family, tags]) => ({
    id,
    art: id,
    name,
    collection,
    family,
    tags: tags.split(" "),
  })),
];

export const folderFile = (id: string) => `/folders/icons/${id}.webp`;
export const folderThumb = (id: string) => `/folders/thumbs/${id}.webp`;

export function searchFolders(query: string, collection = ""): FolderIcon[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return FOLDERS.filter((folder) => {
    if (collection && folder.collection !== collection) return false;
    const title =
      FOLDER_COLLECTIONS.find((c) => c.slug === folder.collection)?.title ?? "";
    const text = [folder.name, title, ...folder.tags].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export type FolderDesign = { folder: FolderIcon; versions: number };

const FAMILY_SIZE = new Map<string, number>();
for (const { family } of FOLDERS)
  if (family) FAMILY_SIZE.set(family, (FAMILY_SIZE.get(family) ?? 0) + 1);

/** One entry per subject: the first listed version, and how many there are. */
export function folderDesigns(folders: FolderIcon[] = FOLDERS): FolderDesign[] {
  const seen = new Set<string>();
  return folders
    .filter(({ id, family = id }) => !seen.has(family) && seen.add(family))
    .map((folder) => ({
      folder,
      versions: FAMILY_SIZE.get(folder.family ?? "") ?? 1,
    }));
}

/** Other colours and finishes of the same subject. */
export const folderVersions = (folder: FolderIcon): FolderIcon[] =>
  folder.family
    ? FOLDERS.filter((f) => f.family === folder.family && f.id !== folder.id)
    : [];

/** Lead versions of other subjects, same collection first. */
export function similarFolders(folder: FolderIcon, count = 6): FolderIcon[] {
  const score = (other: FolderIcon) =>
    (other.collection === folder.collection ? 2 : 0) +
    other.tags.filter((tag) => folder.tags.includes(tag)).length;
  return folderDesigns()
    .map(({ folder: other }) => ({ other, points: score(other) }))
    .filter(
      ({ other }) =>
        other.id !== folder.id &&
        (!folder.family || other.family !== folder.family),
    )
    .sort((a, b) => b.points - a.points)
    .map(({ other }) => other)
    .slice(0, count);
}
