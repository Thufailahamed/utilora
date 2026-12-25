import { z } from "../zod-setup.ts";
import type { ToolDefinition } from "../index.ts";
import {
  field,
  mimeForFormat,
  safeOutName,
  toolError,
  type ImageHelpers,
} from "./helpers.ts";

const SOCIAL_PRESET_IDS = [
  "instagram-post-square",
  "instagram-post-portrait",
  "instagram-post-tall",
  "instagram-post-landscape",
  "instagram-story",
  "instagram-profile",
  "facebook-profile",
  "facebook-cover",
  "facebook-link",
  "facebook-story",
  "youtube-thumbnail-hd",
  "youtube-thumbnail-4k",
  "youtube-shorts",
  "youtube-banner",
  "youtube-profile",
  "tiktok-video",
  "tiktok-square",
  "linkedin-profile",
  "linkedin-cover",
  "linkedin-company-cover",
  "linkedin-post",
  "pinterest-pin",
  "x-header",
  "x-profile",
  "x-post",
  "open-graph",
  "whatsapp-status",
] as const;
const SOCIAL_PRESET_CHOICES = [...SOCIAL_PRESET_IDS, "custom"] as const;

const PASSPORT_IDS = [
  "us-passport",
  "uk-passport",
  "canada-passport",
  "australia-passport",
  "india-passport",
  "sri-lanka-passport",
  "uae-passport",
  "schengen-visa",
  "custom",
] as const;

function hexToRgba(hex: string, alpha = 255): [number, number, number, number] {
  const value = hex.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(value))
    return [
      parseInt(value[0]! + value[0]!, 16),
      parseInt(value[1]! + value[1]!, 16),
      parseInt(value[2]! + value[2]!, 16),
      alpha,
    ];
  if (/^[0-9a-f]{6}$/i.test(value))
    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16),
      alpha,
    ];
  throw toolError("INVALID_INPUT", "Enter a valid hex color such as #ffffff.");
}

function hexOf(color: [number, number, number]) {
  return `#${color
    .map((channel) =>
      Math.max(0, Math.min(255, Math.round(channel)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function createSocialTools(h: ImageHelpers): ToolDefinition[] {
  const { kit } = h;
  const f = kit.fixtures;
  const tools: ToolDefinition[] = [];

  /* 71. Passport photo maker */
  tools.push(
    h.defineSingle({
      id: "passport_photo",
      name: "Passport photo maker",
      slug: "passport-photo",
      description:
        "Prepare 35×45 mm, 2×2 in and other passport or visa photos with verified country presets, crop guides, background fill and printable sheets.",
      topics: ["social", "creative"],
      inputShape: {
        preset: z.enum(PASSPORT_IDS).default("us-passport"),
        customWidthMm: z.number().min(20).max(100).default(35),
        customHeightMm: z.number().min(20).max(120).default(45),
        dpi: z.enum(["300", "600"]).default("300"),
        outputMode: z.enum(["photo", "sheet"]).default("photo"),
        zoom: z.number().min(1).max(3).default(1),
        offsetX: z.number().min(-0.5).max(0.5).default(0),
        offsetY: z.number().min(-0.5).max(0.5).default(0),
        backgroundMode: z.enum(["keep", "solid"]).default("solid"),
        removeBackground: z.boolean().default(false),
        backgroundColor: z.string().max(20).default("#ffffff"),
        format: z.enum(["jpeg", "png"]).default("jpeg"),
        quality: z.number().int().min(1).max(100).default(92),
        sheetSize: z.enum(["4x6", "5x7", "a4", "a5"]).default("4x6"),
        copies: z.number().int().min(0).max(40).default(0),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        preset: z.string().optional(),
        country: z.string().optional(),
        document: z.string().optional(),
        widthMm: z.number().optional(),
        heightMm: z.number().optional(),
        dpi: z.number().optional(),
        headHeightGuideMm: z
          .object({ min: z.number(), max: z.number() })
          .optional(),
        presetSource: z.string().optional(),
        presetVerifiedAt: z.string().optional(),
        presetNote: z.string().optional(),
        backgroundRemoved: z.boolean().optional(),
        outputMode: z.enum(["photo", "sheet"]).optional(),
        sheetColumns: z.number().int().positive().optional(),
        sheetRows: z.number().int().positive().optional(),
        copiesPlaced: z.number().int().nonnegative().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        preset: "us-passport",
        customWidthMm: 35,
        customHeightMm: 45,
        dpi: "300",
        outputMode: "photo",
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        backgroundMode: "solid",
        removeBackground: false,
        backgroundColor: "#ffffff",
        format: "png",
        quality: 92,
        sheetSize: "4x6",
        copies: 0,
      },
      fields: [
        field("bytes", "Portrait photo", "file"),
        field("preset", "Country / document preset", "select", PASSPORT_IDS),
        field("customWidthMm", "Custom width mm (preset=custom)", "number"),
        field("customHeightMm", "Custom height mm (preset=custom)", "number"),
        field("dpi", "DPI", "select", ["300", "600"]),
        field("outputMode", "Output", "select", ["photo", "sheet"]),
        field("zoom", "Zoom (1–3)", "number"),
        field("offsetX", "Horizontal offset (-0.5 to 0.5)", "number"),
        field("offsetY", "Vertical offset (-0.5 to 0.5)", "number"),
        field("backgroundMode", "Background fill", "select", ["keep", "solid"]),
        field("removeBackground", "Remove uniform background first", "boolean"),
        field("backgroundColor", "Background color"),
        field("format", "Photo format", "select", ["jpeg", "png"]),
        field("quality", "Quality (1–100)", "number"),
        field("sheetSize", "Print sheet size", "select", [
          "4x6",
          "5x7",
          "a4",
          "a5",
        ]),
        field("copies", "Sheet copies (0 = fill sheet)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const presetId = String(input.preset);
        const preset =
          presetId === "custom"
            ? null
            : (engine.getPassportPreset(presetId) ?? null);
        if (presetId !== "custom" && !preset)
          throw toolError("INVALID_INPUT", "Choose a valid passport preset.");
        const widthMm = preset?.widthMm ?? Number(input.customWidthMm);
        const heightMm = preset?.heightMm ?? Number(input.customHeightMm);
        const dpi = Number(input.dpi);
        const pxPerMm = dpi / 25.4;
        const targetW = Math.round(widthMm * pxPerMm);
        const targetH = Math.round(heightMm * pxPerMm);
        if (
          targetW < 8 ||
          targetH < 8 ||
          targetW > 8000 ||
          targetH > 8000 ||
          targetW * targetH > 16_000_000
        )
          throw toolError(
            "OUTPUT_TOO_LARGE",
            "The requested photo dimensions at this DPI exceed supported limits.",
          );
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.2),
        });
        const ratio = targetW / targetH;
        let baseCropH = Math.min(raster.height, raster.width / ratio);
        let baseCropW = baseCropH * ratio;
        if (baseCropW > raster.width) {
          baseCropW = raster.width;
          baseCropH = baseCropW / ratio;
        }
        const zoom = clamp(Number(input.zoom), 1, 3);
        const cropW = Math.max(1, baseCropW / zoom);
        const cropH = Math.max(1, baseCropH / zoom);
        const slackX = Math.max(0, raster.width - cropW);
        const slackY = Math.max(0, raster.height - cropH);
        const centerX = raster.width / 2 + Number(input.offsetX) * raster.width;
        const centerY =
          raster.height / 2 + Number(input.offsetY) * raster.height;
        const cropX = clamp(Math.round(centerX - cropW / 2), 0, slackX);
        const cropY = clamp(Math.round(centerY - cropH / 2), 0, slackY);
        const cropped = engine.cropBox(raster, {
          x: cropX,
          y: cropY,
          width: Math.min(raster.width - cropX, Math.round(cropW)),
          height: Math.min(raster.height - cropY, Math.round(cropH)),
        });
        let photo = engine.resizeHighQuality(cropped, {
          width: targetW,
          height: targetH,
          lobes: 3,
        });
        ctx.progress(0.45);
        const backgroundColor = hexToRgba(
          String(input.backgroundColor ?? "#ffffff"),
        );
        let backgroundRemoved = false;
        if (input.removeBackground) {
          const removed = engine.removeBackground(photo, {
            tolerance: 38,
            feather: 2,
          });
          photo = engine.replaceBackground(removed.image, {
            type: "color",
            color: backgroundColor,
          });
          backgroundRemoved = true;
        } else if (input.backgroundMode === "solid") {
          photo = engine.replaceBackground(photo, {
            type: "color",
            color: backgroundColor,
          });
        }
        ctx.progress(0.65);

        if (input.outputMode === "sheet") {
          const sheetDef =
            engine.PHOTO_SHEET_SIZES.find(
              (item) => item.id === String(input.sheetSize),
            ) ?? engine.PHOTO_SHEET_SIZES[0]!;
          const sheetPreset = {
            ...(preset ?? {
              id: "custom",
              country: "Custom",
              document: "Custom photo",
              widthPx300: 413,
              heightPx300: 531,
              headHeightMm: { min: 0, max: 0 },
              background: "",
              backgroundHex: "#ffffff",
              printSheet: {
                widthMm: sheetDef.widthMm,
                heightMm: sheetDef.heightMm,
              },
              note: "",
              source: "",
              verifiedAt: "",
            }),
            widthMm,
            heightMm,
          } as import("@utilora/image-engine").PassportPreset;
          const sheetResult = await engine.createPassportSheet(
            photo,
            sheetPreset,
            {
              copies: Number(input.copies) || undefined,
              sheetWidthMm: sheetDef.widthMm,
              sheetHeightMm: sheetDef.heightMm,
              dpi,
              gapMm: 2,
              cutLines: true,
              background: "#ffffff",
            },
          );
          ctx.progress(0.8);
          const encoded = await engine.encodeRaster(sheetResult.sheet, {
            format: "jpeg",
            quality: Number(input.quality),
            background: [255, 255, 255],
            environment: ctx.environment,
            signal: ctx.signal,
          });
          const withDpi =
            sheetResult.sheet.width * sheetResult.sheet.height <= 16_000_000
              ? engine.setImageDpiMetadata(encoded, dpi).bytes
              : encoded;
          ctx.progress(1);
          return {
            bytes: withDpi,
            filename: safeOutName(
              typeof input.outputName === "string"
                ? input.outputName
                : undefined,
              "passport-photo-sheet",
              "jpeg",
            ),
            format: "jpeg",
            mime: "image/jpeg",
            width: sheetResult.sheet.width,
            height: sheetResult.sheet.height,
            originalWidth: info.width,
            originalHeight: info.height,
            extra: {
              preset: presetId,
              country: preset?.country ?? "Custom",
              document: preset?.document ?? `${widthMm}×${heightMm} mm`,
              widthMm,
              heightMm,
              dpi,
              headHeightGuideMm: preset?.headHeightMm,
              presetSource: preset?.source,
              presetVerifiedAt: preset?.verifiedAt,
              presetNote: preset?.note,
              backgroundRemoved,
              outputMode: "sheet" as const,
              sheetColumns: sheetResult.columns,
              sheetRows: sheetResult.rows,
              copiesPlaced: sheetResult.placed,
              originalFormat: info.format,
              warnings: [
                "Print at 100% scale on the chosen paper size and verify the printed dimensions with a ruler before submitting.",
                "This tool formats the photo and print sheet; it does not guarantee acceptance by any passport or visa authority.",
              ],
            },
          };
        }

        const format = input.format as "jpeg" | "png";
        let encoded = await engine.encodeRaster(photo, {
          format,
          quality: Number(input.quality),
          background: backgroundColor.slice(0, 3) as [number, number, number],
          environment: ctx.environment,
          signal: ctx.signal,
        });
        encoded = engine.setImageDpiMetadata(encoded, dpi).bytes;
        ctx.progress(1);
        return {
          bytes: encoded,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "passport-photo",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: targetW,
          height: targetH,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            preset: presetId,
            country: preset?.country ?? "Custom",
            document: preset?.document ?? `${widthMm}×${heightMm} mm`,
            widthMm,
            heightMm,
            dpi,
            headHeightGuideMm: preset?.headHeightMm,
            presetSource: preset?.source,
            presetVerifiedAt: preset?.verifiedAt,
            presetNote: preset?.note,
            presetNoteExtra:
              "Presets were checked against official pages on 2026-12-21. Requirements can change and consulates may add rules — verify the current official checklist before applying. Formatting assistance is not official compliance verification.",
            backgroundRemoved,
            outputMode: "photo" as const,
            originalFormat: info.format,
            warnings: [
              "No automatic alteration of facial features is performed.",
              "Formatting assistance only — not a guarantee of passport or visa acceptance. Confirm current requirements with the issuing authority.",
            ],
          },
        };
      },
      timeoutMs: 90_000,
      notes: [
        "Country presets record official source URLs and verifiedAt=2026-12-21 in the engine preset registry; rendered outputs include those references.",
        "Head guides are documented ranges in the UI/docs; the tool never claims guaranteed official compliance.",
        "Background removal, when enabled, uses the same classical color-segmentation algorithm with documented limitations.",
      ],
    }),
  );

  /* 72. Social media image resizer */
  const socialInput = z.object({
    files: z.array(h.multiFileItem).min(1).max(20),
    preset: z.enum(SOCIAL_PRESET_CHOICES).default("instagram-post-square"),
    customWidth: z.number().int().min(16).max(8000).default(1080),
    customHeight: z.number().int().min(16).max(8000).default(1080),
    fit: z.enum(["cover", "contain", "stretch"]).default("cover"),
    background: z.string().max(20).default("#ffffff"),
    format: z.enum(["jpeg", "png", "webp"]).default("jpeg"),
    quality: z.number().int().min(1).max(100).default(88),
  });
  tools.push(
    kit.define({
      id: "social_media_resizer",
      name: "Social media image resizer",
      slug: "social-media-resizer",
      category: "image",
      description:
        "Resize images to versioned presets for Instagram, Facebook, YouTube, TikTok, LinkedIn, Pinterest, X, WhatsApp and Open Graph with source-verified dimensions.",
      topics: ["social", "resize"],
      platforms: h.platformsLocal,
      environments: h.environmentsLocal,
      timeoutMs: 180_000,
      maxInputBytes: kit.maxLocalFileBytes * 6 + 1_000_000,
      maxOutputBytes: 48_000_000,
      input: socialInput,
      output: h.looseOutput(
        h.withOutputFile(
          h.baseOutputShape({
            presetId: z.string().optional(),
            presetLabel: z.string().optional(),
            platform: z.string().optional(),
            presetWidth: z.number().int().positive().optional(),
            presetHeight: z.number().int().positive().optional(),
            presetSource: z.string().optional(),
            presetVerifiedAt: z.string().optional(),
            presetNote: z.string().optional(),
            safeArea: z
              .object({
                top: z.number(),
                bottom: z.number(),
                left: z.number(),
                right: z.number(),
              })
              .optional(),
            entryCount: z.number().int().positive().optional(),
            totalOriginal: z.number().int().nonnegative().optional(),
            totalResult: z.number().int().nonnegative().optional(),
            entries: z
              .array(
                z.object({
                  name: z.string(),
                  filename: z.string().optional(),
                  width: z.number().int().positive().optional(),
                  height: z.number().int().positive().optional(),
                  originalSize: z.number().int().nonnegative().optional(),
                  size: z.number().int().nonnegative().optional(),
                  status: z.enum(["completed", "failed"]).optional(),
                  error: z.string().optional(),
                }),
              )
              .max(20)
              .optional(),
          }),
        ),
      ),
      example: {
        files: [{ name: "photo.png", bytes: f.examplePngBytes }],
        preset: "custom",
        customWidth: 64,
        customHeight: 64,
        fit: "cover",
        background: "#ffffff",
        format: "png",
        quality: 88,
      },
      fields: [
        field("files", "Images (1–20)", "file"),
        field("preset", "Platform preset", "select", SOCIAL_PRESET_CHOICES),
        field("customWidth", "Custom width px (preset=custom)", "number"),
        field("customHeight", "Custom height px (preset=custom)", "number"),
        field("fit", "Fit", "select", ["cover", "contain", "stretch"]),
        field("background", "Background color"),
        field("format", "Output format", "select", ["jpeg", "png", "webp"]),
        field("quality", "Quality (1–100)", "number"),
      ],
      execute: async (input, ctx) => {
        const engine = await import("@utilora/image-engine");
        const files = await h.readFileList(input.files, ctx);
        const presetId = String(input.preset);
        const preset =
          presetId === "custom" ? null : engine.getSocialPreset(presetId);
        if (presetId !== "custom" && !preset)
          throw toolError("INVALID_INPUT", "Choose a valid social preset.");
        const targetW = preset?.width ?? Number(input.customWidth);
        const targetH = preset?.height ?? Number(input.customHeight);
        if (
          targetW < 16 ||
          targetH < 16 ||
          targetW > 8000 ||
          targetH > 8000 ||
          targetW * targetH > 16_000_000
        )
          throw toolError(
            "OUTPUT_TOO_LARGE",
            "The selected dimensions exceed the 8000 px / 16 MP output limits.",
          );
        const background = hexToRgba(String(input.background ?? "#ffffff"));
        const format = input.format as "jpeg" | "png" | "webp";
        const outputs: { name: string; bytes: Uint8Array }[] = [];
        const entries: Record<string, unknown>[] = [];
        let totalOriginal = 0;
        let totalResult = 0;
        let firstInfo: import("@utilora/image-engine").RasterImage | null =
          null;
        for (const [index, file] of files.entries()) {
          try {
            const info = engine.inspectImage(file.bytes);
            const raster = await engine.decodeRaster(file.bytes, {
              environment: ctx.environment,
              signal: ctx.signal,
            });
            if (!firstInfo) firstInfo = raster;
            const resized = engine.resizeHighQuality(raster, {
              width: targetW,
              height: targetH,
              fit: input.fit as "cover" | "contain" | "stretch",
              lobes: 3,
            });
            let outputRaster = resized;
            if (
              input.fit === "contain" ||
              input.fit === "cover" ||
              raster.width !== targetW ||
              raster.height !== targetH
            ) {
              if (input.fit === "contain" || format === "jpeg") {
                const base = engine.createCanvasRaster(targetW, targetH, [
                  background[0],
                  background[1],
                  background[2],
                  255,
                ]);
                outputRaster = engine.compositeRaster(base, resized, 0, 0);
              }
            }
            const encoded = await engine.encodeRaster(outputRaster, {
              format,
              quality: Number(input.quality),
              background: background.slice(0, 3) as [number, number, number],
              environment: ctx.environment,
              signal: ctx.signal,
            });
            const baseName =
              file.name.replace(/\.[^.]+$/, "") || `image-${index + 1}`;
            const outName = `${baseName}-${presetId}.${format === "jpeg" ? "jpg" : format}`;
            outputs.push({ name: outName, bytes: encoded });
            totalOriginal += file.bytes.length;
            totalResult += encoded.length;
            entries.push({
              name: file.name,
              filename: outName,
              width: targetW,
              height: targetH,
              originalSize: file.bytes.length,
              size: encoded.length,
              status: "completed",
              originalFormat: info.format,
            });
          } catch (error) {
            entries.push({
              name: file.name,
              status: "failed",
              error:
                error instanceof Error
                  ? error.message
                  : "This image could not be resized.",
            });
          }
          ctx.progress(0.1 + ((index + 1) / files.length) * 0.8);
        }
        if (!outputs.length)
          throw toolError(
            "ALL_FILES_FAILED",
            "No images could be resized for this social preset.",
          );
        const meta = {
          presetId,
          presetLabel: preset?.label ?? `Custom ${targetW}×${targetH}`,
          platform: preset?.platform ?? "Custom",
          presetWidth: targetW,
          presetHeight: targetH,
          presetSource: preset?.source ?? "User-defined custom dimensions",
          presetVerifiedAt: preset?.verifiedAt ?? "not applicable (custom)",
          presetNote:
            preset?.note ??
            "Custom dimensions entered by the user. Check the target platform's current upload guidance.",
          safeArea: preset?.safeArea,
        };
        ctx.progress(1);
        if (outputs.length === 1) {
          const only = outputs[0]!;
          const file = await h.emitFile(
            ctx,
            only.bytes,
            only.name,
            mimeForFormat(format),
            format,
          );
          return {
            ...file,
            width: targetW,
            height: targetH,
            originalWidth: firstInfo?.width ?? targetW,
            originalHeight: firstInfo?.height ?? targetH,
            originalSize: totalOriginal,
            ...meta,
            entries,
            entryCount: 1,
            totalResult,
            warnings:
              presetId === "custom"
                ? []
                : [
                    `Preset source verified ${preset?.verifiedAt}. Platform requirements can change; confirm before publishing.`,
                  ],
          };
        }
        const zip = await h.emitZip(ctx, outputs, "social-media-resized.zip");
        return {
          ...zip,
          width: targetW,
          height: targetH,
          originalWidth: firstInfo?.width ?? targetW,
          originalHeight: firstInfo?.height ?? targetH,
          originalSize: totalOriginal,
          ...meta,
          entries,
          entryCount: outputs.length,
          totalOriginal,
          totalResult,
        };
      },
      processing: {
        ...h.localFile,
        complexity: "heavy",
        notes: [
          "Presets are defined once in the versioned engine registry (PRESET_REGISTRY_VERSION) with source URL and verifiedAt=2026-12-21.",
          "Cover crops overflow, contain pads with the selected background, stretch may distort. Multiple images are exported as one ZIP.",
        ],
      },
    }),
  );

  /* 73. YouTube thumbnail maker */
  tools.push(
    h.defineSingle({
      id: "youtube_thumbnail",
      name: "YouTube thumbnail maker",
      slug: "youtube-thumbnail",
      description:
        "Create an original 1280×720 YouTube thumbnail from an image with headline, subtitle, badge, overlay and Utilora-designed layout variants.",
      topics: ["social", "creative"],
      inputShape: {
        title: z.string().min(1).max(120).default("Build faster with Utilora"),
        subtitle: z.string().max(160).default("Free local-first tools"),
        badgeText: z.string().max(30).default("NEW"),
        layout: z.enum(["left", "center", "banner"]).default("left"),
        accent: z
          .enum(["lime", "yellow", "red", "blue", "white"])
          .default("lime"),
        overlayOpacity: z.number().min(0).max(0.9).default(0.45),
        titleSizePercent: z.number().min(5).max(18).default(11.5),
        textColor: z.string().max(20).default("#ffffff"),
        format: z.enum(["jpeg", "png"]).default("jpeg"),
        quality: z.number().int().min(1).max(100).default(90),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        layout: z.string().optional(),
        accent: z.string().optional(),
        title: z.string().optional(),
        badgeText: z.string().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        title: "Build faster with Utilora",
        subtitle: "Free local-first tools",
        badgeText: "NEW",
        layout: "left",
        accent: "lime",
        overlayOpacity: 0.45,
        titleSizePercent: 11.5,
        textColor: "#ffffff",
        format: "jpeg",
        quality: 90,
      },
      fields: [
        field("bytes", "Background image", "file"),
        field("title", "Headline"),
        field("subtitle", "Subtitle (optional)"),
        field("badgeText", "Badge text (optional)"),
        field("layout", "Layout", "select", ["left", "center", "banner"]),
        field("accent", "Accent color", "select", [
          "lime",
          "yellow",
          "red",
          "blue",
          "white",
        ]),
        field("overlayOpacity", "Dark overlay opacity (0–0.9)", "number"),
        field("titleSizePercent", "Headline size (% height)", "number"),
        field("textColor", "Headline color"),
        field("format", "Output format", "select", ["jpeg", "png"]),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.35),
        });
        const thumbnail = await engine.createYoutubeThumbnail(raster, {
          title: String(input.title),
          subtitle: String(input.subtitle ?? "") || undefined,
          badgeText: String(input.badgeText ?? "") || undefined,
          layout: input.layout as "left" | "center" | "banner",
          accent: input.accent as "lime" | "yellow" | "red" | "blue" | "white",
          overlayOpacity: Number(input.overlayOpacity),
          titleSizePercent: Number(input.titleSizePercent),
          textColor: String(input.textColor ?? "#ffffff"),
        });
        ctx.progress(0.75);
        const format = input.format as "jpeg" | "png";
        const out = await engine.encodeRaster(thumbnail, {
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
            "youtube-thumbnail",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: 1280,
          height: 720,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            layout: input.layout,
            accent: input.accent,
            title: String(input.title),
            badgeText: String(input.badgeText ?? "") || undefined,
            originalFormat: info.format,
            warnings: [
              "YouTube recommends 1280×720 as a widely accepted 16:9 thumbnail (its current maximum recommendation is 3840×2160, JPG/PNG under 50 MB). This tool exports 1280×720.",
              "Use original imagery and text you have rights to. Templates are original Utilora layouts, not copyrighted brand assets.",
            ],
          },
        };
      },
      timeoutMs: 60_000,
      notes: [
        "Exports 1280×720 (16:9). Templates are original layout compositions using system fonts and the Utilora lime accent.",
      ],
    }),
  );

  /* 74. Instagram grid maker */
  tools.push(
    h.defineSingle({
      id: "instagram_grid",
      name: "Instagram grid maker",
      slug: "instagram-grid",
      description:
        "Split one image into a seamless 3×3, 3×1, 3×2, 3×4, 2×1, 2×2 or 4×4 Instagram grid of square tiles and download them as ZIP.",
      topics: ["social", "creative"],
      inputShape: {
        layout: z
          .enum(["3x3", "3x1", "3x2", "3x4", "2x1", "2x2", "4x4"])
          .default("3x3"),
        tileSize: z.number().int().min(64).max(1080).default(1080),
        format: z.enum(["jpeg", "png", "webp"]).default("jpeg"),
        quality: z.number().int().min(1).max(100).default(92),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        layout: z.string().optional(),
        columns: z.number().int().positive().optional(),
        rows: z.number().int().positive().optional(),
        tileCount: z.number().int().positive().optional(),
        tileSize: z.number().int().positive().optional(),
        entries: z
          .array(
            z.object({
              name: z.string(),
              size: z.number().int().nonnegative(),
            }),
          )
          .max(16)
          .optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        layout: "2x1",
        tileSize: 64,
        format: "png",
        quality: 92,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("layout", "Grid layout", "select", [
          "3x3",
          "3x1",
          "3x2",
          "3x4",
          "2x1",
          "2x2",
          "4x4",
        ]),
        field("tileSize", "Tile size px (64–1080)", "number"),
        field("format", "Tile format", "select", ["jpeg", "png", "webp"]),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "ZIP filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const layout = engine.INSTAGRAM_GRID_LAYOUTS.find(
          (item) => item.id === String(input.layout),
        );
        if (!layout)
          throw toolError("INVALID_INPUT", "Choose a valid grid layout.");
        const tileSize = Number(input.tileSize);
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.25),
        });
        const cropped = engine.cropToAspectRatio(
          raster,
          layout.columns,
          layout.rows,
        );
        const format = input.format as "jpeg" | "png" | "webp";
        const files: { name: string; bytes: Uint8Array }[] = [];
        const entries: { name: string; size: number }[] = [];
        let index = 0;
        for (let row = 0; row < layout.rows; row++) {
          for (let col = 0; col < layout.columns; col++) {
            const x0 = Math.round((col * cropped.width) / layout.columns);
            const x1 = Math.round(((col + 1) * cropped.width) / layout.columns);
            const y0 = Math.round((row * cropped.height) / layout.rows);
            const y1 = Math.round(((row + 1) * cropped.height) / layout.rows);
            const tile = engine.resizeHighQuality(
              engine.cropBox(cropped, {
                x: x0,
                y: y0,
                width: Math.max(1, x1 - x0),
                height: Math.max(1, y1 - y0),
              }),
              { width: tileSize, height: tileSize, lobes: 3 },
            );
            const encoded = await engine.encodeRaster(tile, {
              format,
              quality: Number(input.quality),
              environment: ctx.environment,
              signal: ctx.signal,
            });
            const name = `instagram-grid-${row + 1}-${col + 1}.${
              format === "jpeg" ? "jpg" : format
            }`;
            files.push({ name, bytes: encoded });
            entries.push({ name, size: encoded.length });
            index++;
            ctx.progress(
              0.25 + (index / (layout.columns * layout.rows)) * 0.65,
            );
          }
        }
        const zip = await h.zipBytes(files);
        ctx.progress(1);
        return {
          bytes: zip,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "instagram-grid",
            "zip",
          ),
          format: "zip",
          mime: "application/zip",
          width: tileSize,
          height: tileSize,
          originalWidth: info.width,
          originalHeight: info.height,
          originalSize: bytes.length,
          extra: {
            layout: layout.id,
            columns: layout.columns,
            rows: layout.rows,
            tileCount: files.length,
            tileSize,
            entries,
            originalFormat: info.format,
            warnings: [
              "Tiles are ordered row by row for left-to-right, top-to-bottom posting. Crop edges of the source to fit the grid aspect ratio.",
            ],
          },
        };
      },
      timeoutMs: 120_000,
      complexity: "heavy",
      notes: [
        "Each tile is cropped from the aspect-corrected source and resampled independently to avoid building an oversized multi-tile canvas.",
      ],
    }),
  );

  /* 75. Profile picture maker */
  tools.push(
    h.defineSingle({
      id: "profile_picture",
      name: "Profile picture maker",
      slug: "profile-picture",
      description:
        "Turn any photo into a circular, rounded or square profile picture with zoom, offset, background color, border and export size controls.",
      topics: ["social", "creative"],
      inputShape: {
        size: z.enum(["256", "400", "512", "800", "1024"]).default("512"),
        shape: z.enum(["circle", "rounded", "square"]).default("circle"),
        zoom: z.number().min(1).max(4).default(1),
        offsetX: z.number().min(-0.5).max(0.5).default(0),
        offsetY: z.number().min(-0.5).max(0.5).default(0),
        backgroundColor: z.string().max(20).default("#d3fa72"),
        transparentBackground: z.boolean().default(false),
        cornerRadiusPercent: z.number().int().min(5).max(50).default(22),
        borderWidth: z.number().int().min(0).max(64).default(0),
        borderColor: z.string().max(20).default("#ffffff"),
        format: z.enum(["png", "jpeg", "webp"]).default("png"),
        quality: z.number().int().min(1).max(100).default(92),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        size: z.number().int().positive().optional(),
        shape: z.enum(["circle", "rounded", "square"]).optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        size: "256",
        shape: "circle",
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        backgroundColor: "#d3fa72",
        transparentBackground: false,
        cornerRadiusPercent: 22,
        borderWidth: 0,
        borderColor: "#ffffff",
        format: "png",
        quality: 92,
      },
      fields: [
        field("bytes", "Photo", "file"),
        field("size", "Output size px", "select", [
          "256",
          "400",
          "512",
          "800",
          "1024",
        ]),
        field("shape", "Shape", "select", ["circle", "rounded", "square"]),
        field("zoom", "Zoom (1–4)", "number"),
        field("offsetX", "Horizontal offset (-0.5 to 0.5)", "number"),
        field("offsetY", "Vertical offset (-0.5 to 0.5)", "number"),
        field("backgroundColor", "Background color"),
        field("transparentBackground", "Transparent background", "boolean"),
        field("cornerRadiusPercent", "Rounded corner radius (%)", "number"),
        field("borderWidth", "Border ring width px", "number"),
        field("borderColor", "Border color"),
        field("format", "Output format", "select", ["png", "jpeg", "webp"]),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const format = input.format as "png" | "jpeg" | "webp";
        const size = Number(input.size);
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const bg = hexToRgba(String(input.backgroundColor ?? "#d3fa72"));
        const border = hexToRgba(String(input.borderColor ?? "#ffffff"));
        const avatar = engine.makeAvatar(raster, {
          size,
          shape: input.shape as "circle" | "rounded" | "square",
          zoom: Number(input.zoom),
          offsetX: Number(input.offsetX),
          offsetY: Number(input.offsetY),
          background: input.transparentBackground ? [0, 0, 0, 0] : bg,
          cornerRadiusPercent: Number(input.cornerRadiusPercent),
          borderWidth: Number(input.borderWidth),
          borderColor: Number(input.borderWidth) > 0 ? border : null,
        });
        const out = await engine.encodeRaster(avatar, {
          format,
          quality: Number(input.quality),
          background: bg.slice(0, 3) as [number, number, number],
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "profile-picture",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: size,
          height: size,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            size,
            shape: input.shape as "circle" | "rounded" | "square",
            originalFormat: info.format,
            warnings:
              format === "jpeg" &&
              (input.shape !== "square" || input.transparentBackground)
                ? [
                    "JPEG cannot store transparency, so transparent corners/background were flattened to the background color. Use PNG or WebP for transparent avatars.",
                  ]
                : [],
          },
        };
      },
      notes: [
        "Circular and rounded masks are anti-aliased with 4×4 supersampling; the photo is center-cropped to a square before masking.",
      ],
    }),
  );

  /* 76. Favicon generator */
  tools.push(
    h.defineSingle({
      id: "favicon_generator",
      name: "Favicon generator",
      slug: "favicon-generator",
      description:
        "Generate PNG icons, a valid multi-size ICO, Apple touch icon, web manifest, HTML snippet and ZIP from one image.",
      topics: ["social", "convert"],
      inputShape: {
        paddingPercent: z.number().int().min(0).max(30).default(0),
        backgroundColor: z.string().max(20).default("transparent"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        assets: z
          .array(
            z.object({
              name: z.string(),
              role: z.string(),
              size: z.number().int().nonnegative(),
              assetSize: z.number().int().nonnegative().optional(),
            }),
          )
          .max(20)
          .optional(),
        icoEntries: z
          .array(
            z.object({
              size: z.number().int().positive(),
              format: z.string(),
            }),
          )
          .max(8)
          .optional(),
        manifest: z.string().optional(),
        htmlSnippet: z.string().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        paddingPercent: 0,
        backgroundColor: "transparent",
      },
      fields: [
        field("bytes", "Square source image", "file"),
        field("paddingPercent", "Inner padding (% per side)", "number"),
        field("backgroundColor", "Background (hex or transparent)"),
        field("outputName", "ZIP filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const square = engine.cropToAspectRatio(raster, 1, 1);
        const canvasSize = 512;
        const padding =
          Math.min(30, Math.max(0, Number(input.paddingPercent))) / 100;
        const innerSize = Math.max(
          16,
          Math.round(canvasSize * (1 - padding * 2)),
        );
        const inner = engine.resizeHighQuality(square, {
          width: innerSize,
          height: innerSize,
          lobes: 3,
        });
        const bgRaw = String(input.backgroundColor ?? "transparent").trim();
        const bg =
          bgRaw.toLowerCase() === "transparent" || !bgRaw
            ? ([0, 0, 0, 0] as [number, number, number, number])
            : hexToRgba(bgRaw);
        const canvas = engine.createCanvasRaster(canvasSize, canvasSize, bg);
        const offset = Math.floor((canvasSize - innerSize) / 2);
        const iconBase = engine.compositeRaster(canvas, inner, offset, offset);
        const pkg = await engine.createFaviconPackage(
          iconBase,
          (image, size) =>
            engine.resizeHighQuality(image, { width: size, height: size }),
          async (image, format) =>
            engine.encodeRaster(image, {
              format,
              quality: 90,
              environment: ctx.environment,
              signal: ctx.signal,
            }),
        );
        const zipFiles = pkg.assets
          .filter((asset) => asset.name !== "favicon-html.txt")
          .map((asset) => ({ name: asset.name, bytes: asset.bytes }));
        zipFiles.push({
          name: "favicon-html.txt",
          bytes: new TextEncoder().encode(`${pkg.htmlSnippet}\n`),
        });
        const zip = await h.zipBytes(zipFiles);
        const ico = engine.inspectIco(pkg.icoBytes);
        ctx.progress(1);
        return {
          bytes: zip,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "favicon-package",
            "zip",
          ),
          format: "zip",
          mime: "application/zip",
          width: canvasSize,
          height: canvasSize,
          originalWidth: info.width,
          originalHeight: info.height,
          originalSize: bytes.length,
          extra: {
            assets: pkg.assets.map((asset) => ({
              name: asset.name,
              role: asset.role,
              size: asset.size,
              assetSize: asset.bytes.length,
            })),
            icoEntries: ico.entries.map((entry) => ({
              size: entry.width,
              format: entry.format,
            })),
            manifest: pkg.manifest,
            htmlSnippet: pkg.htmlSnippet,
            originalFormat: info.format,
            warnings: ico.valid
              ? []
              : [
                  "The generated ICO failed internal validation; please report this issue.",
                ],
          },
        };
      },
      timeoutMs: 120_000,
      notes: [
        "ICO output is a real ICO container with PNG-compressed 16/32/48/64 px entries and directory offsets, validated by an internal ICO parser.",
        "The ZIP includes favicon.ico, 16/32/48/64/180/192/256/512 PNGs, a WebP icon, site.webmanifest and HTML link tags.",
      ],
    }),
  );

  return tools;
}

// Keep helper visible for tests without adding runtime weight.
export const __socialHex = { hexOf };
