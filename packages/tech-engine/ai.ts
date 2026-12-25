export type AiModel = {
  slug: string;
  id: string;
  name: string;
  family: string;
  task: "text" | "vision-text" | "image" | "video" | "speech" | "voice";
  params: number;
  license?: string;
  gated: boolean;
  created: string;
  downloads: number;
  architecture?: string;
  context?: number;
  layers?: number;
  hidden?: number;
  heads?: number;
  kvHeads?: number;
  headDim?: number;
  experts?: number;
  expertsActive?: number;
  /** Compressed or windowed attention: the simple cache formula would be wrong. */
  cacheNote?: string;
  configFrom?: string;
};
/** Average bits per weight, with the scale factors each format stores. */
export const QUANTS = [
  {
    id: "fp16",
    name: "16-bit (FP16 or BF16)",
    bits: 16,
    note: "Full released precision",
  },
  {
    id: "q8",
    name: "8-bit (Q8_0)",
    bits: 8.5,
    note: "Very close to the original",
  },
  { id: "q6", name: "6-bit (Q6_K)", bits: 6.56, note: "Small loss" },
  { id: "q5", name: "5-bit (Q5_K_M)", bits: 5.67, note: "Small loss" },
  {
    id: "q4",
    name: "4-bit (Q4_K_M)",
    bits: 4.85,
    note: "Common choice for local use",
  },
  { id: "q3", name: "3-bit (Q3_K_M)", bits: 3.91, note: "Noticeable loss" },
  { id: "q2", name: "2-bit (Q2_K)", bits: 3.18, note: "Large loss" },
] as const;
export type QuantId = (typeof QUANTS)[number]["id"];
export const GIB = 1024 ** 3;
export const OVERHEAD_GIB = 0.8;

export type MemoryInput = {
  params: number;
  bits: number;
  context: number;
  batch?: number;
  cacheBits?: number;
  layers?: number;
  kvHeads?: number;
  headDim?: number;
  overhead?: number;
};
export type MemoryEstimate = {
  weights: number;
  cache: number | null;
  overhead: number;
  total: number;
};
/** GiB. The cache is `null` when the model's shape is not known, and is then left out of the total. */
export function llmMemory(m: MemoryInput): MemoryEstimate {
  const weights = (m.params * m.bits) / 8 / GIB;
  const cache =
    m.layers && m.kvHeads && m.headDim
      ? (2 *
          m.layers *
          m.kvHeads *
          m.headDim *
          m.context *
          (m.batch ?? 1) *
          ((m.cacheBits ?? 16) / 8)) /
        GIB
      : null;
  const overhead = m.overhead ?? OVERHEAD_GIB;
  return { weights, cache, overhead, total: weights + (cache ?? 0) + overhead };
}
export const modelMemory = (
  m: AiModel,
  quant: QuantId,
  context: number,
  batch = 1,
) =>
  llmMemory({
    params: m.params,
    bits: QUANTS.find((q) => q.id === quant)!.bits,
    context: Math.min(context, m.context ?? context),
    batch,
    layers: m.layers,
    kvHeads: m.kvHeads,
    headDim: m.headDim,
  });

export type Fit = "gpu" | "split" | "no";
export type FitResult = {
  fit: Fit;
  quant: QuantId | null;
  need: MemoryEstimate;
  share: number;
};
/**
 * Best precision that fits. `vram` and `ram` are GiB. System memory keeps a
 * quarter free for the operating system and other programs.
 */
export function bestFit(
  m: AiModel,
  vram: number,
  ram: number,
  context: number,
  floor: QuantId = "q4",
): FitResult {
  const allowed = QUANTS.slice(0, QUANTS.findIndex((q) => q.id === floor) + 1);
  for (const q of allowed) {
    const need = modelMemory(m, q.id, context);
    if (need.total <= vram) return { fit: "gpu", quant: q.id, need, share: 1 };
  }
  const last = allowed.at(-1)!;
  const need = modelMemory(m, last.id, context);
  const room = vram + ram * 0.75;
  if (need.total <= room)
    return {
      fit: "split",
      quant: last.id,
      need,
      share: Math.max(0, vram / need.total),
    };
  return { fit: "no", quant: null, need, share: 0 };
}
export const FIT_TEXT: Record<Fit, string> = {
  gpu: "Fits in video memory",
  split: "Needs system memory too",
  no: "Not enough memory",
};
/** Cost per million output tokens for hardware you own. */
export function localCost(i: {
  price: number;
  years: number;
  hoursPerDay: number;
  watts: number;
  perKwh: number;
  tokensPerSecond: number;
}) {
  const hours = i.years * 365 * i.hoursPerDay;
  const tokens = hours * 3600 * i.tokensPerSecond;
  const energy = (i.watts / 1000) * hours * i.perKwh;
  return {
    hours,
    tokens,
    energy,
    hardware: i.price,
    perMillion: tokens ? ((i.price + energy) / tokens) * 1e6 : NaN,
  };
}
export const rentCost = (perHour: number, tokensPerSecond: number) =>
  (perHour / (3600 * tokensPerSecond)) * 1e6;
