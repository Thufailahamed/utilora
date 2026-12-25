import { z } from "../zod-setup.ts";
import type { ToolDefinition } from "../index.ts";
import {
  field,
  mimeForFormat,
  safeOutName,
  toolError,
  type ImageHelpers,
} from "./helpers.ts";

const FORMATS = ["auto", "png", "jpeg", "webp"] as const;

function resolveFormat(requested: string, original: string) {
  if (requested !== "auto") return requested as "png" | "jpeg" | "webp";
  if (original === "jpeg" || original === "png" || original === "webp")
    return original;
  return "png";
}

type Region = { x: number; y: number; width: number; height: number };

function parseRegions(value: string | undefined, allowEmpty = false): Region[] {
  const raw = (value ?? "").trim();
  if (!raw) {
    if (allowEmpty) return [];
    throw toolError(
      "INVALID_REGIONS",
      "Add at least one rectangular region using the visual editor or the regions field.",
    );
  }
  const text = raw.replace(/^[A-Za-z0-9_-]{10,}:/, "");
  const normalized = text.trim().startsWith("[")
    ? text
    : `[${text
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const [x, y, width, height] = part.split(",").map(Number);
          return JSON.stringify({ x, y, width, height });
        })
        .join(",")}]`;
  let parsed: unknown;
  try {
    parsed = JSON.parse(normalized);
  } catch {
    throw toolError(
      "INVALID_REGIONS",
      'Regions must be a JSON array like [{"x":10,"y":10,"width":80,"height":60}].',
    );
  }
  if (!Array.isArray(parsed))
    throw toolError("INVALID_REGIONS", "Regions must be a JSON array.");
  const regions: Region[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object")
      throw toolError("INVALID_REGIONS", "Each region must be an object.");
    const record = item as Record<string, unknown>;
    const x = Number(record.x);
    const y = Number(record.y);
    const width = Number(record.width);
    const height = Number(record.height);
    if (
      ![x, y, width, height].every(Number.isFinite) ||
      width <= 0 ||
      height <= 0 ||
      x < 0 ||
      y < 0
    )
      throw toolError(
        "INVALID_REGIONS",
        "Each region needs non-negative x/y and positive width/height in pixels.",
      );
    regions.push({ x, y, width, height });
  }
  if (!regions.length)
    throw toolError("INVALID_REGIONS", "Add at least one region.");
  if (regions.length > 50)
    throw toolError("INVALID_REGIONS", "At most 50 regions are supported.");
  return regions;
}

function validateRegionsInBounds(
  regions: Region[],
  width: number,
  height: number,
) {
  for (const region of regions) {
    if (region.x + region.width > width || region.y + region.height > height)
      throw toolError(
        "INVALID_REGIONS",
        `Region (${region.x}, ${region.y}, ${region.width}×${region.height}) extends outside the ${width}×${height} image.`,
      );
  }
}

type BrowserFaceDetector = {
  detect: (
    source: ImageBitmap | HTMLImageElement,
  ) => Promise<
    { boundingBox: { x: number; y: number; width: number; height: number } }[]
  >;
};

async function detectBrowserFaces(
  bytes: Uint8Array,
  mime: string,
): Promise<Region[] | null> {
  const scope = globalThis as unknown as {
    FaceDetector?: new (options?: {
      fastMode?: boolean;
      maxDetectedFaces?: number;
    }) => BrowserFaceDetector;
    createImageBitmap?: (source: Blob) => Promise<ImageBitmap>;
  };
  if (typeof scope.FaceDetector !== "function") return null;
  try {
    const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
    let source: ImageBitmap | null = null;
    if (typeof scope.createImageBitmap === "function") {
      source = await scope.createImageBitmap(blob);
    } else if (typeof Image !== "undefined") {
      const url = URL.createObjectURL(blob);
      try {
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const element = new Image();
          element.onload = () => resolve(element);
          element.onerror = () => reject(new Error("Image decode failed."));
          element.src = url;
        });
        source = image as unknown as ImageBitmap;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (!source) return null;
    const detector = new scope.FaceDetector({
      fastMode: true,
      maxDetectedFaces: 20,
    });
    const faces = await detector.detect(source);
    source.close?.();
    return faces
      .map((face) => ({
        x: Math.max(0, Math.floor(face.boundingBox.x)),
        y: Math.max(0, Math.floor(face.boundingBox.y)),
        width: Math.max(1, Math.ceil(face.boundingBox.width)),
        height: Math.max(1, Math.ceil(face.boundingBox.height)),
      }))
      .filter((region) => region.width > 2 && region.height > 2);
  } catch {
    return null;
  }
}

export function createIntelligenceTools(h: ImageHelpers): ToolDefinition[] {
  const { kit } = h;
  const f = kit.fixtures;
  const tools: ToolDefinition[] = [];

  tools.push(
    h.defineSingle({
      id: "image_remove_background",
      name: "Image background remover",
      slug: "remove-background",
      description:
        "Remove a background locally with the lightweight U²-Netp neural segmentation model (classical color-flood fallback available) and export transparent PNG output.",
      topics: ["analyze"],
      inputShape: {
        method: z.enum(["auto", "ai", "classical"]).default("auto"),
        tolerance: z.number().int().min(1).max(180).default(36),
        feather: z.number().int().min(0).max(12).default(2),
        backgroundColor: z.string().max(20).default("auto"),
        edgeConnected: z.boolean().default(true),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        backgroundColorHex: z.string().optional(),
        removedPixels: z.number().int().nonnegative().optional(),
        removedPercent: z.number().optional(),
        method: z.string().optional(),
        model: z.string().optional(),
        aiUsed: z.boolean().optional(),
        fallback: z.boolean().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        method: "auto",
        tolerance: 36,
        feather: 2,
        backgroundColor: "auto",
        edgeConnected: true,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("method", "Processing method", "select", [
          "auto",
          "ai",
          "classical",
        ]),
        field("tolerance", "Classical color tolerance (1–180)", "number"),
        field("feather", "Classical edge feather radius (0–12)", "number"),
        field("backgroundColor", "Classical background color (hex or auto)"),
        field(
          "edgeConnected",
          "Classical: only remove border-connected pixels",
          "boolean",
        ),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.3),
        });
        const method = String(input.method ?? "auto") as
          "auto" | "ai" | "classical";
        let cutout: typeof raster | null = null;
        let methodLabel = "classical-border-color-flood";
        let modelLabel = "None (classical border color flood)";
        let aiUsed = false;
        let fallback = false;
        const warnings: string[] = [];
        let removedPixels = 0;
        const requested = String(input.backgroundColor ?? "auto").trim();
        const backgroundColor =
          requested.toLowerCase() === "auto"
            ? undefined
            : engine.colorToRgb(requested);
        if (method !== "classical") {
          try {
            const neural = await engine.removeBackgroundNeural(raster, {
              environment: ctx.environment === "node" ? "node" : "browser",
              signal: ctx.signal,
              progress: (value) => ctx.progress(0.3 + value * 0.25),
            });
            cutout = neural.image;
            methodLabel = neural.method;
            modelLabel = neural.model;
            aiUsed = true;
            warnings.push(...neural.warnings);
          } catch (error) {
            if (ctx.signal?.aborted) throw error;
            const message =
              error instanceof Error ? error.message : "model unavailable";
            if (method === "ai")
              throw toolError(
                "AI_MODEL_UNAVAILABLE",
                `Neural background removal could not run: ${message}. Choose the classical method or retry.`,
              );
            fallback = true;
            warnings.push(
              `Neural background removal was unavailable (${message}); fell back to classical color-flood segmentation.`,
            );
          }
        }
        let estimatedHex: string | undefined;
        if (!cutout) {
          const result = engine.removeBackground(raster, {
            tolerance: Number(input.tolerance),
            feather: Number(input.feather),
            backgroundColor,
            edgeConnected: input.edgeConnected !== false,
          });
          cutout = result.image;
          removedPixels = result.removedPixels;
          const [r, g, b] = result.backgroundColor;
          estimatedHex = `#${[r, g, b]
            .map((value) => value.toString(16).padStart(2, "0"))
            .join("")}`;
          if (!fallback)
            warnings.push(
              "Classical local color-based segmentation was used (not a neural subject model). It works best on solid or near-solid backgrounds and can remove similarly colored foreground areas or miss complex/gradient backgrounds.",
            );
          warnings.push(
            "Review edges and transparent output carefully before using it for products or documents.",
          );
        } else {
          const total = cutout.width * cutout.height;
          for (let i = 3; i < cutout.data.length; i += 4)
            if (cutout.data[i]! === 0) removedPixels++;
          const bg =
            backgroundColor ??
            (typeof engine.estimateBackgroundColor === "function"
              ? engine.estimateBackgroundColor(raster)
              : ([255, 255, 255] as [number, number, number]));
          estimatedHex = `#${[bg[0], bg[1], bg[2]]
            .map((value) => Math.round(value).toString(16).padStart(2, "0"))
            .join("")}`;
          void total;
        }
        ctx.progress(0.75);
        const out = await engine.encodeRaster(cutout, {
          format: "png",
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "background-removed",
            "png",
          ),
          format: "png",
          mime: "image/png",
          width: cutout.width,
          height: cutout.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            backgroundColorHex: estimatedHex,
            removedPixels,
            removedPercent:
              Math.round(
                (removedPixels / (cutout.width * cutout.height)) * 10000,
              ) / 100,
            method: methodLabel,
            model: modelLabel,
            aiUsed,
            fallback,
            originalFormat: info.format,
            warnings,
          },
        };
      },
      timeoutMs: 90_000,
      processingOverrides: { wasm: true },
      notes: [
        "Default auto mode runs the local U²-Netp neural segmentation model (u2netp.onnx, Apache-2.0) via lazy onnxruntime-web assets; method=classical keeps border-connected color flood; auto falls back with an explicit warning if the model is unavailable.",
        "No external AI service or image upload is used. Review edges on complex scenes; neural output is a lightweight salient-object matte, not a guarantee of perfect hair/fine detail.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_change_background",
      name: "Change image background",
      slug: "change-background",
      description:
        "Replace a background with a solid color or gradient using the local U²-Netp neural cutout (or explicit classical color-flood fallback).",
      topics: ["analyze", "edit"],
      inputShape: {
        method: z.enum(["auto", "ai", "classical"]).default("auto"),
        backgroundColor: z.string().max(20).default("#ffffff"),
        color2: z.string().max(20).default("#d3fa72"),
        backgroundStyle: z.enum(["solid", "gradient"]).default("solid"),
        gradientDirection: z
          .enum(["vertical", "horizontal", "diagonal"])
          .default("vertical"),
        tolerance: z.number().int().min(1).max(180).default(36),
        feather: z.number().int().min(0).max(12).default(2),
        format: z.enum(["png", "jpeg", "webp"]).default("png"),
        quality: z.number().int().min(1).max(100).default(92),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        backgroundColor: z.string().optional(),
        color2: z.string().optional(),
        style: z.enum(["solid", "gradient"]).optional(),
        removedPercent: z.number().optional(),
        method: z.string().optional(),
        model: z.string().optional(),
        aiUsed: z.boolean().optional(),
        fallback: z.boolean().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        method: "auto",
        backgroundColor: "#ffffff",
        color2: "#d3fa72",
        backgroundStyle: "solid",
        gradientDirection: "vertical",
        tolerance: 36,
        feather: 2,
        format: "png",
        quality: 92,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("method", "Processing method", "select", [
          "auto",
          "ai",
          "classical",
        ]),
        field("backgroundColor", "Background color"),
        field("color2", "Gradient end color"),
        field("backgroundStyle", "Background style", "select", [
          "solid",
          "gradient",
        ]),
        field("gradientDirection", "Gradient direction", "select", [
          "vertical",
          "horizontal",
          "diagonal",
        ]),
        field("tolerance", "Classical color tolerance (1–180)", "number"),
        field("feather", "Classical edge feather radius (0–12)", "number"),
        field("format", "Output format", "select", ["png", "jpeg", "webp"]),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.25),
        });
        const method = String(input.method ?? "auto") as
          "auto" | "ai" | "classical";
        let cutout: typeof raster | null = null;
        let methodLabel = "classical-border-color-flood";
        let modelLabel = "None (classical border color flood)";
        let aiUsed = false;
        let fallback = false;
        let removedPercent = 0;
        const warnings: string[] = [];
        if (method !== "classical") {
          try {
            const neural = await engine.removeBackgroundNeural(raster, {
              environment: ctx.environment === "node" ? "node" : "browser",
              signal: ctx.signal,
              progress: (value) => ctx.progress(0.25 + value * 0.25),
            });
            cutout = neural.image;
            methodLabel = neural.method;
            modelLabel = neural.model;
            aiUsed = true;
            warnings.push(...neural.warnings);
            let removed = 0;
            for (let i = 3; i < cutout.data.length; i += 4)
              if (cutout.data[i]! === 0) removed++;
            removedPercent =
              Math.round((removed / (cutout.width * cutout.height)) * 10000) /
              100;
          } catch (error) {
            if (ctx.signal?.aborted) throw error;
            const message =
              error instanceof Error ? error.message : "model unavailable";
            if (method === "ai")
              throw toolError(
                "AI_MODEL_UNAVAILABLE",
                `Neural background removal could not run: ${message}. Choose the classical method or retry.`,
              );
            fallback = true;
            warnings.push(
              `Neural background removal was unavailable (${message}); fell back to classical color-flood segmentation.`,
            );
          }
        }
        if (!cutout) {
          const removed = engine.removeBackground(raster, {
            tolerance: Number(input.tolerance),
            feather: Number(input.feather),
          });
          cutout = removed.image;
          removedPercent =
            Math.round((removed.removedPixels / removed.totalPixels) * 10000) /
            100;
          if (!fallback)
            warnings.push(
              "Background replacement uses classical color segmentation (not a neural subject model); complex backgrounds or subject colors close to the background may need touch-up.",
            );
        }
        const c1 = engine.colorToRgb(
          String(input.backgroundColor ?? "#ffffff"),
        );
        const c2 = engine.colorToRgb(String(input.color2 ?? "#d3fa72"));
        const fill =
          input.backgroundStyle === "gradient"
            ? {
                type: "gradient" as const,
                color1: [c1[0], c1[1], c1[2], 255] as [
                  number,
                  number,
                  number,
                  number,
                ],
                color2: [c2[0], c2[1], c2[2], 255] as [
                  number,
                  number,
                  number,
                  number,
                ],
                direction: input.gradientDirection as
                  "vertical" | "horizontal" | "diagonal",
              }
            : {
                type: "color" as const,
                color: [c1[0], c1[1], c1[2], 255] as [
                  number,
                  number,
                  number,
                  number,
                ],
              };
        const composed = engine.replaceBackground(cutout, fill);
        const format = input.format as "png" | "jpeg" | "webp";
        const out = await engine.encodeRaster(composed, {
          format,
          quality: Number(input.quality),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "background-changed",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: composed.width,
          height: composed.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            backgroundColor: String(input.backgroundColor),
            color2: String(input.color2),
            style: input.backgroundStyle as "solid" | "gradient",
            removedPercent,
            method: `${methodLabel}+compositing`,
            model: modelLabel,
            aiUsed,
            fallback,
            originalFormat: info.format,
            warnings,
          },
        };
      },
      timeoutMs: 90_000,
      processingOverrides: { wasm: true },
      notes: [
        "Default auto mode runs local U²-Netp neural cutout (u2netp.onnx, Apache-2.0) and composites a solid color or two-color gradient; classical color-flood remains available; auto falls back with an explicit warning if the model is unavailable.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_make_transparent",
      name: "Make image transparent",
      slug: "make-transparent",
      description:
        "Turn a chosen color (or the estimated border background color) transparent with tolerance and soft-edge feathering.",
      topics: ["analyze", "edit"],
      inputShape: {
        color: z.string().max(20).default("auto"),
        tolerance: z.number().int().min(0).max(255).default(32),
        softness: z.number().int().min(1).max(128).default(24),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        removedColor: z.string().optional(),
        removedPixels: z.number().int().nonnegative().optional(),
        removedPercent: z.number().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        color: "auto",
        tolerance: 32,
        softness: 24,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("color", "Color to remove (hex or auto)"),
        field("tolerance", "Color tolerance (0–255)", "number"),
        field("softness", "Edge softness (1–128)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const requested = String(input.color ?? "auto").trim();
        const color =
          requested.toLowerCase() === "auto"
            ? undefined
            : engine.colorToRgb(requested);
        const result = engine.makeColorTransparent(raster, {
          color,
          tolerance: Number(input.tolerance),
          softness: Number(input.softness),
        });
        const out = await engine.encodeRaster(result.image, {
          format: "png",
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        const [r, g, b] = result.color;
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "transparent-image",
            "png",
          ),
          format: "png",
          mime: "image/png",
          width: result.image.width,
          height: result.image.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            removedColor: `#${[r, g, b]
              .map((value) => value.toString(16).padStart(2, "0"))
              .join("")}`,
            removedPixels: result.removedPixels,
            removedPercent:
              Math.round(
                (result.removedPixels / (info.width * info.height)) * 10000,
              ) / 100,
            originalFormat: info.format,
            warnings: [
              "Color-based transparency removes matching colors across the whole image, not an AI-recognized subject. Use the Background Remover for border-connected removal.",
            ],
          },
        };
      },
      notes: [
        "This is chroma-key style color-to-alpha transparency and is different from intelligent subject segmentation.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_upscale",
      name: "Image upscaler",
      slug: "upscale",
      description:
        "Upscale an image 2×, 3× or 4× with the local Swin2SR lightweight 2× neural model (and Lanczos3 remainder for 3×/4×) or explicit classical Lanczos3 interpolation.",
      topics: ["resize"],
      inputShape: {
        method: z.enum(["auto", "ai", "classical"]).default("auto"),
        scale: z.enum(["2", "3", "4"]).default("2"),
        sharpen: z.number().int().min(0).max(200).default(40),
        format: z.enum(FORMATS).default("auto"),
        quality: z.number().int().min(1).max(100).default(92),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        scale: z.number().optional(),
        method: z.string().optional(),
        model: z.string().optional(),
        aiUsed: z.boolean().optional(),
        fallback: z.boolean().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        method: "auto",
        scale: "2",
        sharpen: 40,
        format: "png",
        quality: 92,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("method", "Processing method", "select", [
          "auto",
          "ai",
          "classical",
        ]),
        field("scale", "Upscale factor", "select", ["2", "3", "4"]),
        field("sharpen", "Post-upscale sharpening (0–200)", "number"),
        field("format", "Output format", "select", FORMATS),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const scale = Number(input.scale);
        const method = String(input.method ?? "auto") as
          "auto" | "ai" | "classical";
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.2),
        });
        const width = raster.width * scale;
        const height = raster.height * scale;
        if (width > 12_000 || height > 12_000 || width * height > 16_000_000)
          throw toolError(
            "OUTPUT_TOO_LARGE",
            `Upscaling to ${width}×${height} exceeds the 12,000 px / 16 MP limit. Use a smaller scale or crop first.`,
          );
        let upscaled: typeof raster | null = null;
        let methodLabel = "lanczos3 + unsharp mask";
        let modelLabel = "None (classical Lanczos3 interpolation)";
        let aiUsed = false;
        let fallback = false;
        const warnings: string[] = [];
        if (method !== "classical") {
          try {
            const neural = await engine.upscaleNeural2x(raster, {
              environment: ctx.environment === "node" ? "node" : "browser",
              signal: ctx.signal,
              progress: (value) => ctx.progress(0.2 + value * 0.5),
            });
            aiUsed = true;
            modelLabel = neural.model;
            warnings.push(...neural.warnings);
            if (scale === 2) {
              upscaled = neural.image;
              methodLabel = neural.method;
            } else {
              const remainder = scale / 2;
              upscaled = engine.resizeHighQuality(neural.image, {
                width,
                height,
                lobes: 3,
              });
              methodLabel = "neural-swin2sr+lanczos3-remainder";
              warnings.push(
                `Two-stage ${scale}× upscale: Swin2SR neural 2× followed by a Lanczos3 ${remainder}× remainder; review for compounding artifacts.`,
              );
            }
          } catch (error) {
            if (ctx.signal?.aborted) throw error;
            const message =
              error instanceof Error ? error.message : "model unavailable";
            if (method === "ai")
              throw toolError(
                "AI_MODEL_UNAVAILABLE",
                `Neural upscaling could not run: ${message}. Choose the classical method or use a smaller image.`,
              );
            fallback = true;
            warnings.push(
              `Neural upscaling was unavailable (${message}); fell back to classical Lanczos3 interpolation.`,
            );
          }
        }
        if (!upscaled) {
          upscaled = engine.resizeHighQuality(raster, {
            width,
            height,
            lobes: 3,
          });
          methodLabel = "lanczos3 + unsharp mask";
          modelLabel = "None (classical Lanczos3 interpolation)";
          if (!fallback)
            warnings.push(
              "Classical Lanczos3 high-quality interpolation with no neural model was used; it cannot recover real detail absent from the source image.",
            );
          warnings.push("Very large outputs are rejected to protect memory.");
        }
        ctx.progress(0.75);
        if (Number(input.sharpen) > 0)
          upscaled = engine.sharpenImage(upscaled, Number(input.sharpen), 1);
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(upscaled, {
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
            "upscaled-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: upscaled.width,
          height: upscaled.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            scale,
            method: methodLabel,
            model: modelLabel,
            aiUsed,
            fallback,
            originalFormat: info.format,
            warnings,
          },
        };
      },
      timeoutMs: 180_000,
      complexity: "heavy",
      processingOverrides: { wasm: true },
      notes: [
        "Default auto mode uses the local Swin2SR lightweight 2× neural model (swin2sr_lightweight_x2.onnx, Apache-2.0) in overlapping 64×64 tiles via lazy onnxruntime-web assets; neural inference is limited to ≤100 tiles and 16 MP/12,000 px output.",
        "For 3×/4×, neural 2× is followed by Lanczos3 resampling for the remaining factor with an explicit two-stage warning. method=classical uses Lanczos3 + unsharp only. auto falls back with a warning if the model is unavailable.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_remove_object",
      name: "Image object remover",
      slug: "remove-object",
      description:
        "Remove unwanted regions with the local MI-GAN neural inpainting model (or explicit classical diffusion inpainting) — no generative AI service and no uploads.",
      topics: ["edit"],
      inputShape: {
        method: z.enum(["auto", "ai", "classical"]).default("auto"),
        regions: z
          .string()
          .max(20000)
          .default('[{"x":0,"y":0,"width":1,"height":1}]'),
        iterations: z.number().int().min(10).max(120).default(60),
        format: z.enum(FORMATS).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        regionCount: z.number().int().positive().optional(),
        iterations: z.number().int().positive().optional(),
        method: z.string().optional(),
        model: z.string().optional(),
        aiUsed: z.boolean().optional(),
        fallback: z.boolean().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        method: "auto",
        regions: '[{"x":0,"y":0,"width":1,"height":1}]',
        iterations: 30,
        format: "png",
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("method", "Processing method", "select", [
          "auto",
          "ai",
          "classical",
        ]),
        field("regions", "Regions JSON (use the visual editor)", "text"),
        field(
          "iterations",
          "Classical diffusion iterations (10–120)",
          "number",
        ),
        field("format", "Output format", "select", FORMATS),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const regions = parseRegions(String(input.regions ?? ""));
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        validateRegionsInBounds(regions, raster.width, raster.height);
        const method = String(input.method ?? "auto") as
          "auto" | "ai" | "classical";
        let filled: typeof raster | null = null;
        let methodLabel = "diffusion-relaxation-inpaint";
        let modelLabel = "None (classical diffusion/Laplace inpainting)";
        let aiUsed = false;
        let fallback = false;
        const warnings: string[] = [];
        if (method !== "classical") {
          try {
            const neural = await engine.inpaintRegionsNeural(raster, regions, {
              environment: ctx.environment === "node" ? "node" : "browser",
              signal: ctx.signal,
              progress: (value) => ctx.progress(value * 0.65),
            });
            filled = neural.image;
            methodLabel = neural.method;
            modelLabel = neural.model;
            aiUsed = true;
            warnings.push(...neural.warnings);
          } catch (error) {
            if (ctx.signal?.aborted) throw error;
            const message =
              error instanceof Error ? error.message : "model unavailable";
            if (method === "ai")
              throw toolError(
                "AI_MODEL_UNAVAILABLE",
                `Neural inpainting could not run: ${message}. Choose the classical method or retry.`,
              );
            fallback = true;
            warnings.push(
              `Neural inpainting was unavailable (${message}); fell back to classical diffusion-relaxation inpainting.`,
            );
          }
        }
        if (!filled) {
          filled = engine.inpaintRegions(raster, regions, {
            iterations: Number(input.iterations),
          });
          if (!fallback)
            warnings.push(
              "Classical diffusion inpainting was used (not a neural/generative model). It fills masked areas from surrounding pixels and works best for small objects on smooth or repetitive backgrounds.",
            );
          warnings.push(
            "Large objects, faces or complex textures may leave visible smudging. Review the result before sharing.",
          );
        }
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(filled, {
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
            "object-removed",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: filled.width,
          height: filled.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            regionCount: regions.length,
            iterations: Number(input.iterations),
            method: methodLabel,
            model: modelLabel,
            aiUsed,
            fallback,
            originalFormat: info.format,
            warnings,
          },
        };
      },
      timeoutMs: 180_000,
      complexity: "heavy",
      processingOverrides: { wasm: true },
      notes: [
        "Default auto mode uses the local MI-GAN inpainting model (migan_pipeline_v2.onnx, MIT, 28 MB) via lazy onnxruntime-web assets; pixels outside selected regions stay unchanged. method=classical keeps pure TypeScript diffusion/Laplace inpainting; auto falls back with an explicit warning if the model is unavailable.",
        "Longest image side is capped at 1024 px for neural inference (downscaled and composite-scaled back with a warning); review complex textures.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_pixelate",
      name: "Image pixelation tool",
      slug: "pixelate",
      description:
        "Pixelate an entire image or selected rectangular regions with adjustable mosaic block size for privacy or creative effects.",
      topics: ["edit"],
      inputShape: {
        blockSize: z.number().int().min(2).max(200).default(16),
        regions: z.string().max(20000).default(""),
        format: z.enum(FORMATS).default("auto"),
        quality: z.number().int().min(1).max(100).default(92),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        blockSize: z.number().int().positive().optional(),
        regionCount: z.number().int().nonnegative().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        blockSize: 8,
        regions: "",
        format: "png",
        quality: 92,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("blockSize", "Mosaic block size px (2–200)", "number"),
        field("regions", "Optional regions JSON (empty = whole image)"),
        field("format", "Output format", "select", FORMATS),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const regions = parseRegions(String(input.regions ?? ""), true);
        if (regions.length)
          validateRegionsInBounds(regions, raster.width, raster.height);
        const pixelated = engine.pixelateImage(
          raster,
          Number(input.blockSize),
          regions.length ? regions : undefined,
        );
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(pixelated, {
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
            "pixelated-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: pixelated.width,
          height: pixelated.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            blockSize: Number(input.blockSize),
            regionCount: regions.length,
            originalFormat: info.format,
            warnings: [
              "Pixelation replaces blocks with averaged colors in the exported pixels. Very small block sizes may still reveal sensitive details — inspect the result before sharing.",
            ],
          },
        };
      },
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_blur_face",
      name: "Face blur and privacy pixelation",
      slug: "blur-face",
      description:
        "Blur or pixelate selected regions for privacy, with optional automatic face detection only where the browser exposes the Shape Detection FaceDetector.",
      topics: ["edit"],
      inputShape: {
        mode: z.enum(["blur", "pixelate"]).default("blur"),
        radius: z.number().int().min(2).max(60).default(14),
        regions: z
          .string()
          .max(20000)
          .default('[{"x":0,"y":0,"width":1,"height":1}]'),
        autoDetect: z.boolean().default(false),
        format: z.enum(FORMATS).default("auto"),
        quality: z.number().int().min(1).max(100).default(92),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        mode: z.enum(["blur", "pixelate"]).optional(),
        regionCount: z.number().int().positive().optional(),
        autoDetectedCount: z.number().int().nonnegative().optional(),
        faceDetectorAvailable: z.boolean().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        mode: "blur",
        radius: 8,
        regions: '[{"x":0,"y":0,"width":1,"height":1}]',
        autoDetect: false,
        format: "png",
        quality: 92,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("mode", "Privacy effect", "select", ["blur", "pixelate"]),
        field("radius", "Blur radius / pixel block (2–60)", "number"),
        field("regions", "Regions JSON (use the visual editor)"),
        field(
          "autoDetect",
          "Auto-detect faces where the browser supports FaceDetector",
          "boolean",
        ),
        field("format", "Output format", "select", FORMATS),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const manual = parseRegions(String(input.regions ?? ""), true);
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        let regions = manual;
        const warnings: string[] = [];
        let autoDetectedCount = 0;
        let detectorAvailable = false;
        if (input.autoDetect) {
          const detected = await detectBrowserFaces(bytes, info.mime);
          detectorAvailable = detected !== null;
          if (detected === null) {
            warnings.push(
              "Automatic face detection is not available in this browser (the Shape Detection FaceDetector is not exposed). Add manual regions with the visual editor; manual regions are always used.",
            );
          } else {
            autoDetectedCount = detected.length;
            if (detected.length === 0)
              warnings.push(
                "Automatic face detection returned no faces. Add manual privacy regions to cover every sensitive area.",
              );
            regions = [...regions, ...detected];
          }
        }
        if (!regions.length)
          throw toolError(
            "NO_PRIVACY_REGIONS",
            "No regions are selected. Add at least one manual region or enable automatic face detection in a browser that supports it.",
          );
        validateRegionsInBounds(regions, raster.width, raster.height);
        const blurred =
          input.mode === "pixelate"
            ? engine.pixelateImage(raster, Number(input.radius), regions)
            : engine.blurRegions(raster, regions, Number(input.radius));
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(blurred, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        warnings.push(
          "The effect is applied to exported pixels. Mild blur or small pixel blocks may be partially reversible; there is no guarantee of anonymity. This tool never identifies people or performs biometric matching.",
        );
        if (input.autoDetect)
          warnings.push(
            "Automatic face detection (where available) can miss faces at angles, occlusions or small sizes — inspect the result before sharing.",
          );
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "privacy-protected",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: blurred.width,
          height: blurred.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            mode: input.mode as "blur" | "pixelate",
            regionCount: regions.length,
            autoDetectedCount,
            faceDetectorAvailable: detectorAvailable,
            originalFormat: info.format,
            warnings,
          },
        };
      },
      timeoutMs: 60_000,
      notes: [
        "Privacy processing is always applied to exported pixels, never as a removable overlay.",
        "No face recognition, identification or biometric matching is implemented. Manual regions always take priority; automatic FaceDetector is used only when the browser actually exposes it.",
      ],
    }),
  );

  tools.push(
    kit.define({
      id: "image_ocr",
      name: "Image text extractor (OCR)",
      slug: "ocr",
      category: "image",
      description:
        "Extract editable text from images locally with Tesseract.js WASM, installed multilingual models and optional orientation detection (OSD).",
      topics: ["analyze"],
      platforms: h.platformsLocal,
      environments: h.environmentsLocal,
      timeoutMs: 120_000,
      maxInputBytes: kit.maxLocalFileBytes + 500_000,
      maxOutputBytes: 4_000_000,
      input: h.withFileSource({
        language: z
          .enum([
            "eng",
            "spa",
            "fra",
            "deu",
            "ita",
            "por",
            "rus",
            "ara",
            "hin",
            "chi_sim",
            "jpn",
            "kor",
          ])
          .default("eng"),
        preprocess: z
          .enum(["grayscale", "high-contrast", "none"])
          .default("grayscale"),
        detectOrientation: z.boolean().default(true),
      }),
      output: h.looseOutput(
        z.object({
          text: z.string(),
          language: z.enum([
            "eng",
            "spa",
            "fra",
            "deu",
            "ita",
            "por",
            "rus",
            "ara",
            "hin",
            "chi_sim",
            "jpn",
            "kor",
          ]),
          languageName: z.string(),
          confidence: z.number(),
          wordCount: z.number().int().nonnegative(),
          lineCount: z.number().int().nonnegative(),
          preprocess: z.enum(["grayscale", "high-contrast", "none"]),
          osd: z.object({
            requested: z.boolean(),
            available: z.boolean(),
            orientationDegrees: z.number().nullable(),
            rotatedDegrees: z.number(),
            script: z.string().nullable(),
            scriptConfidence: z.number().nullable(),
            orientationConfidence: z.number().nullable(),
            note: z.string(),
          }),
          width: z.number().int().positive(),
          height: z.number().int().positive(),
          format: z.string(),
          size: z.number().int().nonnegative(),
          warnings: z.array(z.string()),
        }),
      ),
      example: {
        bytes: f.exampleOcrPngBytes,
        language: "eng",
        preprocess: "grayscale",
        detectOrientation: true,
      },
      fields: [
        field("bytes", "Image with text", "file"),
        field("language", "OCR language (installed)", "select", [
          "eng",
          "spa",
          "fra",
          "deu",
          "ita",
          "por",
          "rus",
          "ara",
          "hin",
          "chi_sim",
          "jpn",
          "kor",
        ]),
        field("preprocess", "Preprocess", "select", [
          "grayscale",
          "high-contrast",
          "none",
        ]),
        field(
          "detectOrientation",
          "Detect orientation with OSD and rotate upright before OCR",
          "boolean",
        ),
      ],
      execute: async (input, ctx) => {
        const bytes = await h.readBytes(input, ctx);
        const engine = await import("@utilora/image-engine");
        const info = engine.inspectImage(bytes);
        const result = await engine.ocrImage(bytes, {
          language: input.language,
          preprocess: input.preprocess,
          detectOrientation: input.detectOrientation,
          progress: ctx.progress,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          ...result,
          width: info.width,
          height: info.height,
          format: info.format,
          size: info.size,
        };
      },
      processing: {
        ...h.localFile,
        wasm: true,
        workerCompatible: false,
        complexity: "heavy",
        timeout: 120_000,
        notes: [
          "Twelve tessdata_fast models are installed and tested (eng, spa, fra, deu, ita, por, rus, ara, hin, chi_sim, jpn, kor) plus osd for orientation detection.",
          "Tesseract worker, WASM core and the selected language/OSD model load lazily from same-origin /ocr assets in the browser. No image data leaves the device.",
          "OSD rotation is a best-effort guide on clear text; always proofread output. Accuracy depends on resolution, contrast, script and fonts.",
        ],
      } as never,
    }),
  );

  return tools;
}
