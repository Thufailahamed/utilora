import { z } from "../zod-setup.ts";
import type { ToolDefinition } from "../index.ts";
import {
  field,
  mimeForFormat,
  safeOutName,
  type ImageHelpers,
} from "./helpers.ts";

const FORMATS = ["auto", "png", "jpeg", "webp"] as const;

function resolveFormat(requested: string, original: string) {
  if (requested !== "auto") return requested as "png" | "jpeg" | "webp";
  if (original === "jpeg" || original === "png" || original === "webp")
    return original;
  return "png";
}

export function createEditTools(h: ImageHelpers): ToolDefinition[] {
  const { kit } = h;
  const f = kit.fixtures;
  const tools: ToolDefinition[] = [];

  const commonShape = (extra: z.ZodRawShape) => ({
    format: z.enum(FORMATS).default("auto"),
    quality: z.number().int().min(1).max(100).default(90),
    background: z.string().max(20).default("#ffffff"),
    outputName: z.string().max(100).optional(),
    ...extra,
  });

  const commonFields = (
    extra: {
      key: string;
      label: string;
      kind?: "number" | "text";
      hint?: string;
    }[],
  ) => [
    field("bytes", "Image file", "file"),
    ...extra.map((item) => field(item.key, item.label, item.kind ?? "number")),
    field("format", "Output format", "select", FORMATS),
    field("quality", "Quality (1–100)", "number"),
    field("background", "Background for JPEG"),
    field("outputName", "Output filename (optional)"),
  ];

  const adjustTool = (spec: {
    id: string;
    name: string;
    slug: string;
    description: string;
    paramShape: z.ZodRawShape;
    exampleParams: Record<string, unknown>;
    paramFields: { key: string; label: string; kind?: "number" | "text" }[];
    filenameBase: string;
    apply: (
      raster: import("@utilora/image-engine").RasterImage,
      input: Record<string, unknown>,
      engine: typeof import("@utilora/image-engine"),
    ) =>
      | import("@utilora/image-engine").RasterImage
      | {
          image: import("@utilora/image-engine").RasterImage;
          extra?: Record<string, unknown>;
        };
    timeoutMs?: number;
    notes?: string[];
    outputExtras?: z.ZodRawShape;
    complexity?: "light" | "medium";
  }) => {
    return h.defineSingle({
      id: spec.id,
      name: spec.name,
      slug: spec.slug,
      description: spec.description,
      topics: ["edit"],
      inputShape: commonShape(spec.paramShape),
      outputExtras: {
        originalFormat: z.string().optional(),
        ...(spec.outputExtras ?? {}),
      },
      example: {
        bytes: f.examplePngBytes,
        ...spec.exampleParams,
        format: "png",
        quality: 90,
        background: "#ffffff",
      },
      fields: commonFields(spec.paramFields),
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.3),
        });
        const applied = spec.apply(
          raster,
          input as Record<string, unknown>,
          engine,
        );
        const image =
          "image" in applied && applied.image
            ? applied.image
            : (applied as import("@utilora/image-engine").RasterImage);
        const extra = "extra" in applied ? applied.extra : undefined;
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(image, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            spec.filenameBase,
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: image.width,
          height: image.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: { originalFormat: info.format, ...(extra ?? {}) },
        };
      },
      timeoutMs: spec.timeoutMs ?? 60_000,
      notes: spec.notes,
      complexity: spec.complexity ?? "light",
    });
  };

  tools.push(
    adjustTool({
      id: "image_brightness",
      name: "Image brightness adjuster",
      slug: "brightness",
      description:
        "Brighten or darken an image with real-time preview and a non-destructive -100 to +100 brightness control.",
      paramShape: { brightness: z.number().min(-100).max(100).default(25) },
      exampleParams: { brightness: 25 },
      paramFields: [{ key: "brightness", label: "Brightness (-100 to 100)" }],
      filenameBase: "brightness-adjusted",
      apply: (raster, input, engine) =>
        engine.adjustImage(raster, { brightness: Number(input.brightness) }),
    }),
  );

  tools.push(
    adjustTool({
      id: "image_contrast",
      name: "Image contrast adjuster",
      slug: "contrast",
      description:
        "Increase or decrease image contrast by -100 to +100 around midtones with live preview and full-resolution export.",
      paramShape: { contrast: z.number().min(-100).max(100).default(20) },
      exampleParams: { contrast: 20 },
      paramFields: [{ key: "contrast", label: "Contrast (-100 to 100)" }],
      filenameBase: "contrast-adjusted",
      apply: (raster, input, engine) =>
        engine.adjustImage(raster, { contrast: Number(input.contrast) }),
    }),
  );

  tools.push(
    adjustTool({
      id: "image_saturation",
      name: "Image saturation adjuster",
      slug: "saturation",
      description:
        "Boost or reduce color saturation from -100 (grayscale) to +100 (vivid) while preserving transparency.",
      paramShape: { saturation: z.number().min(-100).max(100).default(30) },
      exampleParams: { saturation: 30 },
      paramFields: [{ key: "saturation", label: "Saturation (-100 to 100)" }],
      filenameBase: "saturation-adjusted",
      apply: (raster, input, engine) =>
        engine.adjustImage(raster, { saturation: Number(input.saturation) }),
    }),
  );

  tools.push(
    adjustTool({
      id: "image_exposure",
      name: "Image exposure adjuster",
      slug: "exposure",
      description:
        "Adjust photographic exposure in stops (-3 to +3 EV) using multiplicative gain with live preview.",
      paramShape: { exposure: z.number().min(-3).max(3).default(0.5) },
      exampleParams: { exposure: 0.5 },
      paramFields: [
        { key: "exposure", label: "Exposure compensation (EV stops)" },
      ],
      filenameBase: "exposure-adjusted",
      apply: (raster, input, engine) =>
        engine.adjustImage(raster, { exposure: Number(input.exposure) }),
    }),
  );

  tools.push(
    adjustTool({
      id: "image_temperature",
      name: "Image color temperature adjuster",
      slug: "temperature",
      description:
        "Warm or cool an image with temperature and optional green–magenta tint controls.",
      paramShape: {
        temperature: z.number().min(-100).max(100).default(25),
        tint: z.number().min(-100).max(100).default(0),
      },
      exampleParams: { temperature: 25, tint: 0 },
      paramFields: [
        { key: "temperature", label: "Temperature (-100 cool to +100 warm)" },
        { key: "tint", label: "Tint (-100 green to +100 magenta)" },
      ],
      filenameBase: "temperature-adjusted",
      apply: (raster, input, engine) =>
        engine.adjustImage(raster, {
          temperature: Number(input.temperature),
          tint: Number(input.tint),
        }),
    }),
  );

  tools.push(
    adjustTool({
      id: "image_sharpen",
      name: "Image sharpening tool",
      slug: "sharpen",
      description:
        "Sharpen photos with a real unsharp-mask filter, adjustable amount and radius, and edge-safe alpha handling.",
      paramShape: {
        amount: z.number().min(0).max(300).default(120),
        radius: z.number().int().min(1).max(8).default(1),
      },
      exampleParams: { amount: 120, radius: 1 },
      paramFields: [
        { key: "amount", label: "Amount (0–300)" },
        { key: "radius", label: "Radius px (1–8)" },
      ],
      filenameBase: "sharpened-image",
      apply: (raster, input, engine) =>
        engine.sharpenImage(raster, Number(input.amount), Number(input.radius)),
      timeoutMs: 90_000,
      complexity: "medium",
      notes: [
        "Sharpening enhances edge contrast; it cannot recover detail that was never captured.",
      ],
    }),
  );

  tools.push(
    adjustTool({
      id: "image_blur",
      name: "Image blur tool",
      slug: "blur",
      description:
        "Apply a real Gaussian-like blur (three-pass box approximation) with adjustable radius and alpha-safe edges.",
      paramShape: {
        radius: z.number().int().min(1).max(80).default(4),
      },
      exampleParams: { radius: 4 },
      paramFields: [{ key: "radius", label: "Blur radius px (1–80)" }],
      filenameBase: "blurred-image",
      apply: (raster, input, engine) =>
        engine.blurImage(raster, Number(input.radius)),
      timeoutMs: 120_000,
      complexity: "medium",
      notes: [
        "Blur is irreversible in the exported pixels. Strong blur is not a guarantee of anonymity for text or distinctive faces.",
      ],
    }),
  );

  tools.push(
    adjustTool({
      id: "image_noise_reduction",
      name: "Image noise reduction",
      slug: "noise-reduction",
      description:
        "Reduce speckle and sensor noise with an edge-preserving median filter blended by strength.",
      paramShape: {
        strength: z.number().int().min(0).max(100).default(50),
      },
      exampleParams: { strength: 50 },
      paramFields: [{ key: "strength", label: "Strength (0–100)" }],
      filenameBase: "noise-reduced",
      apply: (raster, input, engine) =>
        engine.reduceNoiseImage(raster, Number(input.strength)),
      timeoutMs: 120_000,
      complexity: "medium",
      notes: [
        "Median filtering is best for salt-and-pepper/speckle noise; very high strength can soften fine texture.",
      ],
    }),
  );

  tools.push(
    adjustTool({
      id: "image_grayscale",
      name: "Grayscale image converter",
      slug: "grayscale",
      description:
        "Convert a color image to luminance-based grayscale with adjustable intensity while retaining alpha transparency.",
      paramShape: {
        intensity: z.number().int().min(0).max(100).default(100),
      },
      exampleParams: { intensity: 100 },
      paramFields: [{ key: "intensity", label: "Grayscale intensity (0–100)" }],
      filenameBase: "grayscale-image",
      apply: (raster, input, engine) =>
        engine.grayscaleImage(raster, Number(input.intensity) / 100),
    }),
  );

  tools.push(
    adjustTool({
      id: "image_sepia",
      name: "Sepia image converter",
      slug: "sepia",
      description:
        "Apply a classic warm sepia tone with adjustable intensity from 0 to 100 percent.",
      paramShape: {
        intensity: z.number().int().min(0).max(100).default(100),
      },
      exampleParams: { intensity: 100 },
      paramFields: [{ key: "intensity", label: "Sepia intensity (0–100)" }],
      filenameBase: "sepia-image",
      apply: (raster, input, engine) =>
        engine.sepiaImage(raster, Number(input.intensity) / 100),
    }),
  );

  tools.push(
    adjustTool({
      id: "image_invert",
      name: "Invert image colors",
      slug: "invert",
      description:
        "Invert RGB channels to create a photographic negative while keeping alpha transparency unchanged.",
      paramShape: {},
      exampleParams: {},
      paramFields: [],
      filenameBase: "inverted-image",
      apply: (raster, _input, engine) => engine.invertImage(raster),
    }),
  );

  tools.push(
    adjustTool({
      id: "image_auto_enhance",
      name: "Image auto enhance",
      slug: "auto-enhance",
      description:
        "Automatically improve photos with real histogram analysis, luminance level stretching, gray-world balance and vibrance.",
      paramShape: {
        strength: z.number().int().min(0).max(100).default(65),
      },
      exampleParams: { strength: 65 },
      paramFields: [{ key: "strength", label: "Enhancement strength (0–100)" }],
      filenameBase: "enhanced-image",
      outputExtras: {
        analysis: z
          .object({
            low: z.number(),
            high: z.number(),
            average: z.array(z.number()),
            strength: z.number(),
          })
          .optional(),
      },
      apply: (raster, input, engine) => {
        const result = engine.autoEnhanceImage(raster, {
          strength: Number(input.strength),
        });
        return {
          image: result,
          extra: {
            analysis: result.analysis,
            warnings: [
              "Auto Enhance uses deterministic histogram and gray-world color analysis — not a generative AI model.",
            ],
          },
        };
      },
      notes: [
        "Auto enhance uses deterministic histogram and color-balance analysis — not a generative AI model. It cannot fix blur, missing detail or severe color casts.",
      ],
    }),
  );

  return tools;
}
