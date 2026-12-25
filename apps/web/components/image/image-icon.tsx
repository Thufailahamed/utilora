import type { ReactNode } from "react";
import {
  AQUA,
  BLUE,
  Dot,
  DrawnIcon,
  type DrawnArt,
  GREEN,
  INK,
  LIME,
  Line,
  ORANGE,
  PINK,
  Page,
  Photo,
  RED,
  SKY,
  Tag,
  VIOLET,
  Word,
  YELLOW,
} from "@/components/ui/drawn-icon";

const WHITE = "#fff";
const GREY = "#c9c9c4";

/** The landscape again, in any colours. */
function Scene({
  x,
  y,
  w,
  h,
  sky,
  sun,
  hill,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  sky: string;
  sun: string;
  hill: string;
}) {
  const b = y + h;
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="2.5" fill={sky} />
      <circle cx={x + w * 0.72} cy={y + h * 0.3} r={h * 0.13} fill={sun} />
      <path
        fill={hill}
        d={`M${x} ${b - 2.5}V${b - h * 0.28}L${x + w * 0.33} ${y + h * 0.42}L${x + w * 0.58} ${b - h * 0.24}L${x + w * 0.74} ${b - h * 0.42}L${x + w} ${b - h * 0.18}V${b - 2.5}a2.5 2.5 0 0 1-2.5 2.5H${x + 2.5}a2.5 2.5 0 0 1-2.5-2.5Z`}
      />
    </>
  );
}

/** Transparency squares. */
function Checker({
  x,
  y,
  w,
  h,
  cols = 6,
  rows = 6,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  cols?: number;
  rows?: number;
}) {
  const cw = (w - 2) / cols;
  const ch = (h - 2) / rows;
  let d = "";
  for (let r = 0; r < rows; r++)
    for (let c = r % 2; c < cols; c += 2)
      d += `M${(x + 1 + c * cw).toFixed(2)} ${(y + 1 + r * ch).toFixed(2)}h${cw.toFixed(2)}v${ch.toFixed(2)}h${(-cw).toFixed(2)}z`;
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="2.5" fill={WHITE} />
      <path stroke="none" fill={GREY} d={d} />
    </>
  );
}

/** Flat colour squares, for pixels and mosaics. */
const Blocks = ({
  x,
  y,
  size,
  rows,
}: {
  x: number;
  y: number;
  size: number;
  rows: string[][];
}) => (
  <g stroke="none">
    {rows.map((row, r) =>
      row.map((fill, c) => (
        <rect
          key={`${r}-${c}`}
          x={x + c * size}
          y={y + r * size}
          width={size + 0.1}
          height={size + 0.1}
          fill={fill}
        />
      )),
    )}
  </g>
);

/** Head and shoulders, standing on the line y. */
const Person = ({
  x,
  y,
  s = 1,
  shirt = ORANGE,
  skin = "#ffd9b0",
}: {
  x: number;
  y: number;
  s?: number;
  shirt?: string;
  skin?: string;
}) => (
  <>
    <path
      fill={shirt}
      d={`M${x - 10 * s} ${y}c0-${7 * s} ${4 * s}-${10 * s} ${10 * s}-${10 * s}s${10 * s} ${3 * s} ${10 * s} ${10 * s}Z`}
    />
    <circle cx={x} cy={y - 14.5 * s} r={6 * s} fill={skin} />
    <path
      fill={INK}
      d={`M${x - 6 * s} ${y - 14.5 * s}a${6 * s} ${6 * s} 0 0 1 ${12 * s} 0c-${4 * s} 0-${6.5 * s}-${1 * s}-${8 * s}-${3 * s}-${0.6 * s} ${2 * s}-${2 * s} ${3 * s}-${4 * s} ${3 * s}Z`}
    />
  </>
);

const Heart = ({
  x,
  y,
  fill = RED,
}: {
  x: number;
  y: number;
  fill?: string;
}) => (
  <path
    fill={fill}
    d={`M${x} ${y + 5}c-3.500-2.400-5.500-4.300-5.500-6.700a2.900 2.900 0 0 1 5.500-1.300 2.900 2.900 0 0 1 5.500 1.300c0 2.400-2 4.300-5.500 6.700Z`}
  />
);
const Spark = ({
  x,
  y,
  r,
  fill = WHITE,
}: {
  x: number;
  y: number;
  r: number;
  fill?: string;
}) => (
  <path
    fill={fill}
    d={`M${x} ${y - r}Q${x + r * 0.2} ${y - r * 0.2} ${x + r} ${y}Q${x + r * 0.2} ${y + r * 0.2} ${x} ${y + r}Q${x - r * 0.2} ${y + r * 0.2} ${x - r} ${y}Q${x - r * 0.2} ${y - r * 0.2} ${x} ${y - r}Z`}
  />
);

const FORMAT: Record<string, string> = {
  JPG: BLUE,
  PNG: "#d8452b",
  WEBP: INK,
  AVIF: "#7a45e0",
  GIF: "#158a5f",
};

/** What a picture looks like in this format. */
function Sample({
  kind,
  x,
  y,
  w,
  h,
}: {
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  if (kind === "PNG")
    return (
      <>
        <Checker x={x} y={y} w={w} h={h} cols={8} rows={5} />
        <circle cx={x + w / 2} cy={y + h / 2} r={h * 0.32} fill={VIOLET} />
      </>
    );
  if (kind === "AVIF")
    return (
      <Scene x={x} y={y} w={w} h={h} sky={VIOLET} sun={YELLOW} hill={BLUE} />
    );
  if (kind === "SVG" || kind === "WEBP")
    return <Photo x={x} y={y} w={w} h={h} kind={kind.toLowerCase()} />;
  return <Photo x={x} y={y} w={w} h={h} />;
}

/** From one type to another: old label on top, new label on the picture. */
const change = (from: string, to: string): [string, ReactNode] => [
  YELLOW,
  <>
    <Sample kind={to} x={6} y={19} w={34} h={21} />
    <Line d="M35 7.500h2a3.500 3.500 0 0 1 3.500 3.500v4M37.500 12l3 3 3-3" />
    <Tag x={5} y={5} w={from.length > 3 ? 26 : 21} fill={WHITE} color={INK}>
      {from}
    </Tag>
    <Tag
      x={to.length > 3 ? 20 : 23}
      y={32}
      w={to.length > 3 ? 24 : 21}
      fill={FORMAT[to] ?? INK}
    >
      {to}
    </Tag>
  </>,
];

/** One type, pressed from both sides. */
const press = (kind: string): [string, ReactNode] => [
  AQUA,
  <>
    <Sample kind={kind} x={14} y={10} w={20} h={20} />
    <Line d="M3.500 20H11M8 16.500l3.500 3.500L8 23.500M44.500 20H37M40 16.500 36.500 20l3.500 3.500" />
    <Tag
      x={kind.length > 3 ? 12 : 13.5}
      y={30}
      w={kind.length > 3 ? 24 : 21}
      fill={FORMAT[kind] ?? INK}
    >
      {kind}
    </Tag>
  </>,
];

const ART: DrawnArt = {
  /* Convert */
  image_converter: [
    YELLOW,
    <>
      <Photo x={6} y={7} w={21} h={16} />
      <Photo x={21} y={25} w={21} h={16} kind="webp" />
      <Line d="M32 9h3.500a4 4 0 0 1 4 4v5.500M36 15.500l3.500 3.500 3.500-3.500M16 39h-3.500a4 4 0 0 1-4-4v-5.500M12 32.500 8.500 29 5 32.500" />
    </>,
  ],
  jpg_to_png: change("JPG", "PNG"),
  png_to_jpg: change("PNG", "JPG"),
  webp_to_jpg: change("WEBP", "JPG"),
  webp_to_png: change("WEBP", "PNG"),
  jpg_to_webp: change("JPG", "WEBP"),
  png_to_webp: change("PNG", "WEBP"),
  avif_to_jpg: change("AVIF", "JPG"),
  avif_to_png: change("AVIF", "PNG"),
  jpg_to_avif: change("JPG", "AVIF"),
  png_to_avif: change("PNG", "AVIF"),
  svg_to_png: change("SVG", "PNG"),
  svg_to_jpg: change("SVG", "JPG"),
  tiff_to_jpg: change("TIFF", "JPG"),
  tiff_to_png: change("TIFF", "PNG"),
  bmp_to_png: change("BMP", "PNG"),
  heic_to_jpg: change("HEIC", "JPG"),
  heic_to_png: change("HEIC", "PNG"),
  image_to_ico: [
    YELLOW,
    <>
      <rect x="6" y="8" width="36" height="32" rx="4" fill={WHITE} />
      <path fill={BLUE} d="M10 8h28a4 4 0 0 1 4 4v5H6v-5a4 4 0 0 1 4-4Z" />
      <path
        d="M11 12.500v.1M15.500 12.500v.1"
        stroke={WHITE}
        strokeWidth="2.6"
      />
      <rect x="10.500" y="21" width="15" height="15" rx="4" fill={ORANGE} />
      <circle cx="18" cy="28.500" r="3" fill={WHITE} />
      <rect x="30" y="21" width="7.500" height="7.500" rx="2" fill={LIME} />
      <Line d="M30 35h7.500" />
    </>,
  ],
  image_to_base64: [
    YELLOW,
    <>
      <Photo x={6} y={6} w={22} h={17} />
      <Page x={17} y={17} w={25} h={25} f={6} />
      <Word x={27.5} y={28.5} size={7.5} fill="#d8452b">
        iVBO
      </Word>
      <Word x={29.5} y={38} size={7.5} fill={BLUE}>
        Rw0K
      </Word>
    </>,
  ],

  /* Compress */
  image_compressor: [
    AQUA,
    <>
      <Photo x={8} y={15} w={32} h={18} />
      <Line d="M24 3v8.500M20 8l4 4 4-4M24 45v-8.500M20 40l4-4 4 4" />
    </>,
  ],
  compress_jpg: press("JPG"),
  compress_png: press("PNG"),
  compress_webp: press("WEBP"),
  compress_avif: press("AVIF"),
  compress_gif: [
    AQUA,
    <>
      <rect x="17" y="7" width="18" height="17" rx="2.500" fill={ORANGE} />
      <Photo x={12} y={12} w={18} h={18} />
      <Line d="M2.500 21H9M6 17.500 9.500 21 6 24.500M45.500 16H39M42 12.500 38.500 16l3.500 3.500" />
      <Tag x={13.5} y={30} w={21} fill={FORMAT.GIF!}>
        GIF
      </Tag>
    </>,
  ],
  image_compress_to_size: [
    AQUA,
    <>
      <Photo x={13} y={5} w={22} h={16} />
      <path fill={VIOLET} d="M7 21h34l-3 5H10Z" />
      <path
        fill={ORANGE}
        d="M12 26h24l4 13.500a2.500 2.500 0 0 1-2.400 3H10.400A2.500 2.500 0 0 1 8 39.500Z"
      />
      <Word x={24} y={37.8} size={8.5}>
        50KB
      </Word>
    </>,
  ],
  bulk_image_compressor: [
    AQUA,
    <>
      <rect x="15" y="5" width="25" height="18" rx="2.500" fill={ORANGE} />
      <rect x="11" y="10" width="25" height="18" rx="2.500" fill={YELLOW} />
      <Photo x={7} y={15} w={25} h={18} />
      <Dot x={34} y={34} r={8.5}>
        <Line d="M34 29.500v8.500M30.500 34.800 34 38.300l3.500-3.500" />
      </Dot>
    </>,
  ],
  optimize_images_for_web: [
    AQUA,
    <>
      <rect x="5" y="7" width="38" height="31" rx="4" fill={WHITE} />
      <path fill={VIOLET} d="M9 7h30a4 4 0 0 1 4 4v4H5v-4a4 4 0 0 1 4-4Z" />
      <path d="M10 11v.1M14.500 11v.1" strokeWidth="2.6" />
      <Photo x={10} y={20} w={18} h={13} />
      <path
        fill={YELLOW}
        d="m34 18-8.500 14H32l-2.500 11L41 27.500h-7L37.500 18Z"
      />
    </>,
  ],
  progressive_jpeg: [
    AQUA,
    <>
      <Photo x={8} y={6} w={32} h={27} />
      <Blocks
        x={9}
        y={20}
        size={6}
        rows={[
          [GREEN, "#58d2a6", GREEN, SKY, GREEN],
          ["#1fa574", GREEN, "#58d2a6", GREEN, "#1fa574"],
        ]}
      />
      <Line d="M8 20h32M8 19v11.500a2.500 2.500 0 0 0 2.500 2.500h27a2.500 2.500 0 0 0 2.500-2.500V19" />
      <rect x="8" y="37" width="32" height="5.500" rx="2.750" fill={WHITE} />
      <path
        fill={LIME}
        d="M10.750 37H27v5.500H10.750a2.750 2.750 0 0 1 0-5.500Z"
      />
    </>,
  ],

  /* Resize and crop */
  image_resizer: [
    ORANGE,
    <>
      <rect
        x="6"
        y="7"
        width="36"
        height="34"
        rx="2.500"
        strokeDasharray="3.500 3.500"
      />
      <Photo x={6} y={25} w={20} h={16} />
      <Line d="m27 23 9-9M28.500 13H37v8.500" />
    </>,
  ],
  bulk_image_resizer: [
    ORANGE,
    <>
      <rect x="5" y="6" width="17" height="9" rx="2" fill={YELLOW} />
      <rect x="5" y="19" width="8" height="11" rx="2" fill={VIOLET} />
      <rect x="5" y="34" width="13" height="8" rx="2" fill={LIME} />
      <Line d="M19 24.500h6M22 21l3.500 3.500L22 28" />
      <rect x="30" y="6" width="13" height="10" rx="2" fill={YELLOW} />
      <rect x="30" y="19" width="13" height="10" rx="2" fill={VIOLET} />
      <rect x="30" y="32" width="13" height="10" rx="2" fill={LIME} />
    </>,
  ],
  image_cropper: [
    ORANGE,
    <>
      <rect
        x="7"
        y="7"
        width="34"
        height="34"
        rx="2.500"
        fill={WHITE}
        opacity="0.55"
        stroke="none"
      />
      <Photo x={13} y={13} w={22} h={22} />
      <Line d="M13 4v31h31M4 13h31v31" />
    </>,
  ],
  circle_crop: [
    ORANGE,
    <>
      <rect
        x="6"
        y="6"
        width="36"
        height="36"
        rx="2.500"
        fill="none"
        strokeDasharray="3.500 3.500"
      />
      <circle cx="24" cy="24" r="14.500" fill={SKY} />
      <circle cx="29" cy="17.500" r="3" fill={YELLOW} />
      <path
        fill={GREEN}
        d="M10 28 18.500 20l7.500 8.500 4.500-4.500 7.200 5.300A14.500 14.500 0 0 1 10 28Z"
      />
    </>,
  ],
  image_rotate: [
    ORANGE,
    <>
      <g transform="rotate(14 24 28)">
        <Photo x={11} y={19} w={26} h={19} />
      </g>
      <Line d="M7 23A17.500 17.500 0 0 1 37 10.500M37.500 4.500V11H31" />
      <Dot x={7} y={25.5} r={2.2} fill={WHITE} />
    </>,
  ],
  image_flip: [
    ORANGE,
    <>
      <path fill={BLUE} d="M19 10v28H5Z" />
      <path fill={WHITE} strokeDasharray="3.500 3.500" d="M29 10v28h14Z" />
      <Line d="M24 5v4M24 14v4M24 23v4M24 32v4M24 41v2" />
    </>,
  ],
  image_aspect_ratio: [
    ORANGE,
    <>
      <rect x="6" y="14" width="36" height="20" rx="2.500" fill={WHITE} />
      <rect x="15" y="5" width="18" height="38" rx="2.500" fill={LIME} />
      <Line d="M15 14h18M15 34h18" />
      <Word x={24} y={27} size={7.6}>
        9:16
      </Word>
    </>,
  ],
  image_resize_percentage: [
    ORANGE,
    <>
      <Photo x={6} y={7} w={30} h={24} />
      <circle cx="32" cy="31" r="11" fill={LIME} />
      <Word x={32} y={34.4} size={9.5}>
        50%
      </Word>
    </>,
  ],
  image_physical_size: [
    ORANGE,
    <>
      <Photo x={14} y={6} w={27} h={21} />
      <rect x="5" y="31" width="38" height="11" rx="2.500" fill={YELLOW} />
      <Line d="M11 31v5M17 31v3.500M23 31v5M29 31v3.500M35 31v5M5.500 7.500h4M7.500 7.500v18M5.500 25.500h4" />
    </>,
  ],
  add_padding: [
    ORANGE,
    <>
      <rect x="5" y="5" width="38" height="38" rx="3" fill={WHITE} />
      <Photo x={15} y={16} w={18} h={16} />
      <Line
        d="M24 12.500V8M24 35.500V40M11.500 24H8M36.500 24H40"
        c="#d8452b"
      />
    </>,
  ],
  extend_image_canvas: [
    ORANGE,
    <>
      <rect
        x="5"
        y="11"
        width="38"
        height="26"
        rx="2.500"
        fill={WHITE}
        strokeDasharray="3.500 3.500"
      />
      <Photo x={5} y={11} w={21} h={26} />
      <Line d="M30 24h8M35 20.500l3.500 3.500-3.500 3.500" />
    </>,
  ],
  image_dpi: [
    ORANGE,
    <>
      <rect x="6" y="6" width="36" height="24" rx="2.500" fill={WHITE} />
      <path
        d="M12 12v.1M12 18v.1M12 24v.1M19 12v.1M19 18v.1M19 24v.1"
        strokeWidth="3.6"
      />
      <path
        d="M27 11v.1M31 11v.1M35 11v.1M27 15v.1M31 15v.1M35 15v.1M27 19v.1M31 19v.1M35 19v.1M27 23v.1M31 23v.1M35 23v.1M38 11v.1M38 15v.1M38 19v.1M38 23v.1"
        strokeWidth="2"
        stroke={BLUE}
      />
      <Line d="M23 6v24" />
      <rect x="6" y="30" width="36" height="13" rx="3" fill={LIME} />
      <Word x={24} y={39.6} size={8.6}>
        300 dpi
      </Word>
    </>,
  ],

  /* Edit and enhance */
  image_brightness: [
    VIOLET,
    <>
      <circle cx="24" cy="24" r="9" fill={YELLOW} />
      <Line d="M24 5v5M24 38v5M5 24h5M38 24h5M10.500 10.500l3.500 3.500M34 34l3.500 3.500M37.500 10.500 34 14M14 34l-3.500 3.500" />
    </>,
  ],
  image_contrast: [
    VIOLET,
    <>
      <circle cx="24" cy="24" r="17" fill={WHITE} />
      <path fill={INK} d="M24 7a17 17 0 0 1 0 34Z" />
      <circle cx="24" cy="24" r="7.500" fill={INK} stroke="none" />
      <path fill={WHITE} stroke="none" d="M24 16.500a7.500 7.500 0 0 1 0 15Z" />
    </>,
  ],
  image_saturation: [
    VIOLET,
    <>
      <path
        fill={RED}
        d="M24 5c7.500 9 12.500 15 12.500 22.500a12.500 12.500 0 0 1-25 0C11.500 20 16.500 14 24 5Z"
      />
      <path
        fill={YELLOW}
        d="M11.700 25h24.600a12.500 12.500 0 0 1-1.800 9H13.500a12.500 12.500 0 0 1-1.800-9Z"
      />
      <path fill={BLUE} d="M13.500 34h21a12.500 12.500 0 0 1-21 0Z" />
      <Line d="M24 5c7.500 9 12.500 15 12.500 22.500a12.500 12.500 0 0 1-25 0C11.500 20 16.500 14 24 5Z" />
    </>,
  ],
  image_exposure: [
    VIOLET,
    <>
      <rect x="7" y="7" width="34" height="34" rx="5" fill={WHITE} />
      <path
        fill={INK}
        d="M41 12v24a5 5 0 0 1-5 5H12a5 5 0 0 1-3.500-1.500l31-31A5 5 0 0 1 41 12Z"
      />
      <Line d="M18 12.500v9M13.500 17h9" />
      <path stroke={WHITE} d="M26.500 31.500h9" />
    </>,
  ],
  image_temperature: [
    VIOLET,
    <>
      <path
        fill={WHITE}
        d="M18 11a5 5 0 0 1 10 0v16.500a8.500 8.500 0 1 1-10 0Z"
      />
      <circle cx="23" cy="34.500" r="4.500" fill={RED} />
      <Line d="M23 30V16" c={RED} />
      <circle cx="37" cy="12" r="3.500" fill={YELLOW} />
      <Line d="M34 23h5M34 29h5M8 9v9M4 11.200l8 4.600M12 11.200l-8 4.600" />
    </>,
  ],
  image_sharpen: [
    VIOLET,
    <>
      <path fill={SKY} d="M14 9h20l9 11-19 21L5 20Z" />
      <path fill={WHITE} d="M17 20h14l-7 21Z" />
      <path fill={AQUA} d="M14 9 5 20h12Z" />
      <Line d="M14 9h20l9 11-19 21L5 20ZM5 20h38M17 20l7-11 7 11M17 20l7 21 7-21M14 9l3 11M34 9l-3 11" />
    </>,
  ],
  image_blur: [
    VIOLET,
    <>
      <circle
        cx="24"
        cy="24"
        r="18"
        stroke="none"
        fill={WHITE}
        opacity="0.35"
      />
      <circle
        cx="24"
        cy="24"
        r="14"
        stroke="none"
        fill={WHITE}
        opacity="0.55"
      />
      <path
        fill={SKY}
        d="M24 11c5 6 8.500 10 8.500 15a8.500 8.500 0 0 1-17 0c0-5 3.500-9 8.500-15Z"
      />
      <Line d="M20 27a4 4 0 0 0 3.500 3.500" c={WHITE} />
      <Line d="M24 3.500v.1M24 44.500v.1M3.500 24v.1M44.500 24v.1M9.500 9.500v.1M38.500 9.500v.1M9.500 38.500v.1M38.500 38.500v.1" />
    </>,
  ],
  image_noise_reduction: [
    VIOLET,
    <>
      <Photo x={6} y={9} w={36} h={30} />
      <path
        fill={WHITE}
        d="M8.500 9H22v30H8.500A2.500 2.500 0 0 1 6 36.500v-25A2.500 2.500 0 0 1 8.500 9Z"
      />
      <path
        d="M10 14v.1M16 13v.1M13 18v.1M19 17v.1M9.500 22v.1M16 22.500v.1M12.500 27v.1M19 26v.1M10 32v.1M15.500 31.500v.1M13 35.500v.1M19 34.500v.1"
        strokeWidth="2.4"
      />
      <Line d="M22 5v38" />
    </>,
  ],
  image_grayscale: [
    VIOLET,
    <>
      <Photo x={6} y={9} w={36} h={30} />
      <path
        fill="#dcdcd8"
        d="M24 9h15.500a2.500 2.500 0 0 1 2.500 2.500v25a2.500 2.500 0 0 1-2.500 2.500H24Z"
      />
      <circle cx="33" cy="17.500" r="3.800" fill={WHITE} />
      <path
        fill="#8b8b87"
        d="M24 29.500 27 32l6-6 9 7.500v3a2.500 2.500 0 0 1-2.500 2.500H24Z"
      />
      <Line d="M24 5v38" />
    </>,
  ],
  image_sepia: [
    VIOLET,
    <>
      <g transform="rotate(-6 24 24)">
        <rect x="7" y="6" width="34" height="36" rx="2.500" fill={WHITE} />
        <Scene
          x={11}
          y={10}
          w={26}
          h={22}
          sky="#f3dcae"
          sun="#fff3d6"
          hill="#b9814a"
        />
        <Line d="M17 37h14" c="#b9814a" />
      </g>
    </>,
  ],
  image_invert: [
    VIOLET,
    <>
      <Photo x={5} y={6} w={25} h={20} />
      <Scene
        x={18}
        y={22}
        w={25}
        h={20}
        sky="#733900"
        sun={BLUE}
        hill="#ff6fb1"
      />
      <Line d="M36 9.500c3 1 4.500 3.500 4.500 7M37 14l3.500 3.500 3.500-3.500M12 38.500c-3-1-4.500-3.500-4.500-7M11 34l-3.500-3.500L4 34" />
    </>,
  ],
  image_auto_enhance: [
    VIOLET,
    <>
      <path
        fill={INK}
        d="m6.500 37.500 20-20 4 4-20 20a2.800 2.800 0 0 1-4-4Z"
      />
      <path fill={WHITE} d="m22.500 21.500 4-4 4 4-4 4Z" />
      <Spark x={34} y={12} r={7.5} fill={YELLOW} />
      <Spark x={14} y={13} r={5} fill={LIME} />
      <Spark x={37} y={33} r={5} />
    </>,
  ],

  /* Background and AI */
  image_remove_background: [
    GREEN,
    <>
      <Checker x={6} y={6} w={36} h={36} />
      <Person x={24} y={42} s={1.25} />
      <Line d="M8.500 6h31A2.500 2.500 0 0 1 42 8.500v31a2.500 2.500 0 0 1-2.500 2.500h-31A2.500 2.500 0 0 1 6 39.500v-31A2.500 2.500 0 0 1 8.500 6Z" />
    </>,
  ],
  image_change_background: [
    GREEN,
    <>
      <rect x="6" y="6" width="36" height="36" rx="2.500" fill={YELLOW} />
      <path
        fill={VIOLET}
        d="M24 6h15.500A2.500 2.500 0 0 1 42 8.500v31a2.500 2.500 0 0 1-2.500 2.500H24Z"
      />
      <circle cx="13" cy="13" r="3" fill={ORANGE} />
      <Spark x={36} y={13} r={4} />
      <Person x={24} y={42} s={1.15} shirt={RED} />
    </>,
  ],
  image_make_transparent: [
    GREEN,
    <>
      <Checker x={6} y={15} w={27} h={27} cols={5} rows={5} />
      <path
        fill={ORANGE}
        d="M8.500 15H33L6 42V17.500A2.500 2.500 0 0 1 8.500 15Z"
      />
      <path fill={WHITE} d="m22 25 11-11 5 5-11 11-5.500 1Z" />
      <path
        fill={INK}
        d="m31 12 2.500 0 3-4a4 4 0 0 1 6.500 5.500l-4.500 3.500 1 2.500-2 2-8.500-8Z"
      />
    </>,
  ],
  image_upscale: [
    GREEN,
    <>
      <Photo x={16} y={6} w={27} h={27} />
      <Photo x={5} y={27} w={15} h={14} />
      <rect x="25" y="29" width="17" height="13" rx="3" fill={LIME} />
      <Word x={33.5} y={39} size={9.5}>
        2×
      </Word>
    </>,
  ],
  image_remove_object: [
    GREEN,
    <>
      <Photo x={5} y={8} w={33} h={27} />
      <circle
        cx="17"
        cy="22"
        r="7"
        fill={WHITE}
        strokeDasharray="2.800 2.800"
      />
      <path
        fill={PINK}
        d="m25 32 9-9 8.500 8.500-9 9a2.500 2.500 0 0 1-3.500 0l-5-5a2.500 2.500 0 0 1 0-3.500Z"
      />
      <path
        fill={BLUE}
        d="m34 23 2-2a2.500 2.500 0 0 1 3.500 0l5 5a2.500 2.500 0 0 1 0 3.500l-2 2Z"
      />
    </>,
  ],
  image_pixelate: [
    GREEN,
    <>
      <Blocks
        x={8}
        y={8}
        size={8}
        rows={[
          [SKY, SKY, WHITE, YELLOW],
          [SKY, WHITE, SKY, ORANGE],
          [LIME, SKY, LIME, SKY],
          ["#158a5f", LIME, "#158a5f", LIME],
        ]}
      />
      <Line d="M8 8h32v32H8ZM16 8v32M24 8v32M32 8v32M8 16h32M8 24h32M8 32h32" />
    </>,
  ],
  image_blur_face: [
    GREEN,
    <>
      <path fill={BLUE} d="M7 43c0-7 6-10 17-10s17 3 17 10Z" />
      <circle cx="24" cy="21" r="14" fill="#ffd9b0" />
      <path
        fill={INK}
        d="M10 20A14 14 0 0 1 38 20c-9 0-15-2-19-6.500-1.500 3.500-4.500 6-9 6.500Z"
      />
      <Blocks
        x={9}
        y={19}
        size={6}
        rows={[
          ["#ffe9d2", "#e8b98a", "#ffd9b0", "#c98f5e", "#ffe9d2"],
          ["#e8b98a", "#ffe9d2", "#c98f5e", "#ffe9d2", "#e8b98a"],
        ]}
      />
      <rect x="9" y="19" width="30" height="12" rx="1" />
    </>,
  ],
  image_ocr: [
    GREEN,
    <>
      <Line d="M6 14V8.500A2.500 2.500 0 0 1 8.500 6H14M34 6h5.500A2.500 2.500 0 0 1 42 8.500V14M42 34v5.500a2.500 2.500 0 0 1-2.500 2.500H34M14 42H8.500A2.500 2.500 0 0 1 6 39.500V34" />
      <rect x="11" y="12" width="26" height="24" rx="2.500" fill={WHITE} />
      <Word x={24} y={27} size={14}>
        Aa
      </Word>
      <Line d="M16 31.500h16" c={RED} />
    </>,
  ],

  /* Create */
  photo_collage: [
    PINK,
    <>
      <rect x="5" y="5" width="38" height="38" rx="3" fill={WHITE} />
      <Photo x={9} y={9} w={17} h={30} />
      <rect x="29" y="9" width="10" height="13" rx="2" fill={YELLOW} />
      <circle cx="34" cy="15.500" r="2.500" fill={RED} />
      <rect x="29" y="25" width="10" height="14" rx="2" fill={VIOLET} />
      <Line d="m29.500 36 4-5 5.500 6" />
    </>,
  ],
  image_watermark: [
    PINK,
    <>
      <Photo x={5} y={8} w={38} h={30} />
      <circle cx="24" cy="23" r="9.500" fill={WHITE} />
      <Line d="M27.500 20a4.700 4.700 0 1 0 0 6" />
    </>,
  ],
  image_add_text: [
    PINK,
    <>
      <Photo x={5} y={7} w={38} h={34} />
      <rect x="11" y="13" width="26" height="17" fill={WHITE} />
      <Line d="M18 20.500V18h12v2.500M24 18v8M21.500 26h5" />
      <path
        fill={LIME}
        d="M9 11h4v4H9ZM35 11h4v4h-4ZM9 28h4v4H9ZM35 28h4v4h-4Z"
      />
    </>,
  ],
  image_add_border: [
    PINK,
    <>
      <rect x="5" y="5" width="38" height="38" rx="3" fill={ORANGE} />
      <Line d="m5.800 5.800 8 8M42.200 5.800l-8 8M5.800 42.200l8-8M42.200 42.200l-8-8" />
      <Photo x={13} y={13} w={22} h={22} />
    </>,
  ],
  image_rounded_corners: [
    PINK,
    <>
      <path fill={WHITE} d="M6 6h36v36H6Z" />
      <path
        fill={SKY}
        d="M6 16A10 10 0 0 1 16 6h16a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10H16A10 10 0 0 1 6 32Z"
      />
      <circle cx="31" cy="16" r="3.500" fill={YELLOW} />
      <path
        fill={GREEN}
        d="m6 31 11-11 9 10.500 5-5 11 8A10 10 0 0 1 32 42H16A10 10 0 0 1 6 32Z"
      />
    </>,
  ],
  image_combine: [
    PINK,
    <>
      <Photo x={5} y={9} w={19} h={30} />
      <Scene x={24} y={9} w={19} h={30} sky={YELLOW} sun={RED} hill={VIOLET} />
      <Dot x={24} y={24} r={7}>
        <Line d="M24 20.500v7M20.500 24h7" />
      </Dot>
    </>,
  ],
  image_split_grid: [
    PINK,
    <>
      <rect x="5" y="5" width="17" height="17" rx="2.500" fill={SKY} />
      <rect x="26" y="5" width="17" height="17" rx="2.500" fill={SKY} />
      <circle cx="34.500" cy="13" r="3.500" fill={YELLOW} />
      <rect x="5" y="26" width="17" height="17" rx="2.500" fill={SKY} />
      <rect x="26" y="26" width="17" height="17" rx="2.500" fill={SKY} />
      <path
        fill={GREEN}
        d="m5 36 10-8 7 6v6.500a2.500 2.500 0 0 1-2.500 2.500h-12A2.500 2.500 0 0 1 5 40.500ZM26 37l7-6 10 7v2.500a2.500 2.500 0 0 1-2.500 2.500h-12a2.500 2.500 0 0 1-2.500-2.500Z"
      />
    </>,
  ],
  meme_generator: [
    PINK,
    <>
      <rect x="5" y="5" width="38" height="38" rx="3" fill={SKY} />
      <circle cx="24" cy="24" r="10" fill={YELLOW} />
      <path fill={WHITE} d="M18.500 25h11a5.500 5.500 0 0 1-11 0Z" />
      <Line d="m18 21 2-1.500 2 1.500M26 21l2-1.500 2 1.500" />
      <path d="M12 10h24M15 38.500h18" strokeWidth="4" />
    </>,
  ],

  /* Social and ID */
  passport_photo: [
    LIME,
    <>
      <rect x="8" y="5" width="32" height="38" rx="3" fill={BLUE} />
      <rect x="13" y="10" width="22" height="24" rx="2" fill={WHITE} />
      <Person x={24} y={34} s={0.95} shirt={RED} />
      <Line d="M17 38.500h14" c={WHITE} />
    </>,
  ],
  social_media_resizer: [
    LIME,
    <>
      <rect x="5" y="6" width="15" height="26" rx="2.500" fill={PINK} />
      <rect x="23" y="6" width="20" height="20" rx="2.500" fill={ORANGE} />
      <rect x="13" y="29" width="30" height="13" rx="2.500" fill={SKY} />
      <Heart x={33} y={15.8} fill={WHITE} />
      <Line d="M9.500 12h6M9.500 17h6M21 35.500h14" />
    </>,
  ],
  youtube_thumbnail: [
    LIME,
    <>
      <Photo x={5} y={8} w={38} h={26} />
      <rect x="15" y="14" width="18" height="13" rx="4" fill={RED} />
      <path fill={WHITE} stroke="none" d="m22 17.500 6 3-6 3Z" />
      <Line d="M5 40h38" />
      <Dot x={19} y={40} r={3} fill={RED} />
    </>,
  ],
  instagram_grid: [
    LIME,
    <>
      <rect x="6" y="6" width="36" height="36" rx="3" fill={WHITE} />
      <Blocks
        x={6.9}
        y={6.9}
        size={11.4}
        rows={[
          [ORANGE, PINK, VIOLET],
          [YELLOW, ORANGE, PINK],
          [SKY, YELLOW, ORANGE],
        ]}
      />
      <Line d="M9 6h30a3 3 0 0 1 3 3v30a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3ZM18 6v36M30 6v36M6 18h36M6 30h36" />
    </>,
  ],
  profile_picture: [
    LIME,
    <>
      <circle cx="24" cy="24" r="18" fill={VIOLET} />
      <path
        fill={ORANGE}
        d="M11 36.500C12 30 16.500 27.500 24 27.500S36 30 37 36.500a18 18 0 0 1-26 0Z"
      />
      <circle cx="24" cy="19.500" r="7" fill="#ffd9b0" />
      <path
        fill={INK}
        d="M17 19.500a7 7 0 0 1 14 0c-4.500 0-7.500-1-9.500-3.500-.7 2.300-2.200 3.500-4.500 3.500Z"
      />
    </>,
  ],
  favicon_generator: [
    LIME,
    <>
      <path
        fill={WHITE}
        d="M5 17h4v-5a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v5h7a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z"
      />
      <Line d="M9 17h24M25 13h4" />
      <rect x="13" y="10" width="7" height="7" rx="2" fill={RED} />
      <Spark x={24} y={28.5} r={8} fill={YELLOW} />
    </>,
  ],

  /* Inspect and protect */
  image_inspector: [
    SKY,
    <>
      <Photo x={5} y={7} w={32} h={26} kind="webp" />
      <circle cx="30" cy="27" r="9" fill={WHITE} />
      <path d="m37 34 6 7" strokeWidth="4.5" />
      <Line d="M30 26v5M30 22.300v.1" />
    </>,
  ],
  image_remove_metadata: [
    SKY,
    <>
      <Photo x={5} y={14} w={31} h={27} />
      <path
        fill={RED}
        d="M32 29c-6-6.500-9-10.500-9-15a9 9 0 0 1 18 0c0 4.500-3 8.500-9 15Z"
      />
      <Line d="m28.500 10.500 7 7M35.500 10.500l-7 7" c={WHITE} />
    </>,
  ],
  image_palette: [
    SKY,
    <>
      <path
        fill={WHITE}
        d="M24 7C13.500 7 5 14.500 5 24s8 17 17.500 17c3 0 4-1.800 3.500-4-.8-3.300 1-5 4-5h5.500c4.500 0 7.500-3 7.500-8 0-10-8.500-17-19-17Z"
      />
      <circle cx="14" cy="22" r="3.300" fill={RED} />
      <circle cx="21" cy="14.500" r="3.300" fill={YELLOW} />
      <circle cx="31" cy="15" r="3.300" fill={GREEN} />
      <circle cx="36" cy="23.500" r="3.300" fill={BLUE} />
      <circle cx="16" cy="31.500" r="3.300" fill={VIOLET} />
    </>,
  ],
  image_compare: [
    SKY,
    <>
      <Photo x={5} y={9} w={38} h={30} />
      <path
        fill={YELLOW}
        d="M24 9h16.500a2.500 2.500 0 0 1 2.500 2.500v25a2.500 2.500 0 0 1-2.500 2.500H24Z"
      />
      <circle cx="33.500" cy="17.500" r="3.800" fill={RED} />
      <path
        fill={VIOLET}
        d="M24 28.500 27 32l6-6 10 7.500v3a2.500 2.500 0 0 1-2.500 2.500H24Z"
      />
      <Line d="M24 5v38" />
      <Dot x={24} y={24} r={5.5} fill={WHITE}>
        <Line d="m23 22-2 2 2 2M25 22l2 2-2 2" />
      </Dot>
    </>,
  ],
};

/** Drawn icon for an image tool, in the same hand as the PDF set. */
export function ImageIcon({ id }: { id: string }) {
  return <DrawnIcon art={ART} id={id} />;
}
