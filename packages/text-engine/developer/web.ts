/** Group E: web development and CSS capabilities. */
import {
  escapeHtml,
  ok,
  optionalNumber,
  optionalString,
  requireString,
} from "./core.ts";
import type { DeveloperInput, DeveloperOutput } from "./types.ts";

function cssPreview(
  css: string,
  sample = '<div class="preview">Utilora</div>',
): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
body{font-family:Geist,system-ui,sans-serif;margin:0;padding:24px;background:#f7f7f7;color:#181818}
.preview{min-height:120px;display:grid;place-items:center;border-radius:12px;background:#fff;padding:24px}
${css}
</style></head><body>${sample}</body></html>`;
}

function cssResult(
  css: string,
  sample?: string,
  details: DeveloperOutput["details"] = {},
): DeveloperOutput {
  return ok(css, "css", details, {
    preview: { kind: "html", value: cssPreview(css, sample) },
  });
}

function colorValue(raw: string): {
  r: number;
  g: number;
  b: number;
  a: number;
  hex: string;
} {
  const text = raw.trim().toLowerCase();
  const clamp = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)));
  const alpha = (value: number) => Math.max(0, Math.min(1, value));
  let match: RegExpExecArray | null;
  if ((match = /^#([0-9a-f]{3,8})$/i.exec(text))) {
    const digits = match[1]!;
    const expanded =
      digits.length <= 4
        ? [...digits].map((digit) => digit + digit).join("")
        : digits;
    const r = Number.parseInt(expanded.slice(0, 2), 16);
    const g = Number.parseInt(expanded.slice(2, 4), 16);
    const b = Number.parseInt(expanded.slice(4, 6), 16);
    const a =
      expanded.length === 8
        ? Number.parseInt(expanded.slice(6, 8), 16) / 255
        : 1;
    return {
      r,
      g,
      b,
      a,
      hex: `#${[r, g, b].map((item) => item.toString(16).padStart(2, "0")).join("")}`,
    };
  }
  if (
    (match =
      /^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(
        text,
      ))
  ) {
    const r = clamp(Number(match[1]));
    const g = clamp(Number(match[2]));
    const b = clamp(Number(match[3]));
    const rawAlpha = match[4];
    const a = rawAlpha
      ? alpha(
          rawAlpha.endsWith("%")
            ? Number.parseFloat(rawAlpha) / 100
            : Number(rawAlpha),
        )
      : 1;
    return {
      r,
      g,
      b,
      a,
      hex: `#${[r, g, b].map((item) => item.toString(16).padStart(2, "0")).join("")}`,
    };
  }
  if (
    (match =
      /^hsla?\(\s*([\d.]+)(?:deg)?\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(
        text,
      ))
  ) {
    const h = ((Number(match[1]) % 360) + 360) % 360;
    const s = Math.max(0, Math.min(100, Number(match[2]))) / 100;
    const l = Math.max(0, Math.min(100, Number(match[3]))) / 100;
    const a = match[4]
      ? alpha(
          match[4].endsWith("%")
            ? Number.parseFloat(match[4]) / 100
            : Number(match[4]),
        )
      : 1;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r, g, b] =
      h < 60
        ? [c, x, 0]
        : h < 120
          ? [x, c, 0]
          : h < 180
            ? [0, c, x]
            : h < 240
              ? [0, x, c]
              : h < 300
                ? [x, 0, c]
                : [c, 0, x];
    const rgb = [r, g, b].map((item) => clamp((item + m) * 255));
    return {
      r: rgb[0]!,
      g: rgb[1]!,
      b: rgb[2]!,
      a,
      hex: `#${rgb.map((item) => item.toString(16).padStart(2, "0")).join("")}`,
    };
  }
  const named: Record<string, string> = {
    black: "#000000",
    white: "#ffffff",
    red: "#ff0000",
    lime: "#00ff00",
    blue: "#0000ff",
    yellow: "#ffff00",
    cyan: "#00ffff",
    magenta: "#ff00ff",
    silver: "#c0c0c0",
    gray: "#808080",
    maroon: "#800000",
    olive: "#808000",
    green: "#008000",
    purple: "#800080",
    teal: "#008080",
    navy: "#000080",
    orange: "#ffa500",
    transparent: "#00000000",
  };
  if (named[text]) return colorValue(named[text]);
  throw new Error(
    `Unsupported color “${raw}”. Use hex, rgb(a), hsl(a) or a basic CSS name.`,
  );
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const red = r / 255,
    green = g / 255,
    blue = b / 255;
  const max = Math.max(red, green, blue),
    min = Math.min(red, green, blue);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === red) h = ((green - blue) / delta) % 6;
    else if (max === green) h = (blue - red) / delta + 2;
    else h = (red - green) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return [h, s * 100, l * 100];
}

function luminance(color: { r: number; g: number; b: number }): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel(color.r) +
    0.7152 * channel(color.g) +
    0.0722 * channel(color.b)
  );
}

export function colorConvert(input: DeveloperInput): DeveloperOutput {
  const color = colorValue(requireString(input, "input", "Color"));
  const [h, s, l] = rgbToHsl(color.r, color.g, color.b);
  const formats = {
    hex: color.hex,
    rgb: `rgb(${color.r} ${color.g} ${color.b}${color.a < 1 ? ` / ${color.a}` : ""})`,
    hsl: `hsl(${h.toFixed(1)} ${s.toFixed(1)}% ${l.toFixed(1)}%${color.a < 1 ? ` / ${color.a}` : ""})`,
  };
  const target = optionalString(input, "to", "all");
  const output =
    target === "all"
      ? Object.entries(formats)
          .map(([key, value]) => `${key}: ${value}`)
          .join("\n")
      : (formats[target as keyof typeof formats] ??
        (() => {
          throw new Error("Target must be hex, rgb, hsl or all.");
        })());
  return ok(
    output,
    "text",
    { red: color.r, green: color.g, blue: color.b, alpha: color.a },
    {
      preview: {
        kind: "html",
        value: `<div style="width:100%;height:100px;border-radius:12px;background:${formats.rgb}"></div>`,
      },
    },
  );
}

export function contrastCheck(input: DeveloperInput): DeveloperOutput {
  const foreground = colorValue(
    requireString(input, "foreground", "Foreground color"),
  );
  const background = colorValue(
    requireString(input, "background", "Background color"),
  );
  const l1 = luminance(foreground),
    l2 = luminance(background);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const normalAA = ratio >= 4.5,
    normalAAA = ratio >= 7,
    largeAA = ratio >= 3,
    largeAAA = ratio >= 4.5;
  const output = `Contrast ratio: ${ratio.toFixed(2)}:1\nNormal text: AA ${normalAA ? "pass" : "fail"}, AAA ${normalAAA ? "pass" : "fail"}\nLarge text: AA ${largeAA ? "pass" : "fail"}, AAA ${largeAAA ? "pass" : "fail"}`;
  return ok(
    output,
    "text",
    { ratio: Number(ratio.toFixed(2)), normalAA, normalAAA, largeAA, largeAAA },
    {
      preview: {
        kind: "html",
        value: `<div style="padding:24px;border-radius:12px;color:${foreground.hex};background:${background.hex};font-size:24px">Sample text at 24px</div>`,
      },
      warnings:
        ratio < 4.5 ? ["Normal text does not meet WCAG AA (4.5:1)."] : [],
    },
  );
}

export function cssGradient(input: DeveloperInput): DeveloperOutput {
  const type = optionalString(input, "type", "linear");
  const angle = optionalNumber(input, "angle", 135, -360, 360);
  const colors = optionalString(input, "colors", "#d3fa72,#425bff");
  const stops = colors
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (stops.length < 2)
    throw new Error("Use at least two comma-separated colors.");
  const css =
    type === "radial"
      ? `background: radial-gradient(circle, ${stops.join(", ")});`
      : type === "conic"
        ? `background: conic-gradient(from ${angle}deg, ${stops.join(", ")});`
        : `background: linear-gradient(${angle}deg, ${stops.join(", ")});`;
  return cssResult(
    css,
    '<div class="preview" style="min-height:180px"></div>',
    { type, stops: stops.length },
  );
}

export function boxShadow(input: DeveloperInput): DeveloperOutput {
  const x = optionalNumber(input, "x", 0),
    y = optionalNumber(input, "y", 8);
  const blur = optionalNumber(input, "blur", 24, 0),
    spread = optionalNumber(input, "spread", 0);
  const color = optionalString(input, "color", "rgba(0,0,0,.18)");
  const inset = optionalString(input, "inset", "no") === "yes" ? " inset" : "";
  const css = `box-shadow: ${x}px ${y}px ${blur}px ${spread}px ${color}${inset};`;
  return cssResult(
    css,
    '<div class="preview" style="margin:24px;background:#fff">Shadow preview</div>',
  );
}

export function textShadow(input: DeveloperInput): DeveloperOutput {
  const x = optionalNumber(input, "x", 1),
    y = optionalNumber(input, "y", 2);
  const blur = optionalNumber(input, "blur", 2, 0);
  const color = optionalString(input, "color", "rgba(0,0,0,.35)");
  const css = `text-shadow: ${x}px ${y}px ${blur}px ${color};`;
  return cssResult(
    css,
    '<div class="preview" style="font-size:36px;font-weight:700">Text shadow</div>',
  );
}

export function borderRadius(input: DeveloperInput): DeveloperOutput {
  const value = optionalNumber(input, "radius", 16, 0, 500);
  const unit = optionalString(input, "unit", "px");
  if (!["px", "%", "rem"].includes(unit))
    throw new Error("Radius unit must be px, % or rem.");
  const css = `border-radius: ${value}${unit};`;
  return cssResult(
    css,
    '<div class="preview" style="width:140px;height:100px;background:#d3fa72;border-radius:inherit"></div>',
  );
}

export function flexboxPlayground(input: DeveloperInput): DeveloperOutput {
  const direction = optionalString(input, "direction", "row");
  const justify = optionalString(input, "justify", "center");
  const align = optionalString(input, "align", "center");
  const gap = optionalNumber(input, "gap", 12, 0, 200);
  const wrap = optionalString(input, "wrap", "wrap");
  const css = `display: flex;\nflex-direction: ${direction};\njustify-content: ${justify};\nalign-items: ${align};\nflex-wrap: ${wrap};\ngap: ${gap}px;`;
  return cssResult(
    css,
    '<div class="preview" style="display:flex;flex-direction:row;justify-content:center;align-items:center;gap:12px"><span style="padding:10px;background:#d3fa72;border-radius:8px">1</span><span style="padding:10px;background:#425bff;color:#fff;border-radius:8px">2</span><span style="padding:10px;background:#ff6937;border-radius:8px">3</span></div>',
  );
}

export function gridPlayground(input: DeveloperInput): DeveloperOutput {
  const columns = optionalNumber(input, "columns", 3, 1, 12);
  const rows = optionalNumber(input, "rows", 2, 1, 12);
  const gap = optionalNumber(input, "gap", 12, 0, 200);
  const css = `display: grid;\ngrid-template-columns: repeat(${columns}, minmax(0, 1fr));\ngrid-template-rows: repeat(${rows}, minmax(48px, auto));\ngap: ${gap}px;`;
  const cells = Array.from(
    { length: columns * rows },
    (_, index) =>
      `<span style="display:grid;place-items:center;padding:12px;background:${index % 2 ? "#425bff" : "#d3fa72"};color:${index % 2 ? "#fff" : "#181818"};border-radius:8px">${index + 1}</span>`,
  ).join("");
  return cssResult(
    css,
    `<div class="preview" style="display:grid;grid-template-columns:repeat(${columns},minmax(0,1fr));gap:${gap}px">${cells}</div>`,
  );
}

export function transformGenerator(input: DeveloperInput): DeveloperOutput {
  const translateX = optionalNumber(input, "translateX", 0);
  const translateY = optionalNumber(input, "translateY", 0);
  const rotate = optionalNumber(input, "rotate", 0);
  const scale = optionalNumber(input, "scale", 1);
  const skew = optionalNumber(input, "skew", 0);
  const css = `transform: translate(${translateX}px, ${translateY}px) rotate(${rotate}deg) scale(${scale}) skew(${skew}deg);\ntransform-origin: center;`;
  return cssResult(
    css,
    '<div class="preview"><div style="padding:20px 28px;background:#d3fa72;border-radius:12px;font-weight:700">Transformed</div></div>',
  );
}

export function animationGenerator(input: DeveloperInput): DeveloperOutput {
  const name = optionalString(input, "name", "utilora-fade").replace(
    /[^A-Za-z0-9_-]/g,
    "-",
  );
  const duration = optionalNumber(input, "duration", 1.2, 0.1, 60);
  const timing = optionalString(input, "timing", "ease");
  const from = optionalString(
    input,
    "from",
    "opacity: 0; transform: translateY(12px);",
  );
  const to = optionalString(
    input,
    "to",
    "opacity: 1; transform: translateY(0);",
  );
  const css = `@keyframes ${name} {\n  from { ${from} }\n  to { ${to} }\n}\n.animated {\n  animation: ${name} ${duration}s ${timing} infinite alternate;\n}`;
  return cssResult(
    css,
    '<div class="preview"><div class="animated" style="padding:20px 28px;background:#425bff;color:#fff;border-radius:12px">Animated</div></div>',
    { name, duration },
  );
}

export function transitionGenerator(input: DeveloperInput): DeveloperOutput {
  const property = optionalString(input, "property", "all");
  const duration = optionalNumber(input, "duration", 0.25, 0, 60);
  const timing = optionalString(input, "timing", "ease");
  const delay = optionalNumber(input, "delay", 0, 0, 60);
  const css = `transition: ${property} ${duration}s ${timing} ${delay}s;`;
  return cssResult(
    css,
    '<div class="preview"><div class="transition" style="padding:20px 28px;background:#d3fa72;border-radius:12px">Hover me</div></div>',
  );
}

export function clipPath(input: DeveloperInput): DeveloperOutput {
  const shape = optionalString(input, "shape", "polygon");
  const value = optionalString(
    input,
    "value",
    "50% 0, 100% 50%, 50% 100%, 0 50%",
  );
  const css =
    shape === "polygon"
      ? `clip-path: polygon(${value});`
      : shape === "circle"
        ? `clip-path: circle(${value.replace(/[^0-9.% ]/g, "") || "50%"});`
        : `clip-path: ${shape}(${value});`;
  return cssResult(
    css,
    '<div class="preview"><div style="width:160px;height:120px;background:#ff6937;clip-path:inherit;border-radius:8px"></div></div>',
  );
}

export function filterGenerator(input: DeveloperInput): DeveloperOutput {
  const blur = optionalNumber(input, "blur", 0, 0, 100);
  const brightness = optionalNumber(input, "brightness", 100, 0, 500);
  const contrast = optionalNumber(input, "contrast", 100, 0, 500);
  const saturate = optionalNumber(input, "saturate", 100, 0, 500);
  const grayscale = optionalNumber(input, "grayscale", 0, 0, 100);
  const hue = optionalNumber(input, "hue", 0, -360, 360);
  const css = `filter: blur(${blur}px) brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) grayscale(${grayscale}%) hue-rotate(${hue}deg);`;
  return cssResult(
    css,
    '<div class="preview"><div style="width:160px;height:110px;background:linear-gradient(135deg,#d3fa72,#425bff,#ff6937);filter:inherit;border-radius:10px"></div></div>',
  );
}

export function mediaQueryBuilder(input: DeveloperInput): DeveloperOutput {
  const minWidth = optionalNumber(input, "minWidth", 768, 0, 100000);
  const maxWidth = optionalNumber(input, "maxWidth", 0, 0, 100000);
  const orientation = optionalString(input, "orientation", "any");
  const scheme = optionalString(input, "scheme", "any");
  const reduced = optionalString(input, "reducedMotion", "any");
  const parts: string[] = [];
  if (minWidth) parts.push(`(min-width: ${minWidth}px)`);
  if (maxWidth) parts.push(`(max-width: ${maxWidth}px)`);
  if (orientation !== "any") parts.push(`(orientation: ${orientation})`);
  if (scheme !== "any") parts.push(`(prefers-color-scheme: ${scheme})`);
  if (reduced !== "any") parts.push(`(prefers-reduced-motion: ${reduced})`);
  const query = parts.length ? parts.join(" and ") : "(min-width: 0px)";
  const css = `@media ${query} {\n  /* styles here */\n}`;
  return ok(css, "css", { conditions: parts.length });
}

export function viewportPreview(input: DeveloperInput): DeveloperOutput {
  const width = optionalNumber(input, "width", 390, 120, 10000);
  const height = optionalNumber(input, "height", 844, 120, 10000);
  const scale = optionalNumber(input, "scale", 0.5, 0.1, 1);
  const label = `${Math.round(width)} × ${Math.round(height)} px`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#e9e9e9}iframe{border:0;width:${width * scale}px;height:${height * scale}px;background:#fff;box-shadow:0 8px 30px #0003;border-radius:12px}body{display:grid;place-items:center;min-height:100vh}</style></head><body><iframe title="Viewport preview" sandbox="" srcdoc="${escapeHtml(`<body style='margin:0;font-family:system-ui;display:grid;place-items:center;min-height:100vh;background:#f7f7f7'><div style='text-align:center'><strong style='font-size:24px'>${label}</strong><p>The preview is sandboxed with no scripts.</p></div></body>`)}"></iframe></body></html>`;
  return ok(
    `Viewport: ${label}\nScale: ${scale}\nRendered: ${Math.round(width * scale)} × ${Math.round(height * scale)} px`,
    "text",
    {
      width,
      height,
      scale,
      mobile: width < 768,
      tablet: width >= 768 && width < 1024,
      desktop: width >= 1024,
    },
    {
      preview: { kind: "html", value: html },
      assumptions: [
        "The preview is a sandboxed iframe with scripts disabled. It does not emulate a device user agent or touch input.",
      ],
    },
  );
}
