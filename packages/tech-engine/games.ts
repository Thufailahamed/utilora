// Requirements copied from the makers' own support pages. Chips are written as
// published. `bench` holds the names we use to look up a measured result.
import type { Need } from "./requirements.ts";

export type Chip = { text: string; bench?: string; maker?: string };
export type Tier = {
  name: string;
  target?: string;
  cpu: Chip[];
  gpu: Chip[];
  vram?: number;
  ram?: number;
  disk?: number;
  ssd?: boolean;
  os: string[];
};
export type Game = {
  slug: string;
  name: string;
  maker: string;
  source: string;
  checked: string;
  tiers: Tier[];
  note?: string;
};

const W10 = ["Windows 10", "Windows 11"];
const nv = (text: string, bench?: string): Chip => ({
  text,
  maker: "NVIDIA",
  ...(bench && { bench }),
});
const amd = (text: string, bench?: string): Chip => ({
  text,
  maker: "AMD",
  ...(bench && { bench }),
});
const intel = (text: string, bench?: string): Chip => ({
  text,
  maker: "Intel",
  ...(bench && { bench }),
});
const CDPR =
  "https://support.cdprojektred.com/en/cyberpunk/pc/sp-technical/issue/1556/cyberpunk-2077-system-requirements";
const checked = "2026-12-25";
const cp = (
  name: string,
  target: string,
  cpu: Chip[],
  gpu: Chip[],
  vram: number,
  ram: number,
): Tier => ({
  name,
  target,
  cpu,
  gpu,
  vram,
  ram,
  disk: 70,
  ssd: true,
  os: W10,
});
const I12900 = intel("Core i9-12900", "Core i9-12900");
const R7900X = amd("Ryzen 9 7900X", "Ryzen 9 7900X");
const riot = (maxCpu: string): Tier[] => [
  {
    name: "Minimum",
    target: "1024 × 768, low settings",
    cpu: [intel("Core i3-530"), amd(maxCpu)],
    gpu: [
      nv("GeForce 400 series"),
      amd("Radeon HD 6570"),
      intel("HD Graphics 4600"),
    ],
    vram: 1,
    ram: 2,
    disk: 16,
    os: W10,
  },
  {
    name: "Recommended",
    target: "1920 × 1080, high settings",
    cpu: [
      intel("Core i5-8250", "Core i5-8250U"),
      amd("Ryzen 3 1200", "Ryzen 3 1200"),
    ],
    gpu: [nv("GeForce 560"), amd("Radeon HD 6950"), intel("UHD Graphics 630")],
    vram: 2,
    ram: 4,
    disk: 16,
    ssd: true,
    os: ["Windows 11"],
  },
];
export const GAMES: Game[] = [
  {
    slug: "cyberpunk-2077",
    name: "Cyberpunk 2077",
    maker: "CD PROJEKT RED",
    source: CDPR,
    checked,
    note: "The figures apply from update 2.0 and include Phantom Liberty. Ray tracing Overdrive was measured by the maker with DLSS Frame Generation on.",
    tiers: [
      cp(
        "Minimum",
        "1080p, low, 30 fps",
        [
          intel("Core i7-6700", "Core i7-6700"),
          amd("Ryzen 5 1600", "Ryzen 5 1600"),
        ],
        [
          nv("GeForce GTX 1060 6 GB", "NVIDIA GeForce GTX 1060 6GB"),
          amd("Radeon RX 580 8 GB", "Radeon RX 580"),
          intel("Arc A380", "Intel Arc A380 Graphics"),
        ],
        6,
        12,
      ),
      cp(
        "Recommended",
        "1080p, high, 60 fps",
        [
          intel("Core i7-12700", "Core i7-12700"),
          amd("Ryzen 7 7800X3D", "Ryzen 7 7800X3D"),
        ],
        [
          nv("GeForce RTX 2060 SUPER", "NVIDIA GeForce RTX 2060 SUPER"),
          amd("Radeon RX 5700 XT", "AMD Radeon RX 5700 XT"),
          intel("Arc A770", "Intel Arc A770 Graphics"),
        ],
        8,
        16,
      ),
      cp(
        "Ultra",
        "2160p, ultra, 60 fps",
        [I12900, R7900X],
        [
          nv("GeForce RTX 3080", "NVIDIA GeForce RTX 3080"),
          amd("Radeon RX 7900 XTX", "AMD Radeon RX 7900 XTX"),
        ],
        12,
        20,
      ),
      cp(
        "Ray tracing minimum",
        "1080p, ray tracing low, 30 fps",
        [
          intel("Core i7-9700", "Core i7-9700"),
          amd("Ryzen 5 5600", "Ryzen 5 5600"),
        ],
        [
          nv("GeForce RTX 2060", "NVIDIA GeForce RTX 2060"),
          amd("Radeon RX 6800 XT", "AMD Radeon RX 6800 XT"),
          intel("Arc A750", "Intel Arc A750 Graphics"),
        ],
        8,
        16,
      ),
      cp(
        "Ray tracing recommended",
        "1080p, ray tracing ultra, 60 fps",
        [I12900, R7900X],
        [
          nv("GeForce RTX 3080 Ti", "NVIDIA GeForce RTX 3080 Ti"),
          amd("Radeon RX 7900 XTX", "AMD Radeon RX 7900 XTX"),
        ],
        12,
        20,
      ),
      cp(
        "Ray tracing Overdrive",
        "2160p, path tracing, 60 fps",
        [I12900, R7900X],
        [nv("GeForce RTX 4080", "NVIDIA GeForce RTX 4080")],
        16,
        24,
      ),
    ],
  },
  {
    slug: "league-of-legends",
    name: "League of Legends",
    maker: "Riot Games",
    source:
      "https://support.riotgames.com/en-us/league-of-legends/performance/minimum-and-recommended-system-requirements-league-of-legends",
    checked,
    note: "Windows 11 needs TPM 2.0 switched on. The graphics chip must support DirectX feature level 11.",
    tiers: riot("FX-4100"),
  },
  {
    slug: "teamfight-tactics",
    name: "Teamfight Tactics",
    maker: "Riot Games",
    source:
      "https://support.riotgames.com/tft/performance/tft-minimum-and-recommended-pc-specs",
    checked,
    note: "Windows 11 needs TPM 2.0 switched on. The graphics chip must support DirectX feature level 11.",
    tiers: riot("A6-3650"),
  },
  {
    slug: "2xko",
    name: "2XKO",
    maker: "Riot Games",
    source:
      "https://support.riotgames.com/2xko/performance/2xko-system-requirements",
    checked,
    note: "Windows 11 needs TPM 2.0 and Secure Boot.",
    tiers: [
      {
        name: "Minimum",
        target: "1080p, 60 Hz",
        cpu: [
          amd("Ryzen 3 3300X", "Ryzen 3 3300X"),
          intel("Core i3-12100", "Core i3-12100"),
        ],
        gpu: [
          amd("Radeon R9 380"),
          nv("GeForce GTX 960", "NVIDIA GeForce GTX 960"),
          intel("Arc A310", "Intel Arc A310 Graphics"),
        ],
        ram: 8,
        os: W10,
      },
      {
        name: "Recommended",
        target: "1440p, 60 or 120 Hz",
        cpu: [
          amd("Ryzen 5 5600X", "Ryzen 5 5600X"),
          intel("Core i5-11400", "Core i5-11400"),
        ],
        gpu: [
          amd("Radeon RX 5700 XT", "AMD Radeon RX 5700 XT"),
          nv("GeForce GTX 1660 Ti", "NVIDIA GeForce GTX 1660 Ti"),
          intel("Arc A580", "Intel Arc A580 Graphics"),
        ],
        ram: 16,
        os: ["Windows 11"],
      },
      {
        name: "4K",
        target: "2160p, 60 or 120 Hz",
        cpu: [amd("Ryzen 7 5800X", "Ryzen 7 5800X")],
        gpu: [
          amd("Radeon RX 6800 XT", "AMD Radeon RX 6800 XT"),
          nv("GeForce RTX 2060", "NVIDIA GeForce RTX 2060"),
        ],
        ram: 16,
        os: ["Windows 11"],
      },
    ],
  },
  {
    slug: "factorio",
    name: "Factorio",
    maker: "Wube Software",
    source: "https://www.factorio.com/support/faq",
    checked,
    note: "The maker asks for a dual-core 3 GHz processor as a minimum and a quad-core 3 GHz one for the full game. It names no processor model. macOS and Linux are supported too.",
    tiers: [
      {
        name: "Minimum",
        target: "1920 × 1080",
        cpu: [],
        gpu: [
          nv("GeForce GTX 550 Ti"),
          amd("Radeon HD 6850"),
          intel("HD Graphics 530"),
        ],
        vram: 0.5,
        ram: 4,
        disk: 3,
        os: W10,
      },
      {
        name: "Recommended",
        cpu: [],
        gpu: [
          nv("GeForce GTX 750 Ti", "NVIDIA GeForce GTX 750 Ti"),
          amd("Radeon R7 360"),
        ],
        vram: 2,
        ram: 8,
        disk: 3,
        os: W10,
      },
    ],
  },
];
export const gameBySlug = (slug: string) => GAMES.find((g) => g.slug === slug);

/**
 * Several chips are allowed, so take the one from the buyer's own maker when it
 * has a measured result, then any measured one, then the first as published.
 */
export function needOf(
  t: Tier,
  maker: { cpu?: string; gpu?: string },
  bench: (kind: "cpu" | "gpu", name: string) => number | undefined,
): Need {
  const choose = (kind: "cpu" | "gpu", list: Chip[]) => {
    const known = list.map((c) => ({
      name: c.text,
      maker: c.maker,
      bench: c.bench ? bench(kind, c.bench) : undefined,
    }));
    return (
      known.find((c) => c.bench && c.maker === maker[kind]) ??
      known.find((c) => c.bench) ??
      known.find((c) => c.maker === maker[kind]) ??
      known[0]
    );
  };
  const [cpu, gpu] = [choose("cpu", t.cpu), choose("gpu", t.gpu)];
  return {
    ...(cpu && { cpu }),
    ...(gpu && { gpu }),
    ...(t.vram && { vram: t.vram }),
    ...(t.ram && { ram: t.ram }),
    ...(t.disk && { disk: t.disk }),
    os: t.os,
  };
}
