// Drawings made from a product's own numbers. Lengths keep their real
// proportions, so two drawings of one kind can be compared by eye. A part whose
// size is not known is drawn in a neutral way and never labelled.
import type { CSSProperties, ReactNode } from "react";
import type { SpecValue } from "@utilora/tech-engine";

type V = Record<string, SpecValue | undefined>;
const num = (v: SpecValue | undefined) =>
  typeof v === "number" ? v : undefined;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const W = 320;
const H = 220;
const pixels = (v: SpecValue | undefined) => {
  const m = /(\d+) × (\d+)/.exec(String(v ?? ""));
  return m ? ([Number(m[1]), Number(m[2])] as const) : undefined;
};
const Box = (p: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  c?: string;
}) => (
  <rect
    x={p.x}
    y={p.y}
    width={p.w}
    height={p.h}
    rx={p.r ?? 6}
    className={p.c ?? "a-body"}
  />
);
/** A lit screen with a quiet wallpaper, so it does not read as a flat block. */
const Screen = ({
  x,
  y,
  w,
  h,
  r,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}) => {
  const base = (from: number, mid: number, to: number) =>
    `M${x} ${y + h * from}C${x + w * 0.3} ${y + h * (from - mid)} ${x + w * 0.6} ${y + h * (to + mid)} ${x + w} ${y + h * to}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}Z`;
  return (
    <>
      <Box x={x} y={y} w={w} h={h} r={r} c="a-screen" />
      <path d={base(0.62, 0.22, 0.34)} className="a-wave" />
      <path d={base(0.86, 0.16, 0.6)} className="a-wave" />
    </>
  );
};
const Fan = ({
  x,
  y,
  r,
  blades = 7,
}: {
  x: number;
  y: number;
  r: number;
  blades?: number;
}) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} className="a-dark" />
    <g className="a-spin">
      {Array.from({ length: blades }, (_, i) => (
        <path
          key={i}
          d={`M0 0C${r * 0.35} ${-r * 0.25} ${r * 0.8} ${-r * 0.42} ${r * 0.84} ${r * 0.1}C${r * 0.55} ${r * 0.02} ${r * 0.3} ${r * 0.1} 0 0`}
          transform={`rotate(${((i * 360) / blades).toFixed(1)})`}
          className="a-tone"
        />
      ))}
    </g>
    <circle r={r * 0.22} className="a-body" />
  </g>
);

function phone(v: V, tablet: boolean) {
  const px = pixels(v.resolution);
  const [h, w] = [num(v.height), num(v.width)];
  const ratio =
    h && w
      ? Math.max(h, w) / Math.min(h, w)
      : px
        ? (Math.max(...px) / Math.min(...px)) * 0.97
        : tablet
          ? 1.4
          : 2;
  const tall = tablet ? 164 : 186 * (h ? clamp(h / 172, 0.62, 1) : 0.92);
  const wide = tall / ratio;
  const thin = num(v.depth);
  const x = 160 - wide / 2 - (thin ? 14 : 0);
  const y = (H - tall) / 2;
  const scale = h ? tall / Math.max(h, w ?? 0) : 1;
  return (
    <>
      <Box x={x} y={y} w={wide} h={tall} r={tablet ? 11 : 15} c="a-dark" />
      <Screen
        x={x + 4}
        y={y + 4}
        w={wide - 8}
        h={tall - 8}
        r={tablet ? 7 : 11}
      />
      <circle cx={x + wide / 2} cy={y + 11} r={2.4} className="a-dark" />
      {thin && (
        <Box
          x={x + wide + 18}
          y={y}
          w={Math.max(4, thin * scale)}
          h={tall}
          r={3}
          c="a-metal"
        />
      )}
    </>
  );
}
function screen(v: V, tv: boolean) {
  const px = pixels(v.resolution);
  const ratio = px ? px[0] / px[1] : 16 / 9;
  const size = num(v.screen);
  const wide =
    Math.min(252, 158 * ratio) *
    (size
      ? clamp(0.7 + (size - (tv ? 24 : 18)) / (tv ? 200 : 80), 0.7, 1)
      : 0.9);
  const tall = wide / ratio;
  const y = 96 - tall / 2;
  return (
    <>
      <Box x={160 - wide / 2} y={y} w={wide} h={tall} r={5} c="a-dark" />
      <Screen
        x={160 - wide / 2 + 3}
        y={y + 3}
        w={wide - 6}
        h={tall - 6}
        r={3}
      />
      {tv ? (
        <path
          d={`M${160 - wide * 0.34} ${y + tall}l-9 14M${160 + wide * 0.34} ${y + tall}l9 14`}
          className="a-line"
        />
      ) : (
        <>
          <Box x={154} y={y + tall} w={12} h={26} r={0} c="a-metal" />
          <Box x={122} y={y + tall + 25} w={76} h={6} r={3} c="a-metal" />
        </>
      )}
    </>
  );
}
function processor(v: V) {
  const cores = num(v.cores) ?? 4;
  const p = num(v.pCores) ?? cores;
  const shown = Math.min(cores, 64);
  const cols = Math.ceil(Math.sqrt(shown));
  const rows = Math.ceil(shown / cols);
  const cell = 84 / cols;
  return (
    <>
      <Box x={82} y={32} w={156} h={156} r={10} c="a-board" />
      <Box x={98} y={48} w={124} h={124} r={9} c="a-metal" />
      <g transform={`translate(118 ${68 + (84 - rows * cell) / 2})`}>
        {Array.from({ length: shown }, (_, i) => (
          <rect
            key={i}
            x={(i % cols) * cell + 1}
            y={Math.floor(i / cols) * cell + 1}
            width={cell - 2}
            height={cell - 2}
            rx={Math.min(4, cell / 6)}
            className={i < (p / cores) * shown ? "a-tone" : "a-tone is-soft"}
          />
        ))}
      </g>
    </>
  );
}
function graphics(v: V, chip: boolean) {
  if (chip) {
    const chips = clamp(Math.round((num(v.bus) ?? 256) / 32), 2, 12);
    const side = Math.ceil(chips / 4);
    return (
      <>
        <Box x={76} y={26} w={168} h={168} r={10} c="a-board" />
        {Array.from({ length: chips }, (_, i) => {
          const s = i % 4;
          const at = Math.floor(i / 4);
          const o = 110 - (Math.ceil((chips - s) / 4) * 34) / 2 + at * 34;
          return s % 2 ? (
            <Box
              key={i}
              x={s === 1 ? 84 : 212}
              y={o + 4}
              w={24}
              h={26}
              r={3}
              c="a-dark"
            />
          ) : (
            <Box
              key={i}
              x={o + 54}
              y={s === 0 ? 33 : 163}
              w={26}
              h={24}
              r={3}
              c="a-dark"
            />
          );
        })}
        <Box
          x={122 - side}
          y={72 - side}
          w={76 + side * 2}
          h={76 + side * 2}
          r={7}
          c="a-metal"
        />
        <Box x={134} y={84} w={52} h={52} r={5} c="a-tone" />
      </>
    );
  }
  const long = num(v.length);
  const slots = num(v.slots) ?? 2;
  const wide = long ? clamp((long / 360) * 272, 110, 276) : 220;
  const tall = 92;
  const fans = !long ? 2 : long < 190 ? 1 : long < 285 ? 2 : 3;
  const x = 24;
  const r = Math.min(38, wide / fans / 2 - 6);
  return (
    <>
      <Box x={x - 8} y={36} w={6} h={tall + 24} r={2} c="a-metal" />
      <Box x={x} y={40} w={wide} h={tall} r={10} c="a-dark" />
      {/passive|fanless/i.test(String(v.cooling ?? ""))
        ? Array.from({ length: 12 }, (_, i) => (
            <Box
              key={i}
              x={x + 12 + (i * (wide - 24)) / 12}
              y={52}
              w={5}
              h={tall - 24}
              r={2}
              c="a-tone"
            />
          ))
        : Array.from({ length: fans }, (_, i) => (
            <Fan
              key={i}
              x={x + ((i + 0.5) * wide) / fans}
              y={40 + tall / 2}
              r={r}
            />
          ))}
      <Box x={x + 34} y={40 + tall} w={74} h={9} r={1} c="a-gold" />
      <Box x={x} y={162} w={wide} h={slots * 14} r={4} c="a-metal" />
      {Array.from({ length: Math.ceil(slots) }, (_, i) => (
        <path
          key={i}
          d={`M${x + 6} ${169 + i * 14}h${wide - 12}`}
          className="a-line is-thin"
        />
      ))}
    </>
  );
}
const BOARDS: Record<string, [number, number]> = {
  ATX: [244, 305],
  "Micro ATX": [244, 244],
  "Mini-ITX": [170, 170],
  "E-ATX": [277, 305],
  "Mini-DTX": [170, 203],
};
function board(v: V) {
  const [bw, bh] = BOARDS[String(v.formFactor)] ?? [244, 244];
  const k = 192 / 305;
  const [w, h] = [bw * k, bh * k];
  const [x, y] = [160 - w / 2, 110 - h / 2];
  const ram = clamp(num(v.ramSlots) ?? 2, 1, 8);
  const cards = h > 130 ? (h > 170 ? 4 : 3) : 1;
  return (
    <>
      <Box x={x} y={y} w={w} h={h} r={6} c="a-board" />
      <Box x={x} y={y + 8} w={15} h={62} r={2} c="a-metal" />
      <Box x={x + w * 0.3} y={y + 20} w={40} h={40} r={4} c="a-metal" />
      <Box x={x + w * 0.3 + 8} y={y + 28} w={24} h={24} r={2} c="a-tone" />
      {Array.from({ length: ram }, (_, i) => (
        <Box
          key={i}
          x={x + w - 10 - (ram - i) * 6.5}
          y={y + 10}
          w={4}
          h={66}
          r={1}
          c={i % 2 ? "a-tone" : "a-dark"}
        />
      ))}
      {Array.from({ length: cards }, (_, i) => (
        <Box
          key={i}
          x={x + 20}
          y={y + h - 12 - i * 17}
          w={i === cards - 1 ? w * 0.6 : w * 0.42}
          h={6}
          r={1.5}
          c={i === cards - 1 ? "a-tone" : "a-dark"}
        />
      ))}
      <Box x={x + w * 0.76} y={y + h - 34} w={22} h={22} r={3} c="a-metal" />
    </>
  );
}
function memory(v: V) {
  const sticks = clamp(num(v.modules) ?? 1, 1, 8);
  const small = /SO-?DIMM/i.test(String(v.formFactor));
  const w = small ? 132 : 220;
  const gap = Math.min(30, 110 / sticks);
  const y0 = 110 - ((sticks - 1) * gap + 50) / 2;
  return Array.from({ length: sticks }, (_, i) => (
    <g
      key={i}
      transform={`translate(${160 - w / 2 + (i - (sticks - 1) / 2) * 7} ${y0 + i * gap})`}
    >
      <Box
        x={0}
        y={0}
        w={w}
        h={v.heatspreader === true ? 50 : 42}
        r={4}
        c={v.heatspreader === true ? "a-dark" : "a-board"}
      />
      {v.heatspreader === true ? (
        <path
          d={`M10 12h${w * 0.5}l14 14h${w * 0.3}`}
          className="a-line is-tone"
        />
      ) : (
        Array.from({ length: small ? 4 : 8 }, (_, j) => (
          <Box
            key={j}
            x={8 + j * (w / (small ? 4 : 8))}
            y={9}
            w={small ? 22 : 18}
            h={20}
            r={2}
            c="a-dark"
          />
        ))
      )}
      {v.rgb === true && <Box x={0} y={0} w={w} h={6} r={3} c="a-tone" />}
      <path
        d={`M8 ${v.heatspreader === true ? 47 : 39}h${w * 0.5 - 14}m10 0h${w * 0.5 - 14}`}
        className="a-line is-gold"
      />
    </g>
  ));
}
function drive(v: V) {
  const m2 = /M\.2[- ]?(\d{2})(\d{2,3})/.exec(String(v.formFactor ?? ""));
  if (m2 || /M\.2/.test(String(v.formFactor))) {
    const long = Number(m2?.[2] ?? 80) * 2.3;
    return (
      <>
        <Box x={160 - long / 2} y={84} w={long} h={51} r={4} c="a-board" />
        <Box
          x={160 - long / 2 + 16}
          y={92}
          w={long * 0.3}
          h={35}
          r={3}
          c="a-dark"
        />
        {long > 100 && (
          <Box
            x={160 - long / 2 + 26 + long * 0.3}
            y={92}
            w={long * 0.36}
            h={35}
            r={3}
            c="a-tone"
          />
        )}
        <path d={`M${160 - long / 2 + 3} 88v43`} className="a-line is-gold" />
      </>
    );
  }
  const big = /3\.5/.test(String(v.formFactor)) || v.type === "HDD";
  const [w, h] = big ? [118, 170] : [82, 118];
  return (
    <>
      <Box x={160 - w / 2} y={110 - h / 2} w={w} h={h} r={7} c="a-metal" />
      {v.type === "SSD" ? (
        <Box
          x={160 - w / 2 + 10}
          y={110 - 24}
          w={w - 20}
          h={48}
          r={5}
          c="a-tone"
        />
      ) : (
        <>
          <circle cx={160} cy={110 - h * 0.14} r={w * 0.4} className="a-dark" />
          <circle
            cx={160}
            cy={110 - h * 0.14}
            r={w * 0.12}
            className="a-tone"
          />
          <path
            d={`M${160 + w * 0.3} ${110 + h * 0.34}L${160 + 4} ${110 - h * 0.02}`}
            className="a-line"
          />
        </>
      )}
    </>
  );
}
function tower(v: V) {
  const [h, w, d] = [num(v.height), num(v.width), num(v.depth)];
  const known = h && w && d;
  const k = known
    ? Math.min(150 / Math.max(h, 420), 170 / (Math.max(d, 420) + w * 0.5))
    : 0.33;
  const [hh, ww, dd] = known
    ? [h * k, w * k * 0.55, d * k * 0.95]
    : [150, 40, 140];
  const lift = ww * 0.42;
  const x = 160 - (ww + dd) / 2;
  const y = 110 - (hh - lift) / 2;
  const glass = /glass|acrylic|window/i.test(String(v.side ?? ""));
  return (
    <>
      <path
        d={`M${x} ${y - lift}l${ww} ${lift}v${hh}l${-ww} ${-lift}z`}
        className="a-dark"
      />
      <path
        d={`M${x} ${y - lift}h${dd}l${ww} ${lift}h${-dd}z`}
        className="a-metal"
      />
      <path d={`M${x + ww} ${y}h${dd}v${hh}h${-dd}z`} className="a-body" />
      {glass && (
        <Screen x={x + ww + 8} y={y + 8} w={dd - 16} h={hh * 0.72} r={3} />
      )}
      {glass && (
        <Fan
          x={x + ww + dd * 0.8}
          y={y + hh * 0.3}
          r={Math.min(16, hh * 0.13)}
        />
      )}
      <path
        d={`M${x + ww + 10} ${y + hh - 10}h${dd - 20}`}
        className="a-line is-thin"
      />
    </>
  );
}
function cooler(v: V) {
  if (v.type === "Liquid") {
    const rad = num(v.radiator) ?? 240;
    const size = rad % 140 === 0 ? 140 : 120;
    const fans = clamp(Math.round(rad / size), 1, 4);
    const r = (size / 480) * 125;
    const w = fans * (r * 2 + 4) + 12;
    return (
      <>
        <Box x={160 - w / 2} y={28} w={w} h={r * 2 + 12} r={5} c="a-metal" />
        {Array.from({ length: fans }, (_, i) => (
          <Fan
            key={i}
            x={160 - w / 2 + 6 + (i + 0.5) * (r * 2 + 4)}
            y={34 + r}
            r={r}
          />
        ))}
        <path
          d={`M${160 - w / 2 + 12} ${40 + r * 2}C${160 - w / 2} 160 110 150 140 172M${160 - w / 2 + 26} ${40 + r * 2}C${160 - w / 2 + 20} 146 120 140 146 160`}
          className="a-line is-hose"
        />
        <circle cx={164} cy={176} r={24} className="a-dark" />
        <circle cx={164} cy={176} r={12} className="a-tone" />
      </>
    );
  }
  const h = clamp(((num(v.height) ?? 120) / 170) * 170, 26, 176);
  return (
    <>
      <Box x={112} y={196 - h} w={96} h={h - 16} r={3} c="a-metal" />
      {Array.from({ length: Math.max(2, Math.floor((h - 22) / 7)) }, (_, i) => (
        <path
          key={i}
          d={`M116 ${201 - h + i * 7}h88`}
          className="a-line is-thin"
        />
      ))}
      {h > 90 && <Fan x={160} y={188 - h / 2} r={Math.min(40, h / 2 - 14)} />}
      <Box x={138} y={180} w={44} h={14} r={2} c="a-gold" />
    </>
  );
}
function fans(v: V) {
  const q = clamp(num(v.quantity) ?? 1, 1, 6);
  const r = ((num(v.fanSize) ?? 120) / 200) * (q === 1 ? 104 : q < 4 ? 72 : 52);
  const cols = q < 4 ? q : 3;
  return Array.from({ length: q }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, q - row * cols);
    const s = Math.min(r, 138 / cols);
    const x = 160 + ((i % cols) - (inRow - 1) / 2) * (s * 2 + 8);
    const y = 110 + (row - (Math.ceil(q / cols) - 1) / 2) * (s * 2 + 8);
    return (
      <g key={i}>
        <Box x={x - s} y={y - s} w={s * 2} h={s * 2} r={8} c="a-metal" />
        <Fan x={x} y={y} r={s * 0.92} blades={9} />
      </g>
    );
  });
}
/** The sensor inside a full frame outline, in true proportion. */
function camera(v: V) {
  const crop = num(v.crop);
  const [w, h] = [186, 124];
  const s = crop ? clamp(1 / crop, 0.12, 1.35) : 0.5;
  return (
    <>
      <Box x={160 - w / 2} y={110 - h / 2} w={w} h={h} r={3} c="a-ghost" />
      <Box
        x={160 - (w * s) / 2}
        y={110 - (h * s) / 2}
        w={w * s}
        h={h * s}
        r={3}
        c="a-dark"
      />
      <Screen
        x={160 - (w * s) / 2 + 3}
        y={110 - (h * s) / 2 + 3}
        w={w * s - 6}
        h={h * s - 6}
        r={2}
      />
    </>
  );
}
/** Barrel length follows the focal length, and the cone shows the angle of view. */
function lens(v: V) {
  const f = num(v.focalMin) ?? 50;
  const long = num(v.focalMax) ?? f;
  const crop = num(v.crop) ?? 1;
  const half = (mm: number) => Math.atan(36 / crop / (2 * mm));
  const barrel = clamp(44 + Math.log2(Math.max(long, 8) / 8) * 18, 46, 160);
  const x = 40 + barrel;
  const cone = (mm: number) => {
    const reach = 290 - x;
    const y = Math.min(98, Math.tan(half(mm)) * reach);
    return `M${x} 110L${x + reach} ${110 - y}V${110 + y}z`;
  };
  return (
    <>
      <path d={cone(f)} className="a-cone" />
      {long > f && <path d={cone(long)} className="a-cone is-deep" />}
      <Box x={32} y={76} w={12} h={68} r={2} c="a-metal" />
      <Box x={42} y={66} w={barrel} h={88} r={8} c="a-dark" />
      <Box
        x={42 + barrel * 0.35}
        y={64}
        w={barrel * 0.22}
        h={92}
        r={3}
        c="a-metal"
      />
      <ellipse cx={x} cy={110} rx={8} ry={38} className="a-tone" />
    </>
  );
}
function headphones(v: V) {
  if (v.style === "In-ear")
    return [-1, 1].map((s) => (
      <g key={s} transform={`translate(${160 + s * 46} 100) scale(${s} 1)`}>
        <circle r={27} className="a-dark" />
        <circle r={12} className="a-tone" />
        <Box x={-34} y={-10} w={18} h={20} r={7} c="a-metal" />
        <Box x={2} y={14} w={13} h={60} r={6} c="a-metal" />
      </g>
    ));
  const on = v.style === "On-ear" ? 0.78 : 1;
  return (
    <>
      <path d="M92 128C92 12 228 12 228 128" className="a-line is-band" />
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${160 + s * 66} 138)`}>
          <ellipse rx={24 * on} ry={42 * on} className="a-dark" />
          <ellipse cx={-s * 13} rx={13} ry={36 * on} className="a-metal" />
          <ellipse
            cx={s * 6}
            rx={9}
            ry={20 * on}
            className={v.back === "Open" ? "a-cone is-deep" : "a-tone"}
          />
        </g>
      ))}
    </>
  );
}
function keyboard(v: V) {
  const size = String(v.size ?? "");
  const cols = /60|65|mini/i.test(size)
    ? 14
    : /75|tenkey|80|TKL/i.test(size)
      ? 17
      : /number pad/i.test(size)
        ? 4
        : 21;
  const rows = /60|65|mini/i.test(size) ? 5 : 6;
  const k = Math.min(13, 270 / cols);
  const [w, h] = [cols * k + 12, rows * k + 12];
  return (
    <g transform={`translate(${160 - w / 2} ${110 - h / 2})`}>
      <Box x={0} y={0} w={w} h={h} r={7} c="a-dark" />
      {Array.from({ length: rows * cols }, (_, i) => {
        const [c, y] = [i % cols, Math.floor(i / cols)];
        if (y === rows - 1 && c > 4 && c < 10 && cols > 4)
          return c === 5 ? (
            <Box
              key={i}
              x={6 + c * k + 1}
              y={6 + y * k + 1}
              w={k * 5 - 2}
              h={k - 2}
              r={2}
              c="a-tone"
            />
          ) : null;
        return (
          <Box
            key={i}
            x={6 + c * k + 1}
            y={6 + y * k + 1}
            w={k - 2}
            h={k - 2}
            r={2}
            c={c === 0 && y === 0 ? "a-tone" : "a-metal"}
          />
        );
      })}
    </g>
  );
}
const SHAPES: Record<string, (v: V, kind?: string) => ReactNode> = {
  smartphones: (v) => phone(v, false),
  tablets: (v) => phone(v, true),
  smartwatches: () => (
    <>
      <path d="M134 74l8-52h36l8 52M134 146l8 52h36l8-52" className="a-metal" />
      <Box x={120} y={66} w={80} h={88} r={24} c="a-dark" />
      <Screen x={126} y={72} w={68} h={76} r={19} />
      <path d="M160 92v20l13 9" className="a-line" />
    </>
  ),
  laptops: (v) => {
    const s = clamp((num(v.screen) ?? 14) / 17.5, 0.62, 1);
    const [w, h] = [226 * s, 142 * s];
    return (
      <>
        <Box x={160 - w / 2} y={164 - h} w={w} h={h} r={8} c="a-dark" />
        <Screen x={160 - w / 2 + 5} y={169 - h} w={w - 10} h={h - 12} r={4} />
        <path
          d={`M${160 - w / 2 - 20} 164h${w + 40}l-8 11h${-(w + 24)}z`}
          className="a-metal"
        />
      </>
    );
  },
  desktops: (v) => (num(v.screen) ? screen(v, false) : tower({ side: "none" })),
  servers: (v) => {
    const u = clamp(Number(/(\d+) ?U/i.exec(String(v.type))?.[1] ?? 2), 1, 5);
    const h = u * 26;
    return (
      <>
        <Box x={30} y={110 - h / 2} w={260} h={h} r={4} c="a-dark" />
        {Array.from({ length: u * 12 }, (_, i) => (
          <Box
            key={i}
            x={42 + (i % 12) * 17}
            y={110 - h / 2 + 5 + Math.floor(i / 12) * 25}
            w={14}
            h={17}
            r={2}
            c="a-metal"
          />
        ))}
        <circle cx={270} cy={110} r={5} className="a-tone" />
      </>
    );
  },
  cpus: processor,
  gpus: (v, kind) => graphics(v, kind === "chip"),
  motherboards: board,
  ram: memory,
  storage: drive,
  "power-supplies": (v) => {
    const w = ((num(v.length) ?? 150) / 200) * 190;
    return (
      <>
        <Box x={150 - w / 2} y={52} w={w} h={116} r={6} c="a-dark" />
        <Fan x={150} y={110} r={48} blades={9} />
        {Array.from({ length: 4 }, (_, i) => (
          <path
            key={i}
            d={`M${150 + w / 2} ${76 + i * 9}c30 0 20 ${50 - i * 10} 50 ${50 - i * 8}`}
            className="a-line is-hose"
          />
        ))}
      </>
    );
  },
  cases: tower,
  "cpu-coolers": cooler,
  "case-fans": fans,
  monitors: (v) => screen(v, false),
  "commercial-displays": (v) => screen(v, true),
  televisions: (v) => screen(v, true),
  cameras: camera,
  lenses: lens,
  headphones,
  keyboards: keyboard,
  mice: (v) => (
    <>
      <path
        d="M160 24c40 0 50 34 50 86s-14 86-50 86-50-34-50-86 10-86 50-86z"
        className="a-dark"
      />
      <path d="M160 24v66M110 92c30 8 70 8 100 0" className="a-line is-thin" />
      {v.sensor === "Trackball" ? (
        <circle cx={128} cy={112} r={20} className="a-tone" />
      ) : (
        <Box x={155} y={46} w={10} h={28} r={5} c="a-tone" />
      )}
      {v.connection === "Wired" && (
        <path d="M160 24C160 8 172 10 176 0" className="a-line" />
      )}
    </>
  ),
  printers: (v) => (
    <>
      <Box x={112} y={26} w={96} h={60} r={3} c="a-body" />
      <Box x={82} y={74} w={156} h={78} r={10} c="a-dark" />
      <Box x={112} y={126} w={96} h={62} r={3} c="a-body" />
      {v.colour === "Colour" ? (
        [0, 1, 2].map((i) => (
          <Box
            key={i}
            x={122 + i * 26}
            y={142}
            w={22}
            h={30}
            r={3}
            c={i ? "a-tone is-soft" : "a-tone"}
          />
        ))
      ) : (
        <path d="M124 146h72M124 158h72M124 170h48" className="a-line" />
      )}
      <circle cx={222} cy={90} r={4} className="a-tone" />
    </>
  ),
  scanners: () => (
    <>
      <path d="M70 118l26-66h128l26 66z" className="a-metal" />
      <Box x={62} y={118} w={196} h={44} r={8} c="a-dark" />
      <path d="M78 130h164" className="a-line is-tone" />
    </>
  ),
  "ups-systems": (v) => (
    <>
      {v.rack === true ? (
        <Box x={34} y={78} w={252} h={64} r={5} c="a-dark" />
      ) : (
        <Box x={112} y={26} w={96} h={168} r={8} c="a-dark" />
      )}
      <path
        d={
          v.rack === true
            ? "M164 88l-14 24h16l-6 20 18-26h-16z"
            : "M166 66l-24 42h26l-10 36 30-46h-26z"
        }
        className="a-tone"
      />
    </>
  ),
  "ev-chargers": (v) => (
    <>
      <Box
        x={v.type === "DC fast charger" ? 104 : 112}
        y={v.type === "DC fast charger" ? 18 : 40}
        w={84}
        h={v.type === "DC fast charger" ? 184 : 110}
        r={14}
        c="a-dark"
      />
      <path d="M156 62l-18 32h20l-8 28 24-36h-20z" className="a-tone" />
      <path
        d="M192 96c44 0 34 88-6 84s-26-30-26-30"
        className="a-line is-hose"
      />
    </>
  ),
};

export function ProductArt({
  category,
  v,
  kind,
  tone,
  className = "",
  style,
}: {
  category: string;
  v: V;
  kind?: string;
  tone?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={`tc-art ${className}`}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      focusable="false"
      style={{ ...(tone && { "--tone": tone }), ...style } as CSSProperties}
    >
      {SHAPES[category]?.(v, kind)}
    </svg>
  );
}
