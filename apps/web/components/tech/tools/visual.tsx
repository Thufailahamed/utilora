import type { Params } from "@utilora/tech-engine";
import { SizeOverlay, type Sized } from "../size-overlay";
import { PairForm } from "../pair-form";
import { productBySlug } from "@/lib/tech/data";

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
const r = (v: number, d = 1) => Number(v.toFixed(d));
export async function DeviceSize({ q }: { q: Params }) {
  const [a, b] = await Promise.all([
    productBySlug(one(q.a) || "apple-iphone-17e"),
    productBySlug(one(q.b) || "google-pixel-10-pro-xl"),
  ]);
  const both = [a, b].filter((p) => p !== null);
  const size = (k: string, p: (typeof both)[number]) =>
    typeof p.specs[k]?.[0] === "number"
      ? (p.specs[k]![0] as number)
      : undefined;
  const items = both.flatMap((p): Sized[] =>
    size("width", p) && size("height", p)
      ? [
          {
            name: p.name,
            w: size("width", p)!,
            h: size("height", p)!,
            d: size("depth", p),
          },
        ]
      : [],
  );
  return (
    <>
      <PairForm
        path="/tech/tools/device-size-comparison"
        a={a && { slug: a.slug, name: a.name }}
        b={b && { slug: b.slug, name: b.name }}
        labels={["First device", "Second device"]}
      />
      {items.length > 0 && (
        <SizeOverlay items={items} label="Device sizes" round={0.12} />
      )}
      {items.length < both.length && (
        <p className="tc-note">
          We hold no width and height for{" "}
          {both
            .filter((p) => !items.some((i) => i.name === p.name))
            .map((p) => p.name)
            .join(" and ")}
          .
        </p>
      )}
    </>
  );
}
const RATIOS = ["16:9", "16:10", "21:9", "32:9", "3:2", "4:3", "19.5:9"];
export function ScreenSize({ q }: { q: Params }) {
  const screens = [
    ["d1", "r1", "27", "16:9"],
    ["d2", "r2", "34", "21:9"],
    ["d3", "r3", "", "16:9"],
  ].map(([d, k, size, ratio]) => {
    const raw =
      q[d!] === undefined ? (q.d1 === undefined ? size! : "") : one(q[d!]);
    return {
      d: d!,
      k: k!,
      size:
        raw === "" ? "" : String(Math.min(300, Math.max(1, Number(raw) || 1))),
      ratio: RATIOS.includes(one(q[k!])) ? one(q[k!]) : ratio!,
    };
  });
  const items = screens
    .filter((s) => s.size)
    .map((s) => {
      const [x, y] = s.ratio.split(":").map(Number) as [number, number];
      const k = Number(s.size) / Math.hypot(x, y);
      return {
        name: `${s.size}-inch ${s.ratio}`,
        w: r(k * x * 2.54),
        h: r(k * y * 2.54),
      };
    });
  const base = items[0] && items[0].w * items[0].h;
  return (
    <>
      <form className="tc-panel tc-form">
        <div className="tc-pair is-three">
          {screens.map((s, i) => (
            <div key={s.d} className="tc-form">
              <label>
                Screen {i + 1}, diagonal in inches
                <input
                  type="number"
                  name={s.d}
                  min={1}
                  max={300}
                  step="any"
                  defaultValue={s.size}
                />
              </label>
              <label>
                Shape
                <select name={s.k} defaultValue={s.ratio}>
                  {RATIOS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
          ))}
        </div>
        <button className="grad-cta" style={{ justifySelf: "start" }}>
          Compare
        </button>
      </form>
      <SizeOverlay items={items} label="Screen sizes" round={0.02} unit="cm" />
      <ul className="tc-differences">
        {items.map((x) => (
          <li key={x.name} className="is-plain">
            <strong>{x.name}</strong>
            <p>
              {x.w} × {x.h} cm, {Math.round(x.w * x.h).toLocaleString("en")} cm²
              {base && x !== items[0]
                ? `, ${Math.round((x.w * x.h * 100) / base)}% of the first`
                : ""}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
const MODES: [string, number, number][] = [
  ["HD", 1280, 720],
  ["Full HD", 1920, 1080],
  ["QHD", 2560, 1440],
  ["Ultrawide QHD", 3440, 1440],
  ["4K UHD", 3840, 2160],
  ["Super ultrawide", 5120, 1440],
  ["5K", 5120, 2880],
  ["8K UHD", 7680, 4320],
];
const SENSORS: [string, number, number][] = [
  ["1/2.55 type, small phone", 5.6, 4.2],
  ["1/1.3 type, large phone", 9.8, 7.3],
  ["1-inch type", 13.2, 8.8],
  ["Four Thirds", 17.3, 13],
  ["APS-C, Canon", 22.3, 14.9],
  ["APS-C", 23.5, 15.6],
  ["Full frame", 36, 24],
  ["Medium format 44 × 33", 43.8, 32.9],
];
function Choice({
  all,
  q,
  start,
  label,
  max = 4,
}: {
  all: [string, number, number][];
  q: Params;
  start: number[];
  label: string;
  max?: number;
}) {
  const given =
    q.show === undefined
      ? start
      : ([q.show]
          .flat()
          .map(Number)
          .filter((n) => all[n!]) as number[]);
  const on = [...new Set(given)].sort((a, b) => a - b).slice(0, max);
  return {
    on: on.map((i) => all[i]!),
    form: (
      <form className="tc-panel tc-form">
        <fieldset className="tc-tick">
          <legend>
            {label}, up to {max}
          </legend>
          {all.map(([name], i) => (
            <label key={name}>
              <input
                type="checkbox"
                name="show"
                value={i}
                defaultChecked={on.includes(i)}
              />{" "}
              {name}
            </label>
          ))}
        </fieldset>
        <button className="grad-cta" style={{ justifySelf: "start" }}>
          Compare
        </button>
      </form>
    ),
  };
}
export function Resolution({ q }: { q: Params }) {
  const { on, form } = Choice({
    all: MODES,
    q,
    start: [1, 2, 4],
    label: "Resolutions",
  });
  return (
    <>
      {form}
      <SizeOverlay
        items={on.map(([name, w, h]) => ({ name, w, h }))}
        label="Resolutions"
        round={0.02}
        unit="px"
      />
      <ul className="tc-differences">
        {on.map(([name, w, h]) => (
          <li key={name} className="is-plain">
            <strong>{name}</strong>
            <p>
              {((w * h) / 1e6).toFixed(1)} million pixels,{" "}
              {((w * h) / (1920 * 1080)).toFixed(2)} times Full HD
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
export function SensorSize({ q }: { q: Params }) {
  const { on, form } = Choice({
    all: SENSORS,
    q,
    start: [1, 5, 6],
    label: "Sensors",
  });
  return (
    <>
      {form}
      <SizeOverlay
        items={on.map(([name, w, h]) => ({ name, w, h }))}
        label="Sensor sizes"
        round={0.02}
      />
      <ul className="tc-differences">
        {on.map(([name, w, h]) => (
          <li key={name} className="is-plain">
            <strong>{name}</strong>
            <p>
              {r(w * h, 0)} mm², crop factor{" "}
              {(Math.hypot(36, 24) / Math.hypot(w, h)).toFixed(2)}. It has{" "}
              {Math.round((w * h * 100) / 864)}% of the area of full frame.
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
