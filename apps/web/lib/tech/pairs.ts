// Comparisons that we suggest and list in the sitemap. Chosen by hand because
// they are neighbours in one generation or successive generations.
import { compareSlug } from "@utilora/tech-engine/compare";

const PAIRS: [string, string, string][] = [
  ["gpus", "nvidia-geforce-rtx-5070", "amd-radeon-rx-9070"],
  ["gpus", "nvidia-geforce-rtx-5070-ti", "amd-radeon-rx-9070-xt"],
  ["gpus", "nvidia-geforce-rtx-5080", "nvidia-geforce-rtx-5090"],
  [
    "gpus",
    "nvidia-geforce-rtx-5060-ti-8-gb",
    "nvidia-geforce-rtx-5060-ti-16-gb",
  ],
  ["gpus", "nvidia-geforce-rtx-5060", "amd-radeon-rx-9060-xt-8-gb"],
  ["cpus", "amd-ryzen-7-9800x3d", "amd-ryzen-7-7800x3d"],
  ["cpus", "amd-ryzen-9-9950x3d", "intel-core-ultra-9-285k"],
  ["cpus", "amd-ryzen-7-9700x", "intel-core-ultra-7-265k"],
  ["cpus", "amd-ryzen-5-9600x", "intel-core-ultra-5-245k"],
  ["cpus", "amd-ryzen-9-9950x", "intel-core-i9-14900k"],
  ["smartphones", "google-pixel-10", "google-pixel-9"],
  ["smartphones", "google-pixel-10-pro", "google-pixel-10-pro-xl"],
  ["smartphones", "google-pixel-10a", "google-pixel-9a"],
  ["smartphones", "samsung-galaxy-s23", "samsung-galaxy-s23-ultra"],
  ["cameras", "canon-eos-r6-mark-iii", "canon-eos-r6-mark-ii"],
  ["cameras", "fujifilm-x-t6", "fujifilm-x-t5"],
];
export const pairs = PAIRS.map(([category, a, b]) => ({
  category,
  a,
  b,
  href: `/tech/compare/${compareSlug([a, b])}`,
}));
