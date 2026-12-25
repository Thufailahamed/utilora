// Builds the AI model list from Hugging Face's public model metadata.
//   node scripts/tech/models.mjs <cache folder>
// Models behind a licence agreement keep the public facts only. Their
// configuration is not read from copies elsewhere.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { clean, slugify } from "./lib.mjs";

const CACHE = process.argv[2];
// Some published configurations contain Infinity, which JSON does not allow.
const read = (f) =>
  JSON.parse(
    readFileSync(join(CACHE, f), "utf8").replace(
      /([:,[] ?)-?(?:Infinity|NaN)(?=[,\]} ])/g,
      "$1null",
    ),
  );
const TASK = {
  "text-generation": "text",
  "image-text-to-text": "vision-text",
  "any-to-any": "vision-text",
  "text-to-image": "image",
  "image-to-image": "image",
  "text-to-video": "video",
  "image-to-video": "video",
  "automatic-speech-recognition": "speech",
  "text-to-speech": "voice",
};
const COPY =
  /gguf|awq|gptq|int4|int8|fp8|-4bit|-8bit|mlx|onnx|bnb|qat|assistant|draft|eagle|reward|guard|tokenizer|embedding|rerank|nvfp4|speculator|debug|tensorrt|lora|vllm|bitnet|controlnet|sortformer|-fp16/i;
const ORG = {
  "meta-llama": "Meta",
  Qwen: "Qwen",
  google: "Google",
  mistralai: "Mistral AI",
  microsoft: "Microsoft",
  openai: "OpenAI",
  "deepseek-ai": "DeepSeek",
  nvidia: "NVIDIA",
  "ibm-granite": "IBM",
  "zai-org": "Z.ai",
  moonshotai: "Moonshot AI",
  CohereLabs: "Cohere",
  "black-forest-labs": "Black Forest Labs",
  stabilityai: "Stability AI",
  HuggingFaceTB: "Hugging Face",
  tiiuae: "TII",
  allenai: "Ai2",
  MiniMaxAI: "MiniMax",
  LiquidAI: "Liquid AI",
  "01-ai": "01.AI",
  internlm: "InternLM",
  tencent: "Tencent",
  BAAI: "BAAI",
  bigcode: "BigCode",
  "Wan-AI": "Wan",
  Lightricks: "Lightricks",
  "Tongyi-MAI": "Tongyi",
};
const WHERE = {
  cfg: new Map(
    read("hf_llm.json")
      .filter((m) => m.cfg)
      .map((m) => [m.id, m.cfg]),
  ),
};
const n = (v) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;
const seen = new Set();
const out = [];
const held = {};
const hold = (why) => (held[why] = (held[why] ?? 0) + 1);
for (const m of read("hf.json").sort(
  (a, b) => (b.downloads ?? 0) - (a.downloads ?? 0),
)) {
  const task = TASK[m.pipeline_tag];
  if (!task) {
    hold("another kind of model");
    continue;
  }
  if (COPY.test(m.id)) {
    hold("compressed copy or add-on");
    continue;
  }
  const params = n(m.safetensors?.total);
  if (!params || params < 1e6) {
    hold("size not published");
    continue;
  }
  // Packed low-bit tensors count containers, not parameters.
  const kinds = Object.keys(m.safetensors.parameters ?? {});
  if (
    kinds.some(
      (k) =>
        /^(U8|I8|U4|I4)$/.test(k) && m.safetensors.parameters[k] / params > 0.2,
    )
  ) {
    hold("stored in packed form");
    continue;
  }
  const [org, short] = m.id.split("/");
  if (!ORG[org]) {
    hold("another publisher");
    continue;
  }
  const raw = WHERE.cfg.get(m.id);
  const c = raw?.text_config ?? raw?.llm_config ?? raw?.language_config ?? raw;
  const text = task === "text" || task === "vision-text";
  const layers = text
    ? n(c?.num_hidden_layers ?? c?.n_layer ?? c?.num_layers)
    : undefined;
  const heads = text ? n(c?.num_attention_heads ?? c?.n_head) : undefined;
  const hidden = text
    ? n(c?.hidden_size ?? c?.n_embd ?? c?.d_model)
    : undefined;
  const type = String(c?.model_type ?? raw?.model_type ?? "");
  const mixed =
    Array.isArray(c?.layer_types) &&
    c.layer_types.some((t) => !/full_attention/.test(t));
  const note =
    !text || !c
      ? undefined
      : c.q_lora_rank || c.kv_lora_rank
        ? "This model compresses its attention cache, so the usual cache formula does not apply."
        : /mamba|ssm|hybrid|lfm|recurrent|jamba|falcon_h1|bamba|rwkv/i.test(
              type,
            ) ||
            c.mamba_d_state ||
            c.linear_attn_config
          ? "Some layers are not attention layers, so the usual cache formula does not apply."
          : mixed || (c.sliding_window && c.use_sliding_window !== false)
            ? "Some layers only look at a window of recent text, so the cache grows more slowly than the usual formula says."
            : c.multi_query && !c.num_key_value_heads
              ? undefined
              : undefined;
  const plain = layers && heads && hidden && !note;
  const slug = slugify(
    `${ORG[org] === short.split(/[-_]/)[0] ? "" : org}-${short}`,
  );
  if (seen.has(slug)) continue;
  seen.add(slug);
  const license =
    clean(
      m.cardData?.license_name && m.cardData.license === "other"
        ? m.cardData.license_name
        : Array.isArray(m.cardData?.license)
          ? m.cardData.license[0]
          : m.cardData?.license,
    ) || undefined;
  out.push(
    JSON.parse(
      JSON.stringify({
        slug,
        id: m.id,
        name: short.replace(/[-_]/g, " ").replace(/ hf$/i, ""),
        family: ORG[org],
        task,
        params,
        license,
        gated: Boolean(m.gated),
        created: String(m.createdAt).slice(0, 10),
        downloads: m.downloads ?? 0,
        architecture: raw?.architectures?.[0] ?? m.config?.architectures?.[0],
        context: text
          ? n(c?.max_position_embeddings ?? c?.n_positions ?? c?.seq_length)
          : undefined,
        layers,
        hidden,
        heads,
        kvHeads: plain
          ? (n(c.num_key_value_heads) ??
            (c.multi_query
              ? 1
              : c.new_decoder_architecture
                ? n(c.num_kv_heads)
                : heads))
          : undefined,
        headDim: plain ? (n(c.head_dim) ?? hidden / heads) : undefined,
        experts: text
          ? n(c?.num_local_experts ?? c?.n_routed_experts ?? c?.num_experts)
          : undefined,
        expertsActive: text ? n(c?.num_experts_per_tok) : undefined,
        cacheNote:
          note ??
          (text && !c
            ? "The publisher shares this model's configuration only after you accept its licence, so the attention cache is not included."
            : undefined),
      }),
    ),
  );
}
const summary = {
  checked: process.env.TECH_BUILD_DATE ?? new Date().toISOString().slice(0, 10),
  total: out.length,
  withCache: out.filter((m) => m.kvHeads).length,
  held,
};
writeFileSync(
  "packages/tech-engine/data/models.json",
  JSON.stringify({ ...summary, models: out }),
);
console.log(
  summary,
  Object.entries(
    out.reduce((o, m) => ({ ...o, [m.task]: (o[m.task] ?? 0) + 1 }), {}),
  ),
);
console.log(out.slice(0, 6));
for (const id of [
  "Qwen/Qwen3-14B",
  "deepseek-ai/DeepSeek-V3",
  "tiiuae/falcon-7b",
  "openai/gpt-oss-20b",
  "mistralai/Mistral-7B-Instruct-v0.3",
])
  console.log(out.find((m) => m.id === id));
