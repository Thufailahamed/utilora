import { z } from "../zod-setup.ts";
import type { ToolDefinition } from "../index.ts";
import {
  field,
  mimeForFormat,
  safeOutName,
  toolError,
  type ImageHelpers,
  type ImageRunContext,
} from "./helpers.ts";

const FORMATS = ["auto", "png", "jpeg", "webp"] as const;
const ANCHORS = [
  "top-left",
  "top",
  "top-right",
  "left",
  "center",
  "right",
  "bottom-left",
  "bottom",
  "bottom-right",
] as const;
const COLLAGE_LAYOUTS = [
  "auto",
  "2-horizontal",
  "2-vertical",
  "3-horizontal",
  "3-featured",
  "4-grid",
  "5-grid",
  "6-grid",
  "9-grid",
] as const;

function resolveFormat(requested: string, original: string) {
  if (requested !== "auto") return requested as "png" | "jpeg" | "webp";
  if (original === "jpeg" || original === "png" || original === "webp")
    return original;
  return "png";
}

export function createCreativeTools(h: ImageHelpers): ToolDefinition[] {
  const { kit } = h;
  const f = kit.fixtures;
  const tools: ToolDefinition[] = [];

  type MultiRunResult = {
    bytes: Uint8Array;
    filename: string;
    format: string;
    mime?: string;
    width: number;
    height: number;
    originalWidth: number;
    originalHeight: number;
    originalSize?: number;
    extra?: Record<string, unknown>;
    warnings?: string[];
  };

  function defineMultiTool(spec: {
    id: string;
    name: string;
    slug: string;
    description: string;
    topics: string[];
    minFiles: number;
    maxFiles: number;
    inputShape: z.ZodRawShape;
    example: Record<string, unknown>;
    fields: ReturnType<typeof field>[];
    outputExtras?: z.ZodRawShape;
    run: (args: {
      files: { name: string; bytes: Uint8Array }[];
      input: Record<string, unknown>;
      ctx: ImageRunContext["ctx"];
      engine: ImageRunContext["engine"];
    }) => Promise<MultiRunResult>;
    timeoutMs?: number;
    complexity?: "medium" | "heavy";
    notes?: string[];
  }) {
    const input = z.object({
      files: z.array(h.multiFileItem).min(spec.minFiles).max(spec.maxFiles),
      ...spec.inputShape,
    });
    const output = h.looseOutput(
      h.withOutputFile(
        h.baseOutputShape({
          ...(spec.outputExtras ?? {}),
        }),
      ),
    );
    return kit.define({
      id: spec.id,
      name: spec.name,
      slug: spec.slug,
      category: "image",
      description: spec.description,
      topics: spec.topics,
      platforms: h.platformsLocal,
      environments: h.environmentsLocal,
      timeoutMs: spec.timeoutMs ?? 90_000,
      maxInputBytes:
        kit.maxLocalFileBytes * Math.min(spec.maxFiles, 6) + 1_000_000,
      maxOutputBytes: 48_000_000,
      input,
      output,
      example: spec.example as z.input<typeof input>,
      fields: spec.fields,
      execute: async (parsed, ctx) => {
        const inputData = parsed as Record<string, unknown>;
        const rawFiles = inputData.files as {
          name: string;
          bytes?: unknown;
          fileId?: string;
        }[];
        const files = await h.readFileList(rawFiles, ctx);
        const engine = await import("@utilora/image-engine");
        const firstInfo = engine.inspectImage(files[0]!.bytes);
        const result = await spec.run({
          files,
          input: inputData,
          ctx,
          engine,
        });
        const mime = result.mime ?? mimeForFormat(result.format);
        const file = await h.emitFile(
          ctx,
          result.bytes,
          result.filename,
          mime,
          result.format,
        );
        return {
          ...file,
          width: result.width,
          height: result.height,
          originalWidth: result.originalWidth || firstInfo.width,
          originalHeight: result.originalHeight || firstInfo.height,
          originalSize:
            result.originalSize ??
            files.reduce((sum, item) => sum + item.bytes.length, 0),
          ...(result.extra ?? {}),
          ...(result.warnings ? { warnings: result.warnings } : {}),
        };
      },
      processing: {
        ...h.localFile,
        complexity: spec.complexity ?? "medium",
        ...(spec.notes ? { notes: spec.notes } : {}),
      },
    }) as unknown as ToolDefinition;
  }

  /* 63. Photo collage maker */
  tools.push(
    defineMultiTool({
      id: "photo_collage",
      name: "Photo collage maker",
      slug: "collage",
      description:
        "Combine 1 to 9 photos into a clean collage with reusable layouts, spacing, rounded corners, margins and custom background.",
      topics: ["creative"],
      minFiles: 1,
      maxFiles: 9,
      inputShape: {
        layout: z.enum(COLLAGE_LAYOUTS).default("auto"),
        width: z.number().int().min(64).max(6000).default(1600),
        height: z.number().int().min(64).max(6000).default(1600),
        spacingPx: z.number().int().min(0).max(200).default(16),
        outerMarginPx: z.number().int().min(0).max(300).default(24),
        backgroundColor: z.string().max(20).default("#ffffff"),
        cornerRadiusPx: z.number().int().min(0).max(300).default(16),
        fit: z.enum(["cover", "contain", "stretch"]).default("cover"),
        format: z.enum(["png", "jpeg", "webp"]).default("jpeg"),
        quality: z.number().int().min(1).max(100).default(90),
      },
      example: {
        files: [
          { name: "photo-a.png", bytes: f.examplePngBytes },
          { name: "photo-b.png", bytes: f.examplePngAltBytes },
        ],
        layout: "2-horizontal",
        width: 240,
        height: 140,
        spacingPx: 8,
        outerMarginPx: 8,
        backgroundColor: "#ffffff",
        cornerRadiusPx: 8,
        fit: "cover",
        format: "png",
        quality: 90,
      },
      fields: [
        field("files", "Photos (1–9, reorder freely)", "file"),
        field("layout", "Layout", "select", COLLAGE_LAYOUTS),
        field("width", "Canvas width px", "number"),
        field("height", "Canvas height px", "number"),
        field("spacingPx", "Gap between photos px", "number"),
        field("outerMarginPx", "Outer margin px", "number"),
        field("backgroundColor", "Background color"),
        field("cornerRadiusPx", "Cell corner radius px", "number"),
        field("fit", "Photo fit", "select", ["cover", "contain", "stretch"]),
        field("format", "Output format", "select", ["png", "jpeg", "webp"]),
        field("quality", "Quality (1–100)", "number"),
      ],
      outputExtras: {
        layout: z.string().optional(),
        photoCount: z.number().int().positive().optional(),
      },
      run: async ({ files, input, ctx, engine }) => {
        const images = [];
        for (const [index, file] of files.entries()) {
          images.push(
            await engine.decodeRaster(file.bytes, {
              environment: ctx.environment,
              signal: ctx.signal,
            }),
          );
          ctx.progress(0.1 + ((index + 1) / files.length) * 0.4);
        }
        const width = Number(input.width);
        const height = Number(input.height);
        const collage = await engine.makeCollage(images, {
          layout: input.layout as (typeof COLLAGE_LAYOUTS)[number],
          width,
          height,
          spacingPx: Number(input.spacingPx),
          outerMarginPx: Number(input.outerMarginPx),
          backgroundColor: String(input.backgroundColor ?? "#ffffff"),
          cornerRadiusPx: Number(input.cornerRadiusPx),
          fit: input.fit as "cover" | "contain" | "stretch",
        });
        ctx.progress(0.75);
        const format = input.format as "png" | "jpeg" | "webp";
        const out = await engine.encodeRaster(collage, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(
            String(input.backgroundColor ?? "#ffffff"),
          ),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: `photo-collage.${format === "jpeg" ? "jpg" : format}`,
          format,
          width: collage.width,
          height: collage.height,
          originalWidth: images[0]!.width,
          originalHeight: images[0]!.height,
          extra: {
            layout: input.layout,
            photoCount: files.length,
          },
        };
      },
      notes: [
        "Layouts are original Utilora grids rendered at export resolution; cover crops cell edges, contain keeps whole images with background.",
      ],
    }),
  );

  /* 64. Image watermark tool */
  tools.push(
    h.defineSingle({
      id: "image_watermark",
      name: "Image watermark tool",
      slug: "watermark",
      description:
        "Add a single or tiled text watermark with position, opacity, size, rotation, color, outline, shadow and background controls.",
      topics: ["edit", "creative"],
      inputShape: {
        text: z.string().min(1).max(200).default("UTILORA"),
        position: z.enum(ANCHORS).default("bottom-right"),
        opacity: z.number().min(0.02).max(1).default(0.35),
        fontSizePercent: z.number().min(1).max(50).default(7),
        color: z.string().max(20).default("#ffffff"),
        rotation: z.number().min(-180).max(180).default(0),
        tile: z.boolean().default(false),
        marginPercent: z.number().min(0).max(25).default(4),
        fontFamily: z
          .enum(["sans-serif", "serif", "monospace"])
          .default("sans-serif"),
        strokeColor: z.string().max(20).default(""),
        strokeWidth: z.number().min(0).max(20).default(0),
        shadow: z.boolean().default(false),
        backgroundColor: z.string().max(20).default(""),
        format: z.enum(FORMATS).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        watermarkText: z.string().optional(),
        tile: z.boolean().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        text: "UTILORA",
        position: "bottom-right",
        opacity: 0.5,
        fontSizePercent: 20,
        color: "#ffffff",
        rotation: 0,
        tile: false,
        marginPercent: 4,
        fontFamily: "sans-serif",
        strokeColor: "",
        strokeWidth: 0,
        shadow: false,
        backgroundColor: "",
        format: "png",
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("text", "Watermark text"),
        field("position", "Position", "select", ANCHORS),
        field("opacity", "Opacity (0.02–1)", "number"),
        field("fontSizePercent", "Font size (% of height)", "number"),
        field("color", "Text color"),
        field("rotation", "Rotation degrees", "number"),
        field("tile", "Repeat as tile pattern", "boolean"),
        field("marginPercent", "Margin (% of short side)", "number"),
        field("fontFamily", "Font", "select", [
          "sans-serif",
          "serif",
          "monospace",
        ]),
        field("strokeColor", "Outline color (optional)"),
        field("strokeWidth", "Outline width", "number"),
        field("shadow", "Text shadow", "boolean"),
        field("backgroundColor", "Text background (optional)"),
        field("format", "Output format", "select", FORMATS),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const text = String(input.text ?? "").trim();
        if (!text) throw toolError("INVALID_INPUT", "Enter watermark text.");
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const marked = await engine.watermarkImage(raster, {
          text,
          position: input.position as
            | "top-left"
            | "top"
            | "top-right"
            | "left"
            | "center"
            | "right"
            | "bottom-left"
            | "bottom"
            | "bottom-right",
          opacity: Number(input.opacity),
          fontSizePercent: Number(input.fontSizePercent),
          color: String(input.color ?? "#ffffff"),
          rotation: Number(input.rotation),
          tile: Boolean(input.tile),
          marginPercent: Number(input.marginPercent),
          fontFamily: input.fontFamily as "sans-serif" | "serif" | "monospace",
          strokeColor: String(input.strokeColor ?? "") || undefined,
          strokeWidth: Number(input.strokeWidth),
          shadow: Boolean(input.shadow),
          backgroundColor: String(input.backgroundColor ?? "") || undefined,
        });
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(marked, {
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
            "watermarked-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: marked.width,
          height: marked.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            watermarkText: text,
            tile: Boolean(input.tile),
            originalFormat: info.format,
          },
        };
      },
      notes: [
        "Watermark size is a percentage of image height so batch watermarking stays proportional across different image dimensions.",
        "Text is rendered with system fonts via Canvas 2D; font metrics can vary slightly between operating systems and browsers.",
      ],
    }),
  );

  /* 65. Add text to image */
  tools.push(
    h.defineSingle({
      id: "image_add_text",
      name: "Add text to image",
      slug: "add-text",
      description:
        "Place stylish text on an image with font size, weight, color, alignment, rotation, outline, shadow, background box and wrapping controls.",
      topics: ["edit", "creative"],
      inputShape: {
        text: z.string().min(1).max(1000).default("Hello Utilora"),
        xPercent: z.number().min(0).max(100).default(50),
        yPercent: z.number().min(0).max(100).default(50),
        fontSizePercent: z.number().min(1).max(50).default(10),
        color: z.string().max(20).default("#ffffff"),
        opacity: z.number().min(0.02).max(1).default(1),
        align: z.enum(["left", "center", "right"]).default("center"),
        baseline: z.enum(["top", "middle", "bottom"]).default("middle"),
        rotation: z.number().min(-180).max(180).default(0),
        fontFamily: z
          .enum(["sans-serif", "serif", "monospace"])
          .default("sans-serif"),
        fontWeight: z.enum(["normal", "bold", "800", "900"]).default("bold"),
        strokeColor: z.string().max(20).default(""),
        strokeWidth: z.number().min(0).max(30).default(0),
        shadow: z.boolean().default(false),
        backgroundColor: z.string().max(20).default(""),
        maxWidthPercent: z.number().min(10).max(100).default(90),
        lineHeight: z.number().min(0.8).max(2.5).default(1.15),
        uppercase: z.boolean().default(false),
        format: z.enum(FORMATS).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        textLength: z.number().int().nonnegative().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        text: "Hello Utilora",
        xPercent: 50,
        yPercent: 50,
        fontSizePercent: 22,
        color: "#ffffff",
        opacity: 1,
        align: "center",
        baseline: "middle",
        rotation: 0,
        fontFamily: "sans-serif",
        fontWeight: "bold",
        strokeColor: "#000000",
        strokeWidth: 1,
        shadow: false,
        backgroundColor: "",
        maxWidthPercent: 90,
        lineHeight: 1.15,
        uppercase: false,
        format: "png",
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("text", "Text"),
        field("xPercent", "Horizontal position (% width)", "number"),
        field("yPercent", "Vertical position (% height)", "number"),
        field("fontSizePercent", "Font size (% of height)", "number"),
        field("color", "Text color"),
        field("opacity", "Opacity (0.02–1)", "number"),
        field("align", "Horizontal align", "select", [
          "left",
          "center",
          "right",
        ]),
        field("baseline", "Vertical anchor", "select", [
          "top",
          "middle",
          "bottom",
        ]),
        field("rotation", "Rotation degrees", "number"),
        field("fontFamily", "Font family", "select", [
          "sans-serif",
          "serif",
          "monospace",
        ]),
        field("fontWeight", "Font weight", "select", [
          "normal",
          "bold",
          "800",
          "900",
        ]),
        field("strokeColor", "Outline color (optional)"),
        field("strokeWidth", "Outline width", "number"),
        field("shadow", "Drop shadow", "boolean"),
        field("backgroundColor", "Text box background (optional)"),
        field("maxWidthPercent", "Wrap width (% of image)", "number"),
        field("lineHeight", "Line height multiplier", "number"),
        field("uppercase", "Uppercase", "boolean"),
        field("format", "Output format", "select", FORMATS),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const text = String(input.text ?? "");
        if (!text.trim()) throw toolError("INVALID_INPUT", "Enter some text.");
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const rendered = await engine.drawTextOnImage(raster, [
          {
            text,
            xPercent: Number(input.xPercent),
            yPercent: Number(input.yPercent),
            fontSizePercent: Number(input.fontSizePercent),
            color: String(input.color ?? "#ffffff"),
            opacity: Number(input.opacity),
            align: input.align as "left" | "center" | "right",
            baseline: input.baseline as "top" | "middle" | "bottom",
            rotation: Number(input.rotation),
            fontFamily: input.fontFamily as
              "sans-serif" | "serif" | "monospace",
            fontWeight: input.fontWeight as "normal" | "bold" | "800" | "900",
            strokeColor: String(input.strokeColor ?? "") || undefined,
            strokeWidth: Number(input.strokeWidth),
            shadow: Boolean(input.shadow),
            backgroundColor: String(input.backgroundColor ?? "") || undefined,
            maxWidthPercent: Number(input.maxWidthPercent),
            lineHeight: Number(input.lineHeight),
            uppercase: Boolean(input.uppercase),
          },
        ]);
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(rendered, {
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
            "text-on-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: rendered.width,
          height: rendered.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: { textLength: text.length, originalFormat: info.format },
        };
      },
    }),
  );

  /* 66. Add border to image */
  tools.push(
    h.defineSingle({
      id: "image_add_border",
      name: "Add border to image",
      slug: "add-border",
      description:
        "Add a crisp solid border inside the image or around the outside with configurable thickness and color.",
      topics: ["edit", "creative"],
      inputShape: {
        borderWidth: z.number().int().min(1).max(500).default(24),
        color: z.string().max(20).default("#181818"),
        style: z.enum(["inside", "outside"]).default("inside"),
        format: z.enum(FORMATS).default("auto"),
        quality: z.number().int().min(1).max(100).default(92),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        borderWidth: z.number().int().positive().optional(),
        style: z.enum(["inside", "outside"]).optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        borderWidth: 2,
        color: "#181818",
        style: "inside",
        format: "png",
        quality: 92,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("borderWidth", "Border width px (1–500)", "number"),
        field("color", "Border color"),
        field("style", "Border style", "select", ["inside", "outside"]),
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
        const color = engine.colorToRgb(String(input.color ?? "#181818"));
        const bordered = engine.addBorder(raster, {
          width: Number(input.borderWidth),
          color: [color[0], color[1], color[2], 255],
          mode: input.style as "inside" | "outside",
        });
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(bordered, {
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
            "bordered-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: bordered.width,
          height: bordered.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            borderWidth: Number(input.borderWidth),
            style: input.style as "inside" | "outside",
            originalFormat: info.format,
          },
        };
      },
    }),
  );

  /* 67. Add rounded corners */
  tools.push(
    h.defineSingle({
      id: "image_rounded_corners",
      name: "Add rounded corners to image",
      slug: "rounded-corners",
      description:
        "Apply anti-aliased rounded corners with transparent outside pixels — ideal for cards, previews and product tiles.",
      topics: ["edit", "creative"],
      inputShape: {
        radiusPx: z.number().int().min(0).max(2000).default(32),
        format: z.enum(["png", "webp"]).default("png"),
        quality: z.number().int().min(1).max(100).default(92),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        radiusPx: z.number().int().nonnegative().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        radiusPx: 1,
        format: "png",
        quality: 92,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("radiusPx", "Corner radius px", "number"),
        field("format", "Output format (alpha required)", "select", [
          "png",
          "webp",
        ]),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const rounded = engine.applyRoundedCorners(
          raster,
          Number(input.radiusPx),
        );
        const format = input.format as "png" | "webp";
        const out = await engine.encodeRaster(rounded, {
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
            "rounded-corners",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: rounded.width,
          height: rounded.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            radiusPx: Number(input.radiusPx),
            originalFormat: info.format,
          },
        };
      },
      timeoutMs: 60_000,
      notes: [
        "Corner pixels become transparent; use PNG or WebP output to keep transparency.",
      ],
    }),
  );

  /* 68. Combine images */
  tools.push(
    defineMultiTool({
      id: "image_combine",
      name: "Combine images",
      slug: "combine",
      description:
        "Join 2–9 images horizontally, vertically or in a grid with spacing, background color, alignment and optional size matching.",
      topics: ["creative"],
      minFiles: 2,
      maxFiles: 9,
      inputShape: {
        direction: z
          .enum(["horizontal", "vertical", "grid"])
          .default("horizontal"),
        columns: z.number().int().min(1).max(8).default(2),
        gapPx: z.number().int().min(0).max(200).default(16),
        backgroundColor: z.string().max(20).default("#ffffff"),
        matchSize: z.boolean().default(true),
        thicknessPx: z.number().int().min(0).max(4000).default(0),
        align: z.enum(["center", "start", "end"]).default("center"),
        format: z.enum(["png", "jpeg", "webp"]).default("png"),
        quality: z.number().int().min(1).max(100).default(90),
      },
      example: {
        files: [
          { name: "left.png", bytes: f.examplePngBytes },
          { name: "right.png", bytes: f.examplePngAltBytes },
        ],
        direction: "horizontal",
        columns: 2,
        gapPx: 4,
        backgroundColor: "#ffffff",
        matchSize: true,
        thicknessPx: 0,
        align: "center",
        format: "png",
        quality: 90,
      },
      fields: [
        field("files", "Images to combine (2–9)", "file"),
        field("direction", "Direction", "select", [
          "horizontal",
          "vertical",
          "grid",
        ]),
        field("columns", "Grid columns (1–8)", "number"),
        field("gapPx", "Gap px", "number"),
        field("backgroundColor", "Background color"),
        field("matchSize", "Match cross-axis size", "boolean"),
        field("thicknessPx", "Target thickness px (0 = largest)", "number"),
        field("align", "Alignment", "select", ["center", "start", "end"]),
        field("format", "Output format", "select", ["png", "jpeg", "webp"]),
        field("quality", "Quality (1–100)", "number"),
      ],
      outputExtras: {
        direction: z.string().optional(),
        imageCount: z.number().int().positive().optional(),
      },
      run: async ({ files, input, ctx, engine }) => {
        const images = [];
        for (const file of files) {
          images.push(
            await engine.decodeRaster(file.bytes, {
              environment: ctx.environment,
              signal: ctx.signal,
            }),
          );
        }
        const combined = await engine.combineImages(images, {
          direction: input.direction as "horizontal" | "vertical" | "grid",
          columns: Number(input.columns),
          gapPx: Number(input.gapPx),
          backgroundColor: String(input.backgroundColor ?? "#ffffff"),
          matchSize: Boolean(input.matchSize),
          thicknessPx: Number(input.thicknessPx) || undefined,
          align: input.align as "center" | "start" | "end",
        });
        const format = input.format as "png" | "jpeg" | "webp";
        const out = await engine.encodeRaster(combined, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(
            String(input.backgroundColor ?? "#ffffff"),
          ),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: `combined-image.${format === "jpeg" ? "jpg" : format}`,
          format,
          width: combined.width,
          height: combined.height,
          originalWidth: images[0]!.width,
          originalHeight: images[0]!.height,
          extra: { direction: input.direction, imageCount: files.length },
        };
      },
    }),
  );

  /* 69. Split image into grid */
  tools.push(
    h.defineSingle({
      id: "image_split_grid",
      name: "Split image into grid",
      slug: "split-grid",
      description:
        "Slice an image into a columns × rows grid of separate image tiles with optional trim and overlap, packaged in a ZIP archive.",
      topics: ["creative"],
      inputShape: {
        columns: z.number().int().min(1).max(12).default(3),
        rows: z.number().int().min(1).max(12).default(3),
        overlapPx: z.number().int().min(0).max(64).default(0),
        trimPx: z.number().int().min(0).max(500).default(0),
        format: z.enum(["png", "jpeg", "webp"]).default("png"),
        quality: z.number().int().min(1).max(100).default(92),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        columns: z.number().int().positive().optional(),
        rows: z.number().int().positive().optional(),
        tileCount: z.number().int().positive().optional(),
        tileWidth: z.number().int().positive().optional(),
        tileHeight: z.number().int().positive().optional(),
        entries: z
          .array(
            z.object({
              name: z.string(),
              size: z.number().int().nonnegative(),
            }),
          )
          .max(144)
          .optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        columns: 2,
        rows: 2,
        overlapPx: 0,
        trimPx: 0,
        format: "png",
        quality: 92,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("columns", "Columns (1–12)", "number"),
        field("rows", "Rows (1–12)", "number"),
        field("overlapPx", "Overlap px per tile edge (0–64)", "number"),
        field("trimPx", "Trim border px before splitting", "number"),
        field("format", "Tile format", "select", ["png", "jpeg", "webp"]),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "ZIP filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const split = await engine.splitImageGrid(raster, {
          columns: Number(input.columns),
          rows: Number(input.rows),
          overlapPx: Number(input.overlapPx),
          trimPx: Number(input.trimPx),
        });
        const format = input.format as "png" | "jpeg" | "webp";
        const background = engine.colorToRgb("#ffffff");
        const zipFiles: { name: string; bytes: Uint8Array }[] = [];
        for (const [index, tile] of split.tiles.entries()) {
          const encoded = await engine.encodeRaster(tile.image, {
            format,
            quality: Number(input.quality),
            background,
            environment: ctx.environment,
            signal: ctx.signal,
          });
          zipFiles.push({
            name: `tile-r${tile.row}-c${tile.column}.${
              format === "jpeg" ? "jpg" : format
            }`,
            bytes: encoded,
          });
          ctx.progress(0.2 + ((index + 1) / split.tiles.length) * 0.7);
        }
        const zip = await h.zipBytes(zipFiles);
        ctx.progress(1);
        return {
          bytes: zip,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "split-image",
            "zip",
          ),
          format: "zip",
          mime: "application/zip",
          width: split.tiles[0]!.image.width,
          height: split.tiles[0]!.image.height,
          originalWidth: info.width,
          originalHeight: info.height,
          originalSize: bytes.length,
          extra: {
            columns: split.columns,
            rows: split.rows,
            tileCount: split.tiles.length,
            tileWidth: split.tiles[0]!.image.width,
            tileHeight: split.tiles[0]!.image.height,
            entries: zipFiles.map((file) => ({
              name: file.name,
              size: file.bytes.length,
            })),
          },
        };
      },
      timeoutMs: 120_000,
      notes: [
        "Tiles are exported individually inside a ZIP archive. Overlap intentionally duplicates edge pixels for seamless stitching.",
      ],
    }),
  );

  /* 70. Meme generator */
  tools.push(
    h.defineSingle({
      id: "meme_generator",
      name: "Meme generator",
      slug: "meme-generator",
      description:
        "Create memes with bold uppercase top and bottom captions, automatic font fitting, outline and custom text styling.",
      topics: ["creative"],
      inputShape: {
        topText: z.string().max(200).default("TOP TEXT"),
        bottomText: z.string().max(200).default("BOTTOM TEXT"),
        fontSizePercent: z.number().min(4).max(22).default(10),
        textColor: z.string().max(20).default("#ffffff"),
        strokeColor: z.string().max(20).default("#000000"),
        strokeWidthPercent: z.number().min(0).max(3).default(0.8),
        uppercase: z.boolean().default(true),
        fontFamily: z
          .enum(["sans-serif", "serif", "monospace"])
          .default("sans-serif"),
        paddingPercent: z.number().min(1).max(20).default(4),
        format: z.enum(["jpeg", "png", "webp"]).default("jpeg"),
        quality: z.number().int().min(1).max(100).default(90),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        topText: z.string().optional(),
        bottomText: z.string().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        topText: "TOP TEXT",
        bottomText: "BOTTOM TEXT",
        fontSizePercent: 20,
        textColor: "#ffffff",
        strokeColor: "#000000",
        strokeWidthPercent: 0.8,
        uppercase: true,
        fontFamily: "sans-serif",
        paddingPercent: 4,
        format: "png",
        quality: 90,
      },
      fields: [
        field("bytes", "Meme image", "file"),
        field("topText", "Top text"),
        field("bottomText", "Bottom text"),
        field("fontSizePercent", "Font size (% of height)", "number"),
        field("textColor", "Text color"),
        field("strokeColor", "Outline color"),
        field("strokeWidthPercent", "Outline width (% of height)", "number"),
        field("uppercase", "Uppercase", "boolean"),
        field("fontFamily", "Font family", "select", [
          "sans-serif",
          "serif",
          "monospace",
        ]),
        field("paddingPercent", "Edge padding (%)", "number"),
        field("format", "Output format", "select", ["jpeg", "png", "webp"]),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        if (
          !String(input.topText ?? "").trim() &&
          !String(input.bottomText ?? "").trim()
        )
          throw toolError(
            "INVALID_INPUT",
            "Enter top text, bottom text or both.",
          );
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const meme = await engine.makeMeme(raster, {
          topText: String(input.topText ?? ""),
          bottomText: String(input.bottomText ?? ""),
          fontSizePercent: Number(input.fontSizePercent),
          textColor: String(input.textColor ?? "#ffffff"),
          strokeColor: String(input.strokeColor ?? "#000000"),
          strokeWidthPercent: Number(input.strokeWidthPercent),
          uppercase: Boolean(input.uppercase),
          fontFamily: input.fontFamily as "sans-serif" | "serif" | "monospace",
          paddingPercent: Number(input.paddingPercent),
        });
        const format = input.format as "jpeg" | "png" | "webp";
        const out = await engine.encodeRaster(meme, {
          format,
          quality: Number(input.quality),
          background: [0, 0, 0],
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "meme",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: meme.width,
          height: meme.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            topText: String(input.topText ?? ""),
            bottomText: String(input.bottomText ?? ""),
            originalFormat: info.format,
          },
        };
      },
      notes: [
        "Captions are fitted automatically to the image width using a system bold sans-serif font with a classic outline.",
      ],
    }),
  );

  return tools;
}
