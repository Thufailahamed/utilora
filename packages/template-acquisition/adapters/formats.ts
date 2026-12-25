import {
  ProjectBuilder,
  clamp,
  estimateTextWidth,
  fitWithin,
  fontSizeToPt,
  mapFont,
  parseColor,
  pngDimensions,
  round,
  sanitizeText,
} from "../project.ts";
import {
  baseImportResult,
  projectFeatures,
  safeDecodeBase64,
  type AdapterInput,
  type ImportAdapter,
} from "./common.ts";

function bytesToBase64(bytes: Uint8Array): string {
  let out = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(out);
}

export const cssAdapter: ImportAdapter = {
  id: "css",
  formats: ["css"],
  convert(input: AdapterInput) {
    const css = new TextDecoder("utf-8", { fatal: false }).decode(input.bytes);
    if (css.length > 400_000) throw new Error("CSS document is too large.");
    const variables = [
      ...css.matchAll(/--([A-Za-z0-9_-]+)\s*:\s*([^;{}]+);/g),
    ].map((match) => ({ name: match[1]!, value: match[2]!.trim() }));
    const colors: string[] = [];
    for (const value of [
      ...variables.map((variable) => variable.value),
      ...css.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\)/g),
    ]) {
      const raw = typeof value === "string" ? value : value[0];
      const parsed = parseColor(raw, null);
      if (parsed && !colors.includes(parsed)) colors.push(parsed);
      if (colors.length >= 18) break;
    }
    const fonts = [
      ...new Set(
        [...css.matchAll(/font-family\s*:\s*([^;}{]+)/gi)]
          .flatMap((match) => match[1]!.split(","))
          .map((font) => font.trim().replace(/^['"]|['"]$/g, ""))
          .filter(Boolean),
      ),
    ].slice(0, 6);
    const fontSizes = [
      ...new Set(
        [...css.matchAll(/font-size\s*:\s*([^;}{]+)/gi)].map(
          (match) => Math.round(fontSizeToPt(match[1]!.trim(), 12) * 10) / 10,
        ),
      ),
    ]
      .filter((size) => size >= 6 && size <= 160)
      .slice(0, 10);
    if (!colors.length && !fonts.length && !fontSizes.length)
      throw new Error(
        "CSS document does not contain usable palette, font or size declarations.",
      );
    const builder = new ProjectBuilder(595, 842);
    builder.startPage("#ffffff");
    builder.addRect("Header band", 0, 0, 595, 126, "#181818");
    builder.addText("Title", "Style tokens", 42, 34, 300, 12, {
      color: "#d3fa72",
      font: "Arial",
      bold: true,
    });
    builder.addText("Stylesheet name", input.title, 42, 58, 500, 28, {
      color: "#ffffff",
      font: "Georgia",
      bold: true,
      wrap: false,
    });
    let y = 162;
    builder.addText("Palette heading", "PALETTE", 42, y, 300, 13, {
      color: "#181818",
      font: "Arial",
      bold: true,
    });
    y += 28;
    const swatchW = 104;
    const swatchH = 64;
    colors.slice(0, 12).forEach((color, index) => {
      const col = index % 5;
      const row = Math.floor(index / 5);
      const x = 42 + col * (swatchW + 10);
      const top = y + row * (swatchH + 34);
      builder.addRect("Color swatch", x, top, swatchW, swatchH, color);
      builder.addText("Color value", color, x, top + swatchH + 5, swatchW, 9, {
        color: "#555555",
        font: "Courier New",
        wrap: false,
      });
    });
    y += Math.ceil(Math.min(12, colors.length) / 5) * (swatchH + 34) + 18;
    if (fonts.length) {
      builder.addText("Fonts heading", "TYPOGRAPHY", 42, y, 300, 13, {
        color: "#181818",
        font: "Arial",
        bold: true,
      });
      y += 28;
      for (const font of fonts.slice(0, 4)) {
        const mapped = mapFont(font, "Arial");
        builder.addText("Font name", font, 42, y, 500, 10, {
          color: "#555555",
          font: "Courier New",
          wrap: false,
        });
        builder.addText(
          "Font sample",
          "The quick brown fox jumps over the lazy dog 0123456789",
          42,
          y + 15,
          510,
          16,
          {
            color: "#181818",
            font: mapped,
            wrap: false,
          },
        );
        y += 48;
      }
    }
    if (fontSizes.length) {
      builder.addText("Scale heading", "TYPE SCALE", 42, y, 300, 13, {
        color: "#181818",
        font: "Arial",
        bold: true,
      });
      y += 28;
      let x = 42;
      for (const size of fontSizes.slice(0, 8)) {
        const displaySize = clamp(size, 10, 42);
        const label = `${size}pt`;
        const width = Math.max(58, estimateTextWidth(label, 12, "Arial") + 22);
        if (x + width > 553) break;
        builder.addText("Type size", label, x, y, width, displaySize, {
          color: "#181818",
          font: "Arial",
          bold: true,
          wrap: false,
        });
        builder.addText(
          "Type label",
          `${size}`,
          x,
          y + displaySize + 6,
          width,
          8.5,
          {
            color: "#555555",
            font: "Courier New",
            wrap: false,
          },
        );
        x += width;
      }
    }
    builder.addText(
      "Source note",
      "Extracted palette and type declarations from the licensed CSS source.",
      42,
      798,
      510,
      8.5,
      { color: "#777777", font: "Arial", wrap: false },
    );
    const project = builder.finish(input.id);
    return baseImportResult(
      input,
      project,
      projectFeatures(project),
      [
        "A standalone CSS stylesheet was converted into an editable palette and type specimen.",
        "Selectors, layout rules, backgrounds and web fonts are not rendered as a page template.",
      ],
      [],
      {
        title: input.title,
        author: undefined,
        licenseNotices: [],
        language: "en",
        pages: 1,
        embeddedImages: 0,
        omittedImages: 0,
      },
    );
  },
};

export const rasterAdapter: ImportAdapter = {
  id: "raster",
  formats: ["png", "jpeg"],
  convert(input: AdapterInput) {
    let dataUrl = input.assets?.get("__raster__")?.pngDataUrl;
    let dims = dataUrl ? pngDimensions(dataUrl) : null;
    if (!dataUrl && input.format === "png") {
      const candidate = `data:image/png;base64,${bytesToBase64(input.bytes)}`;
      const parsed = pngDimensions(candidate);
      if (
        parsed &&
        parsed.width <= 1600 &&
        parsed.height <= 1600 &&
        candidate.length < 2_000_000
      ) {
        dataUrl = candidate;
        dims = parsed;
      }
    }
    if (!dataUrl || !dims)
      throw new Error(
        "Raster import requires a PNG conversion asset within the 1600 px per-side editor limit.",
      );
    if (safeDecodeBase64(dataUrl.slice(dataUrl.indexOf(",") + 1)) === null)
      throw new Error("Converted PNG data URL is invalid.");
    const width = clamp(round(dims.width * 0.75), 100, 1600);
    const height = clamp(round(dims.height * 0.75), 100, 1600);
    const builder = new ProjectBuilder(width, height);
    builder.startPage("#ffffff");
    const fitted = fitWithin(width, height, dims.width, dims.height);
    builder.addImage(
      "Flattened source image",
      { pngDataUrl: dataUrl, width: dims.width, height: dims.height },
      fitted.dx,
      fitted.dy,
      fitted.width,
      fitted.height,
    );
    const project = builder.finish(input.id);
    return baseImportResult(
      input,
      project,
      projectFeatures(project),
      [
        "PNG/JPEG sources are embedded as a flattened background image.",
        "Text, tables and shapes are not editable; publish only when a genuine editable source is unavailable and the flat-image status is disclosed.",
      ],
      [],
      {
        title: input.title,
        author: undefined,
        licenseNotices: [],
        language: "en",
        pages: 1,
        embeddedImages: 1,
        omittedImages: 0,
      },
    );
  },
};

export const pdfAdapter: ImportAdapter = {
  id: "pdf",
  formats: ["pdf"],
  convert(input: AdapterInput) {
    if (!input.pdfPages?.length)
      throw new Error(
        "PDF import requires locally extracted page geometry or a rendered page asset; no remote PDF service was called.",
      );
    const builder = new ProjectBuilder(
      input.pdfPages[0]!.width,
      input.pdfPages[0]!.height,
    );
    let editableText = 0;
    let flattened = 0;
    let omitted = 0;
    for (const page of input.pdfPages.slice(0, 20)) {
      if (!builder.startPage("#ffffff")) break;
      if (page.lines?.length) {
        for (const line of page.lines) {
          const text = sanitizeText(line.text, 1500);
          if (!text.trim()) continue;
          const size = clamp(line.fontSize, 6, 160);
          const top = clamp(
            page.height - line.y - size * 0.85,
            0,
            builder.height - 1,
          );
          const added = builder.addText(
            "PDF text",
            text,
            clamp(line.x, 0, builder.width - 1),
            top,
            Math.max(20, line.width || page.width - line.x),
            size,
            { color: "#181818", font: "Arial", wrap: false },
          );
          if (added) editableText += 1;
        }
      } else if (page.background) {
        const fitted = fitWithin(
          builder.width,
          builder.height,
          page.background.width,
          page.background.height,
        );
        builder.addImage(
          "Flattened PDF page",
          page.background,
          fitted.dx,
          fitted.dy,
          fitted.width,
          fitted.height,
        );
        flattened += 1;
      } else {
        omitted += 1;
        builder.limitations.add(
          "A PDF page had neither positioned text nor a rendered page asset and was left blank.",
        );
      }
    }
    const project = builder.finish(input.id);
    const limitations = [
      "PDF sources are reconstructed locally; no remote conversion service is used.",
    ];
    if (editableText)
      limitations.push(
        "PDF pages with extractable text were rebuilt from positioned text lines on plain backgrounds; original graphics, images, fonts and colors are not preserved.",
      );
    if (flattened)
      limitations.push(
        "Scanned or image-only PDF pages were embedded as flattened background images and are not text-editable.",
      );
    const features = projectFeatures(project);
    return baseImportResult(input, project, features, limitations, [], {
      title: input.title,
      author: undefined,
      licenseNotices: [],
      language: "en",
      pages: project.pages.length,
      embeddedImages: builder.embeddedImages,
      omittedImages: builder.omittedImages + omitted,
    });
  },
};
