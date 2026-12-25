import {
  ProjectBuilder,
  clamp,
  estimateTextWidth,
  parseColor,
  sanitizeText,
  wrapText,
} from "../project.ts";

export type FlowBlock =
  | { type: "title"; text: string; subtitle?: string }
  | { type: "heading"; text: string; level?: number }
  | { type: "paragraph"; text: string; muted?: boolean; small?: boolean }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "quote"; text: string }
  | { type: "rule" }
  | { type: "spacer"; size?: number }
  | { type: "table"; rows: string[][] }
  | { type: "contact"; text: string };

export type FlowOptions = {
  width?: number;
  height?: number;
  margin?: number;
  accent?: string;
  ink?: string;
  muted?: string;
  font?: "Arial" | "Georgia" | "Courier New";
  titleFont?: "Arial" | "Georgia" | "Courier New";
  background?: string;
};

const DEFAULT_OPTIONS: Required<FlowOptions> = {
  width: 595,
  height: 842,
  margin: 46,
  accent: "#181818",
  ink: "#181818",
  muted: "#555555",
  font: "Arial",
  titleFont: "Georgia",
  background: "#ffffff",
};

export function renderFlow(
  id: string,
  blocks: FlowBlock[],
  options: FlowOptions = {},
) {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  if (options.accent)
    opts.accent = parseColor(options.accent, opts.accent) ?? opts.accent;
  const builder = new ProjectBuilder(opts.width, opts.height);
  const contentWidth = opts.width - opts.margin * 2;
  const bottom = opts.height - opts.margin;
  let cursorY = opts.margin;
  let hasContent = false;
  const startPage = () => {
    const sheet = builder.startPage(opts.background);
    if (!sheet) return false;
    cursorY = opts.margin;
    hasContent = false;
    return true;
  };
  startPage();
  const currentLayers = () => builder.current()?.layers.length ?? 0;
  const newPage = () => {
    startPage();
  };
  const ensure = (needed: number, reserveLayers = 1) => {
    if (!builder.current()) return;
    if (
      (hasContent && cursorY + needed > bottom) ||
      currentLayers() + reserveLayers > 80
    ) {
      newPage();
    }
  };
  const addFlowText = (
    text: string,
    x: number,
    width: number,
    size: number,
    font: "Arial" | "Georgia" | "Courier New",
    color: string,
    bold: boolean,
    options: { maxLines?: number; lineHeight?: number; label?: string } = {},
  ) => {
    const lines = wrapText(
      text,
      width,
      size,
      font,
      bold,
      options.maxLines ?? 240,
    );
    const lineHeight = options.lineHeight ?? size * 1.32;
    const chunks: string[][] = [];
    for (let i = 0; i < lines.length; i += 32)
      chunks.push(lines.slice(i, i + 32));
    if (!chunks.length) chunks.push([""]);
    for (const chunk of chunks) {
      const height = chunk.length * lineHeight + size * 0.15;
      ensure(height + 6, 2);
      if (!builder.current()) return 0;
      const y = cursorY;
      builder.addText(
        options.label ?? "Text",
        chunk.join("\n"),
        x,
        y,
        width,
        size,
        { color, font, bold, wrap: false },
      );
      cursorY = y + height;
      hasContent = true;
    }
    return cursorY;
  };
  const layerBudget = (needed: number) => ensure(needed, 1);
  void layerBudget;

  for (const block of blocks) {
    if (!builder.current()) break;
    switch (block.type) {
      case "title": {
        const titleSize = clamp(
          Math.min(
            34,
            ((opts.width - opts.margin * 2) / Math.max(8, block.text.length)) *
              1.6,
          ),
          22,
          34,
        );
        const titleLines = wrapText(
          sanitizeText(block.text),
          contentWidth,
          titleSize,
          opts.titleFont,
          true,
          4,
        );
        const titleHeight = Math.max(1, titleLines.length) * titleSize * 1.3;
        ensure(titleHeight + 36, 4);
        const titleY = cursorY;
        builder.addText(
          "Title",
          titleLines.join("\n"),
          opts.margin,
          titleY,
          contentWidth,
          titleSize,
          {
            color: opts.ink,
            font: opts.titleFont,
            bold: true,
            wrap: false,
          },
        );
        cursorY = titleY + titleHeight + titleSize * 0.15;
        if (block.subtitle?.trim()) {
          cursorY += 4;
          addFlowText(
            block.subtitle,
            opts.margin,
            contentWidth,
            12,
            opts.font,
            opts.muted,
            false,
            { maxLines: 4, label: "Subtitle" },
          );
        }
        cursorY += 6;
        ensure(6, 1);
        builder.addRect(
          "Title rule",
          opts.margin,
          cursorY,
          Math.min(160, contentWidth * 0.32),
          3,
          opts.accent,
        );
        cursorY += 18;
        hasContent = true;
        break;
      }
      case "contact":
        addFlowText(
          block.text,
          opts.margin,
          contentWidth,
          10,
          opts.font,
          opts.muted,
          false,
          { maxLines: 6, label: "Contact" },
        );
        cursorY += 8;
        break;
      case "heading": {
        const level = clamp(block.level ?? 1, 1, 4);
        const size = level === 1 ? 15 : level === 2 ? 13 : 11.5;
        ensure(size * 2 + 22, 3);
        cursorY += level === 1 ? 12 : 8;
        addFlowText(
          block.text.toUpperCase(),
          opts.margin,
          contentWidth,
          size,
          opts.font,
          opts.accent,
          true,
          { maxLines: 3, label: "Heading" },
        );
        if (level === 1) {
          ensure(6, 1);
          builder.addRect(
            "Section rule",
            opts.margin,
            cursorY + 2,
            contentWidth,
            0.8,
            opts.accent,
          );
          cursorY += 7;
        } else cursorY += 2;
        break;
      }
      case "paragraph": {
        const size = block.small ? 9.5 : 10.5;
        addFlowText(
          block.text,
          opts.margin,
          contentWidth,
          size,
          opts.font,
          block.muted ? opts.muted : opts.ink,
          false,
          { maxLines: 400, label: "Paragraph" },
        );
        cursorY += 5;
        break;
      }
      case "list": {
        let index = 0;
        for (const item of block.items) {
          index += 1;
          const prefix = block.ordered ? `${index}. ` : "• ";
          const prefixWidth =
            estimateTextWidth(prefix, 10.5, opts.font, true) + 3;
          const raw = sanitizeText(item).trim();
          if (!raw) continue;
          const wrapWidth = Math.max(60, contentWidth - prefixWidth);
          const firstLines = wrapText(
            raw,
            wrapWidth,
            10.5,
            opts.font,
            false,
            3,
          );
          ensure(firstLines.length * 13.6 + 8, 2);
          if (currentLayers() + 2 > 80) newPage();
          const markerY = cursorY;
          builder.addText(
            "List marker",
            prefix.trimEnd(),
            opts.margin,
            markerY,
            prefixWidth,
            10.5,
            {
              color: opts.accent,
              font: opts.font,
              bold: true,
              wrap: false,
            },
          );
          addFlowText(
            raw,
            opts.margin + prefixWidth,
            wrapWidth,
            10.5,
            opts.font,
            opts.ink,
            false,
            {
              maxLines: 40,
              label: "List item",
            },
          );
          cursorY += 2;
        }
        cursorY += 6;
        break;
      }
      case "quote": {
        const startY = cursorY;
        addFlowText(
          block.text,
          opts.margin + 12,
          contentWidth - 12,
          10.5,
          opts.titleFont,
          opts.muted,
          false,
          {
            maxLines: 120,
            label: "Quote",
          },
        );
        if (hasContent) {
          const h = Math.max(10, cursorY - startY);
          const rect = builder.addRect(
            "Quote rule",
            opts.margin,
            startY + 1,
            2.5,
            h - 2,
            opts.accent,
          );
          if (rect) {
            // Move bar below text in z-order so it does not hide anything.
            const layers = builder.current()!.layers;
            layers.pop();
            layers.unshift?.(rect);
          }
        }
        cursorY += 6;
        break;
      }
      case "rule": {
        ensure(8, 1);
        builder.addRect(
          "Divider",
          opts.margin,
          cursorY + 2,
          contentWidth,
          0.6,
          "#d8d8d4",
        );
        cursorY += 10;
        hasContent = true;
        break;
      }
      case "spacer":
        cursorY += block.size ?? 8;
        break;
      case "table": {
        if (!block.rows.length) break;
        const columns = Math.max(...block.rows.map((row) => row.length));
        if (columns < 1) break;
        const colWidth = contentWidth / Math.min(columns, 6);
        ensure(22, 2);
        for (const row of block.rows) {
          const cells = row.slice(0, 6);
          const lineSize = 9.5;
          const wrapped = cells.map((cell) =>
            wrapText(cell, colWidth - 6, lineSize, opts.font, false, 6),
          );
          const maxLines = Math.max(1, ...wrapped.map((lines) => lines.length));
          const rowHeight = maxLines * lineSize * 1.3 + 6;
          ensure(rowHeight + 4, 2 + cells.length);
          const y = cursorY;
          if (builder.current()!.layers.length + cells.length + 2 > 80)
            newPage();
          for (let c = 0; c < wrapped.length; c++) {
            const lines = wrapped[c]!.filter((line) => line.length > 0);
            if (!lines.length) continue;
            builder.addText(
              `Cell ${c + 1}`,
              lines.join("\n"),
              opts.margin + c * colWidth + 3,
              y + 2,
              colWidth - 6,
              lineSize,
              {
                color: opts.ink,
                font: opts.font,
                bold: false,
                wrap: false,
              },
            );
          }
          builder.addRect(
            "Row rule",
            opts.margin,
            y + rowHeight - 1,
            contentWidth,
            0.5,
            "#dedede",
          );
          cursorY += rowHeight;
          hasContent = true;
        }
        cursorY += 8;
        break;
      }
    }
  }
  return builder.finish(id);
}
