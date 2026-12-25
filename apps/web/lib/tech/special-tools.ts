// Tools that need the catalogue or a drawing. The plain calculators live in
// packages/calculator-engine/tech.
export type SpecialTool = {
  slug: string;
  name: string;
  group: string;
  description: string;
  formula: string;
  assumptions: string[];
  category?: string;
  term?: string;
};
export const SPECIAL_TOOLS: SpecialTool[] = [
  {
    slug: "llm-vram-calculator",
    name: "LLM VRAM calculator",
    group: "AI",
    category: "gpus",
    term: "vram",
    description:
      "Work out the memory a language model needs for its weights, its conversation cache and working space.",
    formula:
      "weights = parameters × bits ÷ 8. Cache = 2 × layers × key-value heads × head size × context × users × 2 bytes.",
    assumptions: [
      "1 GB here means 1,073,741,824 bytes, as graphics cards count it.",
      "The cache is stored in 16 bits.",
      "0.8 GB covers buffers and the runtime. Programs differ.",
      "Models with compressed or sliding attention use less cache, so we leave their cache out instead of guessing.",
    ],
  },
  {
    slug: "ai-cost-calculator",
    name: "Local or rented AI cost calculator",
    group: "AI",
    category: "gpus",
    description:
      "Compare the cost per million tokens of your own hardware with a rented one.",
    formula:
      "own cost = (price + energy) ÷ tokens written. Rented cost = price per hour ÷ tokens per hour.",
    assumptions: [
      "You type every price and speed. We hold no live rates.",
      "The hardware has no resale value at the end.",
      "Both run at the stated speed for all the hours.",
    ],
  },
  {
    slug: "device-size-comparison",
    name: "Phone and device size comparison",
    group: "Visual",
    category: "smartphones",
    description:
      "See two phones, tablets, watches or cameras side by side at one scale, from their real dimensions.",
    formula:
      "Both outlines use the height and width in millimetres, at the same scale.",
    assumptions: ["The corner shape is a drawing. The outer size is exact."],
  },
  {
    slug: "screen-size-comparison",
    name: "Screen size comparison",
    group: "Visual",
    category: "monitors",
    term: "aspect-ratio",
    description:
      "Compare the real width, height and area of up to three screens.",
    formula: "width = diagonal × ratio width ÷ √(ratio width² + ratio height²)",
    assumptions: ["The diagonal is the visible picture, without the frame."],
  },
  {
    slug: "resolution-comparison",
    name: "Resolution visualizer",
    group: "Visual",
    category: "monitors",
    term: "resolution",
    description:
      "See how many pixels each common resolution holds, drawn at one scale.",
    formula: "pixels = width × height",
    assumptions: [
      "One drawn unit is one pixel, so the outlines show desktop space and not physical size.",
    ],
  },
  {
    slug: "sensor-size-comparison",
    name: "Camera sensor size comparison",
    group: "Visual",
    category: "cameras",
    term: "sensor-size",
    description: "Compare phone, compact and full-frame sensors at one scale.",
    formula:
      "crop factor = 43.27 mm ÷ sensor diagonal. Light area = width × height.",
    assumptions: [
      "Sizes are typical for each type. Exact sizes differ by a few tenths of a millimetre.",
    ],
  },
  {
    slug: "cpu-comparison",
    name: "CPU performance comparison",
    group: "Performance",
    category: "cpus",
    description:
      "Compare two processors by the median of real Blender benchmark runs.",
    formula: "difference = (faster median ÷ slower median − 1) × 100%",
    assumptions: [
      "Blender uses every core. Programs that use few cores show smaller differences.",
      "Each result needs at least five runs.",
    ],
  },
  {
    slug: "gpu-comparison",
    name: "GPU performance comparison",
    group: "Performance",
    category: "gpus",
    description:
      "Compare two graphics chips by the median of real Blender benchmark runs.",
    formula: "difference = (faster median ÷ slower median − 1) × 100%",
    assumptions: [
      "Rendering results do not predict frame rates in games.",
      "Each result needs at least five runs.",
    ],
  },
  {
    slug: "pc-upgrade",
    name: "PC upgrade finder",
    group: "Performance",
    category: "cpus",
    term: "cpu-socket",
    description:
      "Choose your motherboard and processor to see which faster processors fit the board.",
    formula:
      "The board and each processor pass our compatibility rules. The list is ordered by measured Blender median.",
    assumptions: [
      "Only processors with a measured result are listed.",
      "A newer processor can need a BIOS update. Check the support list of the board's maker.",
    ],
  },
];
export const specialTool = (slug: string) =>
  SPECIAL_TOOLS.find((t) => t.slug === slug);
export const SPECIAL_GROUPS = ["AI", "Performance", "Visual"];
