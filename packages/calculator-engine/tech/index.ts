import {
  assertCalculatorSpecs,
  defineCalculator,
  type CalculatorField,
  type CalculatorInput,
  type CalculatorOutputSpec,
  type CalculatorSpec,
} from "../core/spec.ts";

/*
 * Electronics calculators for Utilora Tech. Prices and tariffs are typed by the
 * user; the engine holds none. Link and memory rates come from the published
 * interface standards named in each formula's source.
 */
type More = { min?: number; max?: number; step?: number; hint?: string };
const num = (
  key: string,
  label: string,
  value: number,
  more: More = {},
): CalculatorField => ({
  key,
  label,
  kind: "number",
  default: value,
  min: 0,
  max: 1e9,
  ...more,
});
const pick = (
  key: string,
  label: string,
  options: string[],
  value = options[0]!,
  hint?: string,
): CalculatorField => ({
  key,
  label,
  kind: "select",
  default: value,
  options,
  ...(hint && { hint }),
});
const out = (
  key: string,
  label: string,
  unit?: string,
): CalculatorOutputSpec => ({
  key,
  label,
  kind: "number",
  ...(unit && { unit }),
});
const cash = (key: string, label: string): CalculatorOutputSpec => ({
  key,
  label,
  kind: "number",
  format: "currency",
});
const words = (key: string, label: string): CalculatorOutputSpec => ({
  key,
  label,
  kind: "text",
});
const n = (i: CalculatorInput, k: string) => {
  const v = i[k];
  if (typeof v !== "number" || !Number.isFinite(v))
    throw new Error("Enter a number in every field.");
  return v;
};
const above = (i: CalculatorInput, k: string, label: string) => {
  const v = n(i, k);
  if (!(v > 0)) throw new Error(`${label} must be greater than 0.`);
  return v;
};
const percent = (i: CalculatorInput, k: string, label: string) => {
  const v = above(i, k, label);
  if (v > 100) throw new Error(`${label} cannot be more than 100%.`);
  return v / 100;
};
const r = (v: number, d = 2) => {
  if (!Number.isFinite(v))
    throw new Error("These values give a result that is too large.");
  return Number(v.toFixed(d));
};
const duration = (s: number) => {
  if (s < 60) return `${r(s, 1)} seconds`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"}`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ${m % 60} min`;
  return `${r(s / 86400, 1)} days`;
};

export type TechToolGroup =
  | "Displays"
  | "PC building"
  | "Storage and network"
  | "Power and batteries"
  | "Cameras"
  | "Audio and input"
  | "Buying";
export type TechTool = CalculatorSpec & {
  group: TechToolGroup;
  category?: string;
  term?: string;
};
const tool = (
  group: TechToolGroup,
  link: { category?: string; term?: string },
  spec: Omit<CalculatorSpec, "topic" | "example"> & {
    topic?: string;
    example?: CalculatorInput;
  },
): TechTool => ({
  ...defineCalculator({ topic: "engineering", example: {}, ...spec }),
  group,
  ...link,
});

const W = num("width", "Width in pixels", 2560, {
  min: 1,
  max: 32768,
  step: 1,
});
const H = num("height", "Height in pixels", 1440, {
  min: 1,
  max: 32768,
  step: 1,
});
const DIAG = num("diagonal", "Diagonal in inches", 27, {
  min: 0.5,
  max: 500,
  step: 0.1,
});
const RATE = num("tariff", "Electricity price per kWh", 0.2, {
  max: 1000,
  step: 0.01,
  hint: "Use the price on your bill, in your own currency.",
});
const SENSORS: Record<string, [number, number]> = {
  "Full frame": [36, 24],
  "APS-C (1.5x)": [23.5, 15.6],
  "APS-C Canon (1.6x)": [22.3, 14.9],
  "Four Thirds": [17.3, 13],
  "1-inch type": [13.2, 8.8],
  "Medium format 44 x 33": [43.8, 32.9],
};
const SENSOR = pick("sensor", "Sensor", Object.keys(SENSORS));
const sensor = (i: CalculatorInput) => {
  const s = SENSORS[String(i.sensor)];
  if (!s) throw new Error("Choose a sensor size.");
  return s;
};
const crop = ([w, h]: [number, number]) =>
  Math.hypot(36, 24) / Math.hypot(w, h);

/** Usable data rate in Gbit/s after line coding. */
const LINKS: [string, number][] = [
  ["HDMI 2.0", 14.4],
  ["DisplayPort 1.4", 25.92],
  ["DisplayPort 2.1 (UHBR10)", 38.69],
  ["HDMI 2.1", 42.67],
  ["DisplayPort 2.1 (UHBR13.5)", 52.22],
  ["DisplayPort 2.1 (UHBR20)", 77.37],
];
/** GB/s for one lane in one direction, after line coding. */
const PCIE: Record<string, number> = {
  "3.0": 0.985,
  "4.0": 1.969,
  "5.0": 3.938,
  "6.0": 7.563,
};

export const TECH_TOOLS: TechTool[] = [
  tool(
    "Displays",
    { category: "monitors", term: "pixel-density" },
    {
      id: "tech_pixel_density",
      slug: "pixel-density",
      name: "Pixel density calculator",
      description:
        "Find the pixels per inch of any screen, and how far away single pixels stop being visible.",
      formula: {
        id: "tech-ppi",
        expression: "PPI = √(width² + height²) ÷ diagonal",
        assumptions: [
          "Pixels are square.",
          "Normal eyesight separates one arcminute.",
        ],
      },
      fields: [W, H, DIAG],
      outputs: [
        out("ppi", "Pixel density", "PPI"),
        out("pitch", "Pixel pitch", "mm"),
        out("distance", "Pixels blend beyond", "cm"),
      ],
      compute: (i) => {
        const ppi =
          Math.hypot(above(i, "width", "Width"), above(i, "height", "Height")) /
          above(i, "diagonal", "Diagonal");
        return {
          ppi: r(ppi, 1),
          pitch: r(25.4 / ppi, 4),
          distance: r(2.54 / ppi / Math.tan(Math.PI / 10800), 0),
        };
      },
    },
  ),
  tool(
    "Displays",
    { category: "televisions", term: "resolution" },
    {
      id: "tech_viewing_distance",
      slug: "viewing-distance",
      name: "TV viewing distance calculator",
      description:
        "Work out how far to sit from a 16:9 screen for a relaxed or a cinema-like view.",
      formula: {
        id: "tech-viewing-distance",
        expression: "distance = (screen width ÷ 2) ÷ tan(viewing angle ÷ 2)",
        assumptions: [
          "The screen is 16:9.",
          "30° suits mixed viewing and 40° suits films.",
        ],
        source: "Viewing angles commonly cited from SMPTE and THX guidance.",
      },
      fields: [
        num("diagonal", "Diagonal in inches", 65, { min: 5, max: 500 }),
        pick("lines", "Resolution", [
          "3840 x 2160",
          "1920 x 1080",
          "7680 x 4320",
        ]),
      ],
      outputs: [
        out("relaxed", "Mixed viewing, 30°", "m"),
        out("cinema", "Film viewing, 40°", "m"),
        out("detail", "Full detail visible within", "m"),
      ],
      compute: (i) => {
        const w =
          (above(i, "diagonal", "Diagonal") * 0.0254 * 16) / Math.hypot(16, 9);
        const at = (deg: number) => w / 2 / Math.tan((deg * Math.PI) / 360);
        return {
          relaxed: r(at(30)),
          cinema: r(at(40)),
          detail: r(w / parseInt(String(i.lines)) / Math.tan(Math.PI / 10800)),
        };
      },
    },
  ),
  tool(
    "Displays",
    { category: "monitors", term: "aspect-ratio" },
    {
      id: "tech_screen_dimensions",
      slug: "screen-dimensions",
      name: "Screen width and height calculator",
      description:
        "Turn a diagonal and an aspect ratio into the real width, height and area of a screen.",
      formula: {
        id: "tech-screen-dimensions",
        expression: "width = diagonal × a ÷ √(a² + b²)",
        assumptions: ["The bezel and stand are not included."],
      },
      fields: [
        DIAG,
        num("a", "Aspect ratio, wide side", 16, { min: 0.1, max: 100 }),
        num("b", "Aspect ratio, short side", 9, { min: 0.1, max: 100 }),
      ],
      outputs: [
        out("width", "Width", "cm"),
        out("height", "Height", "cm"),
        out("area", "Area", "cm²"),
      ],
      compute: (i) => {
        const [d, a, b] = [
          above(i, "diagonal", "Diagonal") * 2.54,
          above(i, "a", "Aspect ratio"),
          above(i, "b", "Aspect ratio"),
        ];
        const k = d / Math.hypot(a, b);
        return {
          width: r(a * k, 1),
          height: r(b * k, 1),
          area: r(a * b * k * k, 0),
        };
      },
    },
  ),
  tool(
    "Displays",
    { category: "monitors", term: "displayport" },
    {
      id: "tech_display_bandwidth",
      slug: "display-bandwidth",
      name: "Display cable bandwidth calculator",
      description:
        "Check which HDMI or DisplayPort version carries a resolution and refresh rate without compression.",
      formula: {
        id: "tech-display-bandwidth",
        expression: "rate = (width + 80) × height × 1.03 × refresh × 3 × bits",
        variables: "bits is the depth of one colour channel.",
        assumptions: [
          "Full RGB colour.",
          "Blanking is estimated, close to CVT reduced blanking.",
          "Display Stream Compression can carry more over the same cable.",
        ],
        source: "Usable link rates from the HDMI and DisplayPort standards.",
      },
      fields: [
        { ...W, default: 3840 },
        { ...H, default: 2160 },
        num("hz", "Refresh rate in Hz", 144, { min: 1, max: 2000 }),
        pick("bits", "Bits per colour", ["8", "10", "12"], "10"),
      ],
      outputs: [
        out("rate", "Data rate needed", "Gbit/s"),
        words("link", "Smallest link that carries it"),
      ],
      compute: (i) => {
        const rate =
          ((above(i, "width", "Width") + 80) *
            above(i, "height", "Height") *
            1.03 *
            above(i, "hz", "Refresh rate") *
            3 *
            Number(i.bits)) /
          1e9;
        return {
          rate: r(rate),
          link:
            LINKS.find(([, max]) => rate <= max)?.[0] ??
            "None without compression",
        };
      },
    },
  ),
  tool(
    "Displays",
    { category: "monitors", term: "refresh-rate" },
    {
      id: "tech_frame_time",
      slug: "frame-time",
      name: "Frame time calculator",
      description:
        "Convert frames per second to milliseconds and compare two refresh rates.",
      formula: {
        id: "tech-frame-time",
        expression: "frame time = 1000 ÷ frames per second",
      },
      fields: [
        num("from", "First rate in Hz or fps", 60, { min: 1, max: 5000 }),
        num("to", "Second rate in Hz or fps", 144, { min: 1, max: 5000 }),
      ],
      outputs: [
        out("first", "First frame time", "ms"),
        out("second", "Second frame time", "ms"),
        out("saved", "Difference per frame", "ms"),
      ],
      compute: (i) => {
        const [a, b] = [
          1000 / above(i, "from", "First rate"),
          1000 / above(i, "to", "Second rate"),
        ];
        return { first: r(a), second: r(b), saved: r(a - b) };
      },
    },
  ),
  tool(
    "Displays",
    { category: "monitors", term: "resolution" },
    {
      id: "tech_display_scaling",
      slug: "display-scaling",
      name: "Display scaling calculator",
      description:
        "See how much working space is left after you scale text and windows up.",
      formula: {
        id: "tech-display-scaling",
        expression: "effective pixels = pixels ÷ (scale ÷ 100)",
      },
      fields: [
        { ...W, default: 3840 },
        { ...H, default: 2160 },
        DIAG,
        num("scale", "Scale in percent", 150, { min: 50, max: 500, step: 5 }),
      ],
      outputs: [
        out("width", "Effective width", "px"),
        out("height", "Effective height", "px"),
        out("ppi", "Apparent density", "PPI"),
      ],
      compute: (i) => {
        const s = above(i, "scale", "Scale") / 100;
        const [w, h] = [
          above(i, "width", "Width") / s,
          above(i, "height", "Height") / s,
        ];
        return {
          width: r(w, 0),
          height: r(h, 0),
          ppi: r(Math.hypot(w, h) / above(i, "diagonal", "Diagonal"), 1),
        };
      },
    },
  ),
  tool(
    "Displays",
    { category: "monitors", term: "resolution" },
    {
      id: "tech_multi_monitor",
      slug: "multi-monitor-workspace",
      name: "Multi-monitor workspace calculator",
      description:
        "Find the desk width, total pixels and data that a row of identical monitors needs.",
      formula: {
        id: "tech-multi-monitor",
        expression: "row width = screens × (screen width + 2 × bezel)",
        assumptions: ["The screens are 16:9 and stand flat in one row."],
      },
      fields: [
        num("count", "Number of monitors", 2, { min: 1, max: 12, step: 1 }),
        DIAG,
        W,
        H,
        num("bezel", "Bezel on each side in mm", 7, { max: 100 }),
      ],
      outputs: [
        out("row", "Width of the row", "cm"),
        out("pixels", "Total pixels", "MP"),
        words("desktop", "Combined desktop"),
      ],
      compute: (i) => {
        const c = above(i, "count", "Number of monitors");
        if (!Number.isInteger(c))
          throw new Error("Use a whole number of monitors.");
        const w =
          (above(i, "diagonal", "Diagonal") * 25.4 * 16) / Math.hypot(16, 9);
        const [pw, ph] = [
          above(i, "width", "Width"),
          above(i, "height", "Height"),
        ];
        return {
          row: r((c * (w + 2 * n(i, "bezel"))) / 10, 1),
          pixels: r((c * pw * ph) / 1e6, 1),
          desktop: `${c * pw} × ${ph}`,
        };
      },
    },
  ),

  tool(
    "PC building",
    { category: "power-supplies", term: "psu" },
    {
      id: "tech_psu_size",
      slug: "psu-calculator",
      name: "Power supply size calculator",
      description:
        "Add up the main parts and get a sensible power supply size with room for short peaks.",
      formula: {
        id: "tech-psu-size",
        expression: "suggested = (CPU + graphics + rest) × (1 + headroom)",
        assumptions: [
          "Rounded up to the next 50 W.",
          "The graphics card maker's minimum always wins if it is higher.",
        ],
      },
      fields: [
        num("cpu", "CPU peak power in watts", 142, { max: 1500 }),
        num("gpu", "Graphics card power in watts", 220, { max: 3000 }),
        num("rest", "Everything else in watts", 75, {
          max: 2000,
          hint: "Board, memory, drives and fans often use 50 to 100 W together.",
        }),
        num("headroom", "Headroom in percent", 50, { max: 200 }),
      ],
      outputs: [
        out("load", "Estimated peak load", "W"),
        out("suggested", "Suggested size", "W"),
      ],
      compute: (i) => {
        const load = n(i, "cpu") + n(i, "gpu") + n(i, "rest");
        if (!load) throw new Error("Enter the power of at least one part.");
        return {
          load: r(load, 0),
          suggested:
            Math.ceil(r((load * (1 + n(i, "headroom") / 100)) / 50, 6)) * 50,
        };
      },
    },
  ),
  tool(
    "PC building",
    { category: "ram", term: "cas-latency" },
    {
      id: "tech_memory_latency",
      slug: "memory-latency",
      name: "RAM latency calculator",
      description:
        "Turn a CAS number and a transfer rate into real nanoseconds, so kits can be compared fairly.",
      formula: {
        id: "tech-memory-latency",
        expression: "latency = CAS × 2000 ÷ transfer rate",
        variables: "The transfer rate is in MT/s.",
      },
      fields: [
        num("cas", "CAS latency", 30, { min: 1, max: 200 }),
        num("rate", "Transfer rate in MT/s", 6000, { min: 100, max: 20000 }),
      ],
      outputs: [out("ns", "First word latency", "ns")],
      compute: (i) => ({
        ns: r(
          (above(i, "cas", "CAS latency") * 2000) /
            above(i, "rate", "Transfer rate"),
        ),
      }),
    },
  ),
  tool(
    "PC building",
    { category: "ram", term: "memory-channel" },
    {
      id: "tech_memory_bandwidth",
      slug: "memory-bandwidth",
      name: "RAM bandwidth calculator",
      description:
        "Find the highest theoretical bandwidth of system memory from its rate and number of channels.",
      formula: {
        id: "tech-memory-bandwidth",
        expression: "bandwidth = transfer rate × 8 bytes × channels",
        assumptions: [
          "Each channel is 64 bits wide.",
          "Real programs reach less.",
        ],
      },
      fields: [
        num("rate", "Transfer rate in MT/s", 6000, { min: 100, max: 20000 }),
        num("channels", "Channels", 2, { min: 1, max: 16, step: 1 }),
      ],
      outputs: [out("gbs", "Peak bandwidth", "GB/s")],
      compute: (i) => ({
        gbs: r(
          (above(i, "rate", "Transfer rate") *
            8 *
            above(i, "channels", "Channels")) /
            1000,
          1,
        ),
      }),
    },
  ),
  tool(
    "PC building",
    { category: "gpus", term: "memory-bus" },
    {
      id: "tech_vram_bandwidth",
      slug: "graphics-memory-bandwidth",
      name: "Graphics memory bandwidth calculator",
      description:
        "Work out a graphics card's memory bandwidth from its data rate and bus width.",
      formula: {
        id: "tech-vram-bandwidth",
        expression: "bandwidth = data rate per pin × bus width ÷ 8",
      },
      fields: [
        num("rate", "Data rate in Gbit/s per pin", 20, { min: 0.1, max: 200 }),
        num("bus", "Bus width in bits", 256, { min: 8, max: 16384 }),
      ],
      outputs: [out("gbs", "Memory bandwidth", "GB/s")],
      compute: (i) => ({
        gbs: r(
          (above(i, "rate", "Data rate") * above(i, "bus", "Bus width")) / 8,
          1,
        ),
      }),
    },
  ),
  tool(
    "PC building",
    { category: "motherboards", term: "pcie" },
    {
      id: "tech_pcie_bandwidth",
      slug: "pcie-bandwidth",
      name: "PCIe bandwidth calculator",
      description:
        "Compare PCI Express generations and lane counts by their usable speed.",
      formula: {
        id: "tech-pcie-bandwidth",
        expression: "bandwidth = usable rate per lane × lanes",
        assumptions: [
          "One direction, after line coding. Protocol overhead lowers it further.",
        ],
        source: "PCI Express Base Specification transfer rates.",
      },
      fields: [
        pick("gen", "Generation", ["3.0", "4.0", "5.0", "6.0"], "4.0"),
        pick("lanes", "Lanes", ["1", "2", "4", "8", "16"], "4"),
      ],
      outputs: [
        out("gbs", "Bandwidth each way", "GB/s"),
        out("time", "Time to move 100 GB", "s"),
      ],
      compute: (i) => {
        const gbs = (PCIE[String(i.gen)] ?? 0) * Number(i.lanes);
        if (!gbs) throw new Error("Choose a generation and a lane count.");
        return { gbs: r(gbs), time: r(100 / gbs, 1) };
      },
    },
  ),
  tool(
    "PC building",
    { category: "case-fans", term: "airflow" },
    {
      id: "tech_case_airflow",
      slug: "case-airflow",
      name: "Case airflow calculator",
      description:
        "Estimate the airflow a computer needs to stay within a chosen rise above room temperature.",
      formula: {
        id: "tech-case-airflow",
        expression: "airflow = heat ÷ (1.2 × 1005 × temperature rise)",
        variables: "Air density 1.2 kg/m³ and heat capacity 1005 J/(kg·K).",
        assumptions: [
          "All heat leaves with the air.",
          "Filters and grilles cut a fan's rated airflow, often by half.",
        ],
      },
      fields: [
        num("heat", "Heat in watts", 400, { max: 20000 }),
        num("rise", "Allowed rise in °C", 10, { min: 0.5, max: 80 }),
      ],
      outputs: [
        out("m3h", "Airflow needed", "m³/h"),
        out("cfm", "Airflow needed", "CFM"),
      ],
      compute: (i) => {
        const flow =
          (above(i, "heat", "Heat") /
            (1.2 * 1005 * above(i, "rise", "Temperature rise"))) *
          3600;
        return { m3h: r(flow, 1), cfm: r(flow / 1.69901, 1) };
      },
    },
  ),
  tool(
    "PC building",
    { category: "case-fans", term: "decibel" },
    {
      id: "tech_fan_noise",
      slug: "fan-noise",
      name: "Combined fan noise calculator",
      description:
        "Add several fans together. Two equal fans are 3 dB louder than one, not twice as loud.",
      formula: {
        id: "tech-fan-noise",
        expression:
          "total = 10 × log₁₀(count × 10^(first ÷ 10) + 10^(other ÷ 10))",
        assumptions: ["The fans are independent sources at the same distance."],
      },
      fields: [
        num("level", "Noise of one fan in dB", 24, { max: 150 }),
        num("count", "Number of these fans", 3, { min: 1, max: 100, step: 1 }),
        num("other", "Other noise in dB", 0, {
          max: 150,
          hint: "Leave 0 when there is nothing else.",
        }),
      ],
      outputs: [
        out("total", "Combined noise", "dB"),
        out("more", "Louder than one fan by", "dB"),
      ],
      compute: (i) => {
        const one = n(i, "level");
        const total =
          10 *
          Math.log10(
            above(i, "count", "Number of fans") * 10 ** (one / 10) +
              (n(i, "other") ? 10 ** (n(i, "other") / 10) : 0),
          );
        return { total: r(total, 1), more: r(total - one, 1) };
      },
    },
  ),

  tool(
    "Storage and network",
    { category: "storage", term: "raid" },
    {
      id: "tech_raid",
      slug: "raid-capacity",
      name: "RAID capacity calculator",
      description:
        "Compare usable space and drive failures survived for the common RAID levels.",
      formula: {
        id: "tech-raid",
        expression:
          "RAID 5 = (drives − 1) × size, RAID 6 = (drives − 2) × size, RAID 10 = drives × size ÷ 2",
        assumptions: [
          "All drives have the same size.",
          "RAID is not a backup.",
        ],
      },
      fields: [
        pick(
          "level",
          "RAID level",
          ["RAID 0", "RAID 1", "RAID 5", "RAID 6", "RAID 10"],
          "RAID 5",
        ),
        num("drives", "Number of drives", 4, { min: 2, max: 64, step: 1 }),
        num("size", "Size of each drive in TB", 8, { min: 0.01, max: 1000 }),
      ],
      outputs: [
        out("usable", "Usable space", "TB"),
        out("share", "Share of raw space", "%"),
        out("survives", "Drive failures always survived"),
      ],
      compute: (i) => {
        const [d, s, l] = [
          above(i, "drives", "Number of drives"),
          above(i, "size", "Drive size"),
          String(i.level),
        ];
        if (!Number.isInteger(d))
          throw new Error("Use a whole number of drives.");
        const least = {
          "RAID 0": 2,
          "RAID 1": 2,
          "RAID 5": 3,
          "RAID 6": 4,
          "RAID 10": 4,
        }[l];
        if (!least) throw new Error("Choose a RAID level.");
        if (d < least) throw new Error(`${l} needs at least ${least} drives.`);
        if (l === "RAID 10" && d % 2)
          throw new Error("RAID 10 needs an even number of drives.");
        const [usable, survives] =
          l === "RAID 0"
            ? [d * s, 0]
            : l === "RAID 1"
              ? [s, d - 1]
              : l === "RAID 5"
                ? [(d - 1) * s, 1]
                : l === "RAID 6"
                  ? [(d - 2) * s, 2]
                  : [(d * s) / 2, 1];
        return {
          usable: r(usable),
          share: r((usable / (d * s)) * 100, 1),
          survives,
        };
      },
    },
  ),
  tool(
    "Storage and network",
    { category: "storage", term: "ssd" },
    {
      id: "tech_drive_capacity",
      slug: "drive-real-capacity",
      name: "Drive real capacity calculator",
      description: "See why a 1 TB drive shows up as 931 GB on your computer.",
      formula: {
        id: "tech-drive-capacity",
        expression: "GiB = GB × 10⁹ ÷ 2³⁰",
        assumptions: ["Formatting takes a little more."],
      },
      fields: [
        num("size", "Size on the box in GB", 1000, { min: 0.1, max: 1e8 }),
      ],
      outputs: [
        out("gib", "Shown by Windows as GB", "GiB"),
        out("missing", "Difference", "%"),
      ],
      compute: (i) => {
        const gib = (above(i, "size", "Size") * 1e9) / 2 ** 30;
        return { gib: r(gib, 1), missing: r((1 - 1e9 / 2 ** 30) * 100, 1) };
      },
    },
  ),
  tool(
    "Storage and network",
    {},
    {
      id: "tech_download_time",
      slug: "download-time",
      name: "Download time calculator",
      description:
        "Estimate how long a game, film or backup takes on your connection.",
      formula: {
        id: "tech-download-time",
        expression: "time = size × 8000 ÷ (speed × efficiency)",
        variables: "Size in GB and speed in Mbit/s.",
      },
      fields: [
        num("size", "File size in GB", 80, { min: 0.001, max: 1e7 }),
        num("speed", "Connection in Mbit/s", 100, { min: 0.01, max: 1e6 }),
        num("efficiency", "Share of the speed you really get, in percent", 90, {
          min: 1,
          max: 100,
        }),
      ],
      outputs: [
        words("time", "Download time"),
        out("mbs", "Real transfer rate", "MB/s"),
      ],
      compute: (i) => {
        const real =
          above(i, "speed", "Connection") * percent(i, "efficiency", "Share");
        return {
          time: duration((above(i, "size", "File size") * 8000) / real),
          mbs: r(real / 8),
        };
      },
    },
  ),
  tool(
    "Storage and network",
    { category: "storage", term: "nvme" },
    {
      id: "tech_copy_time",
      slug: "file-copy-time",
      name: "File copy time calculator",
      description: "Compare how long a large copy takes on two drives.",
      formula: {
        id: "tech-copy-time",
        expression: "time = size × 1000 ÷ speed",
        assumptions: [
          "The drive holds this speed for the whole copy. Many SSDs slow down once their cache is full.",
        ],
      },
      fields: [
        num("size", "Size in GB", 500, { min: 0.001, max: 1e7 }),
        num("a", "First drive in MB/s", 550, { min: 0.1, max: 1e5 }),
        num("b", "Second drive in MB/s", 5000, { min: 0.1, max: 1e5 }),
      ],
      outputs: [words("first", "First drive"), words("second", "Second drive")],
      compute: (i) => {
        const mb = above(i, "size", "Size") * 1000;
        return {
          first: duration(mb / above(i, "a", "First speed")),
          second: duration(mb / above(i, "b", "Second speed")),
        };
      },
    },
  ),
  tool(
    "Storage and network",
    { category: "storage" },
    {
      id: "tech_video_storage",
      slug: "video-storage",
      name: "Video storage calculator",
      description:
        "Plan space for footage or security cameras from the bitrate and recording time.",
      formula: {
        id: "tech-video-storage",
        expression: "GB = bitrate × 3600 × hours × days × cameras ÷ 8000",
      },
      fields: [
        num("bitrate", "Bitrate in Mbit/s", 8, { min: 0.01, max: 1e5 }),
        num("hours", "Hours a day", 24, { min: 0.01, max: 24 }),
        num("days", "Days kept", 30, { min: 1, max: 3650 }),
        num("cameras", "Cameras", 4, { min: 1, max: 1000, step: 1 }),
      ],
      outputs: [
        out("day", "Per day", "GB"),
        out("total", "Space needed", "TB"),
      ],
      compute: (i) => {
        const day =
          (above(i, "bitrate", "Bitrate") *
            3600 *
            above(i, "hours", "Hours") *
            above(i, "cameras", "Cameras")) /
          8000;
        return {
          day: r(day, 1),
          total: r((day * above(i, "days", "Days")) / 1000),
        };
      },
    },
  ),
  tool(
    "Storage and network",
    { category: "cameras", term: "megapixel" },
    {
      id: "tech_photo_storage",
      slug: "photo-storage",
      name: "Photo storage calculator",
      description:
        "Estimate how many photos fit on a card from the camera's resolution and compression.",
      formula: {
        id: "tech-photo-storage",
        expression: "file = megapixels × bits ÷ 8 ÷ compression",
        assumptions: ["Real files vary with the scene."],
      },
      fields: [
        num("mp", "Resolution in megapixels", 24, { min: 0.1, max: 1000 }),
        num("bits", "Bits per pixel", 24, {
          min: 1,
          max: 96,
          hint: "24 for JPEG colour. 12 or 14 for raw files.",
        }),
        num("ratio", "Compression ratio", 6, {
          min: 1,
          max: 100,
          hint: "About 4 to 10 for good JPEGs, 1 to 2 for raw.",
        }),
        num("card", "Card size in GB", 128, { min: 0.1, max: 1e6 }),
      ],
      outputs: [
        out("file", "Size of one photo", "MB"),
        out("count", "Photos on the card"),
      ],
      compute: (i) => {
        const file =
          (above(i, "mp", "Resolution") * above(i, "bits", "Bits")) /
          8 /
          above(i, "ratio", "Compression");
        return {
          file: r(file, 1),
          count: Math.floor((above(i, "card", "Card size") * 1000) / file),
        };
      },
    },
  ),
  tool(
    "Storage and network",
    { category: "storage", term: "flash-storage" },
    {
      id: "tech_ssd_endurance",
      slug: "ssd-endurance",
      name: "SSD endurance calculator",
      description:
        "Turn a drive's TBW rating and your daily writes into years.",
      formula: {
        id: "tech-ssd-endurance",
        expression: "years = TBW × 1000 ÷ (GB per day × 365)",
        assumptions: [
          "TBW is the amount covered by warranty, not the point of failure.",
        ],
      },
      fields: [
        num("tbw", "Rated endurance in TBW", 600, { min: 1, max: 1e6 }),
        num("daily", "Written each day in GB", 40, { min: 0.01, max: 1e6 }),
        num("size", "Drive size in GB", 1000, { min: 1, max: 1e6 }),
        num("warranty", "Warranty in years", 5, { min: 0.5, max: 20 }),
      ],
      outputs: [
        out("years", "Years to reach the rating", "years"),
        out("dwpd", "Drive writes per day in warranty"),
      ],
      compute: (i) => {
        const gb = above(i, "tbw", "Endurance") * 1000;
        return {
          years: r(gb / (above(i, "daily", "Daily writes") * 365), 1),
          dwpd: r(
            gb /
              (above(i, "size", "Drive size") *
                365 *
                above(i, "warranty", "Warranty")),
          ),
        };
      },
    },
  ),
  tool(
    "Storage and network",
    { term: "wifi-6" },
    {
      id: "tech_wifi_signal",
      slug: "wifi-coverage",
      name: "Wi-Fi coverage estimator",
      description:
        "Estimate the signal at a distance and through walls, and see how 2.4, 5 and 6 GHz compare.",
      formula: {
        id: "tech-wifi-signal",
        expression:
          "signal = power − (20 log₁₀ d + 20 log₁₀ f − 27.55) − walls × loss",
        variables: "d is in metres and f in MHz.",
        assumptions: [
          "Free space loss plus a fixed loss for each wall. Real homes reflect and block more, so measure before you buy.",
        ],
        source: "Free-space path loss, ITU-R P.525.",
      },
      fields: [
        pick("band", "Band", ["2.4 GHz", "5 GHz", "6 GHz"], "5 GHz"),
        num("power", "Router power in dBm, antenna included", 23, {
          min: 0,
          max: 40,
        }),
        num("distance", "Distance in metres", 12, { min: 0.5, max: 1000 }),
        num("walls", "Walls between", 2, { max: 20, step: 1 }),
        num("loss", "Loss for each wall in dB", 6, {
          max: 60,
          hint: "About 3 to 4 for plasterboard, 6 to 10 for brick, 12 or more for concrete.",
        }),
      ],
      outputs: [
        out("signal", "Estimated signal", "dBm"),
        words("quality", "What to expect"),
        out("range", "Distance for a good signal", "m"),
      ],
      compute: (i) => {
        const f = { "2.4 GHz": 2437, "5 GHz": 5500, "6 GHz": 6500 }[
          String(i.band)
        ];
        if (!f) throw new Error("Choose a band.");
        const left =
          n(i, "power") -
          n(i, "walls") * n(i, "loss") -
          20 * Math.log10(f) +
          27.55;
        const s = left - 20 * Math.log10(above(i, "distance", "Distance"));
        return {
          signal: r(s, 1),
          quality:
            s >= -60
              ? "Strong enough for anything"
              : s >= -67
                ? "Good for video calls and streaming"
                : s >= -75
                  ? "Usable, but slow"
                  : "Unreliable",
          range: r(10 ** ((left + 67) / 20), 1),
        };
      },
    },
  ),
  tool(
    "Storage and network",
    { term: "5g" },
    {
      id: "tech_network_bands",
      slug: "network-band-check",
      name: "Phone network band checker",
      description:
        "Compare the bands in a phone's specification with the bands your operator uses.",
      topic: "everyday",
      formula: {
        id: "tech-network-bands",
        expression: "match = phone bands ∩ operator bands",
        assumptions: [
          "Bands alone do not promise service. Operators can also require VoLTE approval for a model.",
        ],
      },
      fields: [
        {
          key: "phone",
          label: "Phone bands",
          kind: "text",
          default: "B1 B3 B7 B20 B28 n78",
          hint: "Copy them from the maker's page for your exact model number.",
        },
        {
          key: "operator",
          label: "Operator bands",
          kind: "text",
          default: "B3 B7 B20 n28 n78",
          hint: "Your operator lists these on its help pages.",
        },
      ],
      outputs: [
        words("shared", "Works on"),
        words("missing", "Missing"),
        out("share", "Operator bands covered", "%"),
      ],
      compute: (i) => {
        const read = (v: unknown) => [
          ...new Set(
            String(v)
              .slice(0, 600)
              .toUpperCase()
              .split(/[\s,;/]+/)
              .map((x) => /^(B|N)?0*(\d{1,3})$/.exec(x))
              .filter((m) => m !== null)
              .map((m) => (m[1] === "N" ? `n${m[2]}` : `B${m[2]}`)),
          ),
        ];
        const [phone, operator] = [read(i.phone), read(i.operator)];
        if (!phone.length || !operator.length)
          throw new Error("Enter bands such as B3, B20 or n78.");
        const shared = operator.filter((b) => phone.includes(b));
        return {
          shared: shared.join(", ") || "None",
          missing:
            operator.filter((b) => !phone.includes(b)).join(", ") || "None",
          share: r((shared.length / operator.length) * 100, 0),
        };
      },
    },
  ),
  tool(
    "Storage and network",
    { term: "wifi-6" },
    {
      id: "tech_home_internet",
      slug: "internet-speed-needed",
      name: "Internet speed needed calculator",
      description: "Add up what everyone at home does at the same time.",
      formula: {
        id: "tech-home-internet",
        expression: "speed = (video × rate + calls × rate + other) × 1.25",
        assumptions: ["A quarter is added so the line is not full."],
      },
      fields: [
        num("streams", "Video streams at once", 2, { max: 100, step: 1 }),
        num("streamRate", "Mbit/s for each stream", 15, {
          max: 1000,
          hint: "Streaming services publish what each quality needs.",
        }),
        num("calls", "Video calls at once", 1, { max: 100, step: 1 }),
        num("callRate", "Mbit/s for each call", 4, { max: 1000 }),
        num("other", "Everything else in Mbit/s", 20, { max: 1e5 }),
      ],
      outputs: [
        out("busy", "Busy at once", "Mbit/s"),
        out("plan", "Suggested connection", "Mbit/s"),
      ],
      compute: (i) => {
        const busy =
          n(i, "streams") * n(i, "streamRate") +
          n(i, "calls") * n(i, "callRate") +
          n(i, "other");
        return { busy: r(busy, 1), plan: r(busy * 1.25, 0) };
      },
    },
  ),

  tool(
    "Power and batteries",
    { category: "desktops", term: "idle-power" },
    {
      id: "tech_pc_running_cost",
      slug: "pc-running-cost",
      name: "PC running cost calculator",
      description:
        "Split the day into heavy use, light use and sleep to see what a computer costs to run.",
      formula: {
        id: "tech-pc-running-cost",
        expression:
          "kWh a year = (load W × h + light W × h + sleep W × rest) × 365 ÷ 1000",
      },
      fields: [
        num("load", "Power under load in watts", 350, { max: 5000 }),
        num("loadHours", "Hours under load a day", 2, { max: 24 }),
        num("light", "Power in light use in watts", 70, { max: 5000 }),
        num("lightHours", "Hours of light use a day", 4, { max: 24 }),
        num("sleep", "Power asleep in watts", 2, { max: 500 }),
        RATE,
      ],
      outputs: [
        out("kwh", "Energy a year", "kWh"),
        cash("month", "Cost a month"),
        cash("year", "Cost a year"),
      ],
      compute: (i) => {
        const [a, b] = [n(i, "loadHours"), n(i, "lightHours")];
        if (a + b > 24)
          throw new Error("The hours add up to more than one day.");
        const kwh =
          ((n(i, "load") * a +
            n(i, "light") * b +
            n(i, "sleep") * (24 - a - b)) *
            365) /
          1000;
        const year = kwh * n(i, "tariff");
        return { kwh: r(kwh, 1), month: r(year / 12), year: r(year) };
      },
    },
  ),
  tool(
    "Power and batteries",
    { category: "power-supplies", term: "80-plus" },
    {
      id: "tech_psu_efficiency",
      slug: "power-supply-efficiency",
      name: "Power supply efficiency savings",
      description:
        "Find out how long a more efficient power supply takes to pay for its higher price.",
      formula: {
        id: "tech-psu-efficiency",
        expression: "wall power = load ÷ efficiency",
      },
      fields: [
        num("load", "Average load in watts", 250, { max: 5000 }),
        num("hours", "Hours a day", 6, { max: 24 }),
        num("a", "First efficiency in percent", 85, { min: 30, max: 100 }),
        num("b", "Second efficiency in percent", 92, { min: 30, max: 100 }),
        num("extra", "Extra price of the second", 40, { max: 1e6 }),
        RATE,
      ],
      outputs: [
        out("first", "First, from the wall", "W"),
        out("second", "Second, from the wall", "W"),
        cash("saved", "Saved a year"),
        words("payback", "Pays back in"),
      ],
      compute: (i) => {
        const load = above(i, "load", "Load");
        const [a, b] = [
          load / percent(i, "a", "First efficiency"),
          load / percent(i, "b", "Second efficiency"),
        ];
        const saved = (((a - b) * n(i, "hours") * 365) / 1000) * n(i, "tariff");
        return {
          first: r(a, 1),
          second: r(b, 1),
          saved: r(saved),
          payback:
            saved > 0
              ? `${r(n(i, "extra") / saved, 1)} years`
              : "It does not pay back",
        };
      },
    },
  ),
  tool(
    "Power and batteries",
    { category: "ups-systems", term: "ups" },
    {
      id: "tech_ups_runtime",
      slug: "ups-runtime",
      name: "UPS runtime calculator",
      description:
        "Estimate how long a UPS keeps your equipment on, from its battery and your load.",
      formula: {
        id: "tech-ups-runtime",
        expression:
          "minutes = battery Wh × usable share × efficiency ÷ load × 60",
        assumptions: [
          "Lead batteries give less at high load, so short runtimes are optimistic.",
        ],
      },
      fields: [
        num("wh", "Battery in watt-hours", 180, { min: 1, max: 1e7 }),
        num("load", "Load in watts", 150, { min: 1, max: 1e7 }),
        num("usable", "Usable share in percent", 80, { min: 1, max: 100 }),
        num("efficiency", "Inverter efficiency in percent", 88, {
          min: 1,
          max: 100,
        }),
      ],
      outputs: [out("minutes", "Runtime", "min")],
      compute: (i) => ({
        minutes: r(
          ((above(i, "wh", "Battery") *
            percent(i, "usable", "Usable share") *
            percent(i, "efficiency", "Efficiency")) /
            above(i, "load", "Load")) *
            60,
          1,
        ),
      }),
    },
  ),
  tool(
    "Power and batteries",
    { category: "laptops", term: "watt-hour" },
    {
      id: "tech_battery_energy",
      slug: "battery-watt-hours",
      name: "mAh to Wh calculator",
      description:
        "Convert battery capacity to energy, the number airlines and laptop makers use.",
      formula: {
        id: "tech-battery-energy",
        expression: "Wh = mAh × V ÷ 1000",
        source:
          "IATA lithium battery guidance uses 100 Wh and 160 Wh limits. Check your airline's own rules.",
      },
      fields: [
        num("mah", "Capacity in mAh", 20000, { min: 1, max: 1e8 }),
        num("volts", "Nominal voltage", 3.7, {
          min: 0.1,
          max: 1000,
          step: 0.1,
        }),
      ],
      outputs: [out("wh", "Energy", "Wh"), words("flight", "Carry-on guide")],
      compute: (i) => {
        const wh =
          (above(i, "mah", "Capacity") * above(i, "volts", "Voltage")) / 1000;
        return {
          wh: r(wh, 1),
          flight:
            wh <= 100
              ? "Within the usual 100 Wh limit"
              : wh <= 160
                ? "Usually needs airline approval"
                : "Usually not allowed in the cabin",
        };
      },
    },
  ),
  tool(
    "Power and batteries",
    { category: "smartphones", term: "mah" },
    {
      id: "tech_charge_time",
      slug: "charging-time",
      name: "Charging time calculator",
      description: "Estimate a full charge for a phone, tablet or laptop.",
      formula: {
        id: "tech-charge-time",
        expression: "hours = Wh × part to fill ÷ (charger W × efficiency)",
        assumptions: [
          "Devices slow down near full, so the last part takes longer than this.",
        ],
      },
      fields: [
        num("wh", "Battery in Wh", 19, { min: 0.01, max: 1e6 }),
        num("watts", "Charging power in watts", 25, { min: 0.1, max: 1e5 }),
        num("from", "Start in percent", 0, { max: 99 }),
        num("to", "Stop in percent", 80, { min: 1, max: 100 }),
        num("efficiency", "Efficiency in percent", 85, { min: 1, max: 100 }),
      ],
      outputs: [words("time", "Charging time")],
      compute: (i) => {
        const part = (n(i, "to") - n(i, "from")) / 100;
        if (part <= 0)
          throw new Error("The stop level must be above the start level.");
        return {
          time: duration(
            ((above(i, "wh", "Battery") * part) /
              (above(i, "watts", "Charging power") *
                percent(i, "efficiency", "Efficiency"))) *
              3600,
          ),
        };
      },
    },
  ),
  tool(
    "Power and batteries",
    { term: "mah" },
    {
      id: "tech_power_bank",
      slug: "power-bank-charges",
      name: "Power bank charges calculator",
      description: "See how many real charges a power bank gives your phone.",
      formula: {
        id: "tech-power-bank",
        expression: "charges = bank Wh × efficiency ÷ device Wh",
        assumptions: ["Both capacities are quoted at the cell voltage."],
      },
      fields: [
        num("bank", "Power bank in mAh", 10000, { min: 1, max: 1e7 }),
        num("bankVolts", "Power bank cell voltage", 3.7, {
          min: 1,
          max: 60,
          step: 0.01,
        }),
        num("device", "Device battery in mAh", 5000, { min: 1, max: 1e7 }),
        num("deviceVolts", "Device cell voltage", 3.85, {
          min: 1,
          max: 60,
          step: 0.01,
        }),
        num("efficiency", "Efficiency in percent", 80, { min: 1, max: 100 }),
      ],
      outputs: [out("charges", "Full charges")],
      compute: (i) => ({
        charges: r(
          (above(i, "bank", "Power bank") *
            above(i, "bankVolts", "Voltage") *
            percent(i, "efficiency", "Efficiency")) /
            (above(i, "device", "Device battery") *
              above(i, "deviceVolts", "Voltage")),
        ),
      }),
    },
  ),
  tool(
    "Power and batteries",
    { category: "ev-chargers", term: "ev-level-2" },
    {
      id: "tech_ev_charge",
      slug: "ev-charging",
      name: "EV charging time and cost calculator",
      description:
        "Estimate the time and cost to charge an electric car at home.",
      formula: {
        id: "tech-ev-charge",
        expression: "grid kWh = battery × part to fill ÷ efficiency",
        assumptions: [
          "Power is the lower of the charger and the car's onboard charger.",
          "Cold weather and high charge levels slow charging.",
        ],
      },
      fields: [
        num("battery", "Usable battery in kWh", 60, { min: 0.1, max: 2000 }),
        num("from", "Start in percent", 20, { max: 99 }),
        num("to", "Stop in percent", 80, { min: 1, max: 100 }),
        num("charger", "Charger power in kW", 7.4, { min: 0.1, max: 1000 }),
        num("car", "Car's highest AC power in kW", 11, { min: 0.1, max: 1000 }),
        num("efficiency", "Efficiency in percent", 90, { min: 1, max: 100 }),
        RATE,
      ],
      outputs: [
        out("kwh", "Energy from the grid", "kWh"),
        words("time", "Charging time"),
        cash("cost", "Cost"),
      ],
      compute: (i) => {
        const part = (n(i, "to") - n(i, "from")) / 100;
        if (part <= 0)
          throw new Error("The stop level must be above the start level.");
        const kwh =
          (above(i, "battery", "Battery") * part) /
          percent(i, "efficiency", "Efficiency");
        return {
          kwh: r(kwh, 1),
          time: duration(
            (kwh /
              Math.min(
                above(i, "charger", "Charger power"),
                above(i, "car", "Car power"),
              )) *
              3600,
          ),
          cost: r(kwh * n(i, "tariff")),
        };
      },
    },
  ),

  tool(
    "Cameras",
    { category: "lenses", term: "aperture" },
    {
      id: "tech_depth_of_field",
      slug: "depth-of-field",
      name: "Depth of field calculator",
      description:
        "Find the zone that looks sharp for a lens, aperture and distance.",
      formula: {
        id: "tech-depth-of-field",
        expression:
          "H = f² ÷ (N × c) + f, near = s(H − f) ÷ (H + s − 2f), far = s(H − f) ÷ (H − s)",
        variables:
          "H is the hyperfocal distance and c is the sensor diagonal ÷ 1500.",
      },
      fields: [
        SENSOR,
        num("focal", "Focal length in mm", 50, { min: 1, max: 5000 }),
        num("stop", "Aperture f-number", 1.8, {
          min: 0.5,
          max: 128,
          step: 0.1,
        }),
        num("distance", "Subject distance in metres", 2, {
          min: 0.01,
          max: 100000,
        }),
      ],
      outputs: [
        out("near", "Sharp from", "m"),
        words("far", "Sharp to"),
        out("hyperfocal", "Hyperfocal distance", "m"),
      ],
      compute: (i) => {
        const [f, s] = [
          above(i, "focal", "Focal length"),
          above(i, "distance", "Distance") * 1000,
        ];
        if (s <= f)
          throw new Error(
            "The subject must be further away than the focal length.",
          );
        const H1 =
          (f * f) /
            (above(i, "stop", "Aperture") * (Math.hypot(...sensor(i)) / 1500)) +
          f;
        return {
          near: r((s * (H1 - f)) / (H1 + s - 2 * f) / 1000, 3),
          far:
            s >= H1
              ? "Infinity"
              : `${r((s * (H1 - f)) / (H1 - s) / 1000, 3)} m`,
          hyperfocal: r(H1 / 1000),
        };
      },
    },
  ),
  tool(
    "Cameras",
    { category: "cameras", term: "crop-factor" },
    {
      id: "tech_crop_equivalent",
      slug: "crop-factor",
      name: "Crop factor calculator",
      description:
        "Translate a lens to its full frame equivalent for framing and background blur.",
      formula: {
        id: "tech-crop-equivalent",
        expression:
          "equivalent focal length = focal × crop, equivalent aperture = f-number × crop",
        assumptions: [
          "Exposure does not change. Only framing and depth of field do.",
        ],
      },
      fields: [
        { ...SENSOR, default: "APS-C (1.5x)" },
        num("focal", "Focal length in mm", 35, { min: 1, max: 5000 }),
        num("stop", "Aperture f-number", 1.8, {
          min: 0.5,
          max: 128,
          step: 0.1,
        }),
      ],
      outputs: [
        out("crop", "Crop factor"),
        out("focalEq", "Equivalent focal length", "mm"),
        out("stopEq", "Equivalent aperture for blur", "f-number"),
      ],
      compute: (i) => {
        const c = crop(sensor(i));
        return {
          crop: r(c),
          focalEq: r(above(i, "focal", "Focal length") * c, 1),
          stopEq: r(above(i, "stop", "Aperture") * c, 1),
        };
      },
    },
  ),
  tool(
    "Cameras",
    { category: "lenses", term: "focal-length" },
    {
      id: "tech_field_of_view",
      slug: "field-of-view",
      name: "Camera field of view calculator",
      description:
        "See how wide a lens sees, in degrees and in metres at your subject.",
      formula: {
        id: "tech-field-of-view",
        expression: "angle = 2 × atan(sensor side ÷ (2 × focal length))",
        assumptions: ["A normal lens focused far away. Fisheye lenses differ."],
      },
      fields: [
        SENSOR,
        num("focal", "Focal length in mm", 24, { min: 1, max: 5000 }),
        num("distance", "Subject distance in metres", 5, {
          min: 0.01,
          max: 1e6,
        }),
      ],
      outputs: [
        out("across", "Horizontal angle", "°"),
        out("down", "Vertical angle", "°"),
        out("wide", "Width in view", "m"),
        out("tall", "Height in view", "m"),
      ],
      compute: (i) => {
        const [w, h] = sensor(i);
        const [f, d] = [
          above(i, "focal", "Focal length"),
          above(i, "distance", "Distance"),
        ];
        const angle = (v: number) =>
          (2 * Math.atan(v / (2 * f)) * 180) / Math.PI;
        return {
          across: r(angle(w), 1),
          down: r(angle(h), 1),
          wide: r((w / f) * d),
          tall: r((h / f) * d),
        };
      },
    },
  ),
  tool(
    "Cameras",
    { category: "printers", term: "megapixel" },
    {
      id: "tech_print_size",
      slug: "print-size",
      name: "Photo print size calculator",
      description:
        "Find the largest print your photo makes at a chosen quality.",
      formula: { id: "tech-print-size", expression: "size = pixels ÷ DPI" },
      fields: [
        { ...W, default: 6000 },
        { ...H, default: 4000 },
        num("dpi", "Print quality in DPI", 300, {
          min: 10,
          max: 5000,
          hint: "300 for prints in the hand, 150 for posters on a wall.",
        }),
      ],
      outputs: [
        out("width", "Print width", "cm"),
        out("height", "Print height", "cm"),
        out("mp", "Photo resolution", "MP"),
      ],
      compute: (i) => {
        const [w, h, d] = [
          above(i, "width", "Width"),
          above(i, "height", "Height"),
          above(i, "dpi", "Print quality"),
        ];
        return {
          width: r((w / d) * 2.54, 1),
          height: r((h / d) * 2.54, 1),
          mp: r((w * h) / 1e6, 1),
        };
      },
    },
  ),
  tool(
    "Cameras",
    { category: "cameras", term: "sensor-size" },
    {
      id: "tech_star_exposure",
      slug: "star-photo-exposure",
      name: "Star photo exposure calculator",
      description:
        "Get the longest shutter time before stars turn into trails.",
      formula: {
        id: "tech-star-exposure",
        expression: "seconds = 500 ÷ (focal length × crop factor)",
        assumptions: [
          "A rule of thumb from the film era. High resolution sensors show trails sooner, so the 300 rule is stricter.",
        ],
      },
      fields: [
        SENSOR,
        num("focal", "Focal length in mm", 20, { min: 1, max: 5000 }),
      ],
      outputs: [
        out("rule500", "500 rule", "s"),
        out("rule300", "Stricter 300 rule", "s"),
      ],
      compute: (i) => {
        const f = above(i, "focal", "Focal length") * crop(sensor(i));
        return { rule500: r(500 / f, 1), rule300: r(300 / f, 1) };
      },
    },
  ),
  tool(
    "Cameras",
    { category: "cameras" },
    {
      id: "tech_video_bitrate",
      slug: "video-bitrate",
      name: "Video bitrate calculator",
      description:
        "Get a target bitrate from resolution, frame rate and quality, and the size of an hour.",
      formula: {
        id: "tech-video-bitrate",
        expression: "bitrate = width × height × fps × bits per pixel",
        assumptions: [
          "Bits per pixel depends on the codec and the scene. The values here are common starting points.",
        ],
      },
      fields: [
        { ...W, default: 3840 },
        { ...H, default: 2160 },
        num("fps", "Frames per second", 30, { min: 1, max: 1000 }),
        num("bpp", "Bits per pixel", 0.08, {
          min: 0.001,
          max: 50,
          step: 0.01,
          hint: "About 0.1 for H.264, 0.06 for H.265 and 0.05 for AV1 at good quality.",
        }),
      ],
      outputs: [
        out("mbps", "Bitrate", "Mbit/s"),
        out("hour", "One hour", "GB"),
      ],
      compute: (i) => {
        const m =
          (above(i, "width", "Width") *
            above(i, "height", "Height") *
            above(i, "fps", "Frame rate") *
            above(i, "bpp", "Bits per pixel")) /
          1e6;
        return { mbps: r(m, 1), hour: r((m * 3600) / 8000, 1) };
      },
    },
  ),

  tool(
    "Audio and input",
    { category: "mice", term: "dpi" },
    {
      id: "tech_mouse_turn",
      slug: "mouse-sensitivity",
      name: "Mouse sensitivity calculator",
      description:
        "Turn DPI and in-game sensitivity into the distance for a full turn, so you can match two games.",
      formula: {
        id: "tech-mouse-turn",
        expression: "cm per turn = 360 ÷ (DPI × sensitivity × yaw) × 2.54",
        variables: "Yaw is how many degrees one count turns at sensitivity 1.",
      },
      fields: [
        num("dpi", "Mouse DPI", 800, { min: 50, max: 100000 }),
        num("sens", "In-game sensitivity", 1.5, {
          min: 0.0001,
          max: 1000,
          step: 0.01,
        }),
        num("yaw", "Yaw in degrees per count", 0.022, {
          min: 0.00001,
          max: 10,
          step: 0.001,
          hint: "0.022 in games built on the Source engine. Look it up for other games.",
        }),
      ],
      outputs: [
        out("turn", "Distance for a full turn", "cm"),
        out("edpi", "Effective DPI"),
      ],
      compute: (i) => {
        const e = above(i, "dpi", "DPI") * above(i, "sens", "Sensitivity");
        return {
          turn: r((360 / (e * above(i, "yaw", "Yaw"))) * 2.54, 1),
          edpi: r(e, 1),
        };
      },
    },
  ),
  tool(
    "Audio and input",
    { category: "headphones", term: "impedance" },
    {
      id: "tech_headphone_power",
      slug: "headphone-power",
      name: "Headphone power calculator",
      description:
        "Find the power and voltage a pair of headphones needs to reach a loudness.",
      formula: {
        id: "tech-headphone-power",
        expression:
          "mW = 10^((target − sensitivity) ÷ 10), V = √(mW ÷ 1000 × impedance)",
        assumptions: ["Long listening above 85 dB can damage hearing."],
      },
      fields: [
        num("sensitivity", "Sensitivity in dB/mW", 98, { min: 50, max: 150 }),
        num("impedance", "Impedance in ohms", 80, { min: 1, max: 2000 }),
        num("target", "Peak loudness in dB", 105, { min: 40, max: 130 }),
      ],
      outputs: [
        out("mw", "Power", "mW"),
        out("volts", "Voltage", "V RMS"),
        out("ma", "Current", "mA"),
      ],
      compute: (i) => {
        const mw =
          10 **
          ((n(i, "target") - above(i, "sensitivity", "Sensitivity")) / 10);
        const v = Math.sqrt((mw / 1000) * above(i, "impedance", "Impedance"));
        return {
          mw: r(mw),
          volts: r(v, 3),
          ma: r((v / n(i, "impedance")) * 1000),
        };
      },
    },
  ),
  tool(
    "Audio and input",
    {},
    {
      id: "tech_audio_size",
      slug: "audio-file-size",
      name: "Audio file size calculator",
      description: "Work out the size and bitrate of uncompressed recordings.",
      formula: {
        id: "tech-audio-size",
        expression: "bitrate = sample rate × bits × channels",
      },
      fields: [
        num("khz", "Sample rate in kHz", 48, { min: 1, max: 1536, step: 0.1 }),
        pick("bits", "Bit depth", ["16", "24", "32"], "24"),
        num("channels", "Channels", 2, { min: 1, max: 256, step: 1 }),
        num("minutes", "Length in minutes", 60, { min: 0.01, max: 1e6 }),
      ],
      outputs: [out("kbps", "Bitrate", "kbit/s"), out("mb", "File size", "MB")],
      compute: (i) => {
        const k =
          above(i, "khz", "Sample rate") *
          Number(i.bits) *
          above(i, "channels", "Channels");
        return {
          kbps: r(k, 1),
          mb: r((k * above(i, "minutes", "Length") * 60) / 8000, 1),
        };
      },
    },
  ),

  tool(
    "Buying",
    {},
    {
      id: "tech_value",
      slug: "price-performance",
      name: "Price to performance calculator",
      description:
        "Compare two products by what each unit of performance costs.",
      formula: {
        id: "tech-value",
        expression: "price per point = price ÷ result",
        assumptions: [
          "Use the same test for both, such as the rendering medians on our product pages.",
        ],
      },
      fields: [
        num("priceA", "First price", 550, { max: 1e9 }),
        num("scoreA", "First result", 5000, { min: 0.0001 }),
        num("priceB", "Second price", 750, { max: 1e9 }),
        num("scoreB", "Second result", 7200, { min: 0.0001 }),
      ],
      outputs: [
        out("a", "First, price for 1% of the better result"),
        out("b", "Second, price for 1% of the better result"),
        words("better", "Better value"),
        out("faster", "Second is faster by", "%"),
      ],
      compute: (i) => {
        const [pa, sa, pb, sb] = [
          above(i, "priceA", "First price"),
          above(i, "scoreA", "First result"),
          above(i, "priceB", "Second price"),
          above(i, "scoreB", "Second result"),
        ];
        const top = Math.max(sa, sb) / 100;
        const [a, b] = [(pa / sa) * top, (pb / sb) * top];
        return {
          a: r(a),
          b: r(b),
          better:
            Math.abs(a - b) / a < 0.01
              ? "About the same"
              : a < b
                ? "The first"
                : "The second",
          faster: r((sb / sa - 1) * 100, 1),
        };
      },
    },
  ),
  tool(
    "Buying",
    {},
    {
      id: "tech_ownership",
      slug: "cost-of-ownership",
      name: "Cost of ownership calculator",
      description:
        "Add running costs and take off resale value to see what a device costs each year.",
      formula: {
        id: "tech-ownership",
        expression:
          "yearly cost = (price + repairs − resale) ÷ years + energy + subscriptions",
      },
      fields: [
        num("price", "Price", 900),
        num("repairs", "Repairs and accessories", 80),
        num("resale", "Resale value at the end", 200),
        num("years", "Years you keep it", 4, { min: 0.1, max: 50 }),
        num("energy", "Energy a year", 15),
        num("plans", "Subscriptions a year", 0),
      ],
      outputs: [
        cash("total", "Total cost"),
        cash("year", "Cost a year"),
        cash("month", "Cost a month"),
      ],
      compute: (i) => {
        const y = above(i, "years", "Years");
        const total =
          n(i, "price") +
          n(i, "repairs") -
          n(i, "resale") +
          (n(i, "energy") + n(i, "plans")) * y;
        return {
          total: r(total),
          year: r(total / y),
          month: r(total / y / 12),
        };
      },
    },
  ),
  tool(
    "Buying",
    { category: "storage", term: "ssd" },
    {
      id: "tech_price_per_tb",
      slug: "price-per-terabyte",
      name: "Price per terabyte calculator",
      description:
        "Compare drives of different sizes by the price of each terabyte.",
      formula: {
        id: "tech-price-per-tb",
        expression: "price per TB = price ÷ capacity in TB",
      },
      fields: [
        num("priceA", "First price", 70),
        num("sizeA", "First size in TB", 1, { min: 0.001, max: 1e5 }),
        num("priceB", "Second price", 120),
        num("sizeB", "Second size in TB", 2, { min: 0.001, max: 1e5 }),
      ],
      outputs: [cash("a", "First, per TB"), cash("b", "Second, per TB")],
      compute: (i) => ({
        a: r(n(i, "priceA") / above(i, "sizeA", "First size")),
        b: r(n(i, "priceB") / above(i, "sizeB", "Second size")),
      }),
    },
  ),
  tool(
    "Buying",
    { category: "printers", term: "laser-printer" },
    {
      id: "tech_print_cost",
      slug: "printing-cost",
      name: "Printing cost calculator",
      description: "Compare two printers over the pages you will really print.",
      formula: {
        id: "tech-print-cost",
        expression:
          "total = printer + pages × (cartridge price ÷ cartridge yield)",
        assumptions: [
          "Makers measure yield at about 5% coverage. Photos use far more.",
        ],
        source: "ISO/IEC 19752 and 24712 describe how yield is measured.",
      },
      fields: [
        num("printerA", "First printer price", 80),
        num("inkA", "First cartridge price", 25),
        num("yieldA", "First cartridge pages", 200, { min: 1 }),
        num("printerB", "Second printer price", 200),
        num("inkB", "Second cartridge price", 60),
        num("yieldB", "Second cartridge pages", 2000, { min: 1 }),
        num("pages", "Pages you will print", 3000, { min: 1 }),
      ],
      outputs: [
        cash("a", "First, total"),
        cash("b", "Second, total"),
        words("even", "Totals meet at"),
      ],
      compute: (i) => {
        const [ca, cb] = [
          n(i, "inkA") / above(i, "yieldA", "Pages"),
          n(i, "inkB") / above(i, "yieldB", "Pages"),
        ];
        const even = (n(i, "printerB") - n(i, "printerA")) / (ca - cb);
        return {
          a: r(n(i, "printerA") + ca * n(i, "pages")),
          b: r(n(i, "printerB") + cb * n(i, "pages")),
          even:
            Number.isFinite(even) && even > 0
              ? `${Math.ceil(even)} pages`
              : "They never meet",
        };
      },
    },
  ),
  tool(
    "Buying",
    { category: "storage" },
    {
      id: "tech_cloud_or_drive",
      slug: "cloud-or-own-storage",
      name: "Cloud or own storage calculator",
      description:
        "Find the month in which buying your own drives becomes cheaper than a cloud plan.",
      formula: {
        id: "tech-cloud-or-drive",
        expression: "months = hardware ÷ (cloud plan − own running cost)",
        assumptions: ["Your own storage also needs a backup somewhere else."],
      },
      fields: [
        num("hardware", "Drives and enclosure", 420),
        num("running", "Own power and upkeep a month", 4),
        num("cloud", "Cloud plan a month", 20),
        num("years", "Years to compare", 5, { min: 0.1, max: 50 }),
      ],
      outputs: [
        words("even", "Own storage is cheaper after"),
        cash("own", "Own storage, total"),
        cash("plan", "Cloud plan, total"),
      ],
      compute: (i) => {
        const [h, o, c, m] = [
          n(i, "hardware"),
          n(i, "running"),
          n(i, "cloud"),
          above(i, "years", "Years") * 12,
        ];
        return {
          even: c > o ? `${Math.ceil(h / (c - o))} months` : "It never is",
          own: r(h + o * m),
          plan: r(c * m),
        };
      },
    },
  ),
];
export const TECH_TOOL_GROUPS: TechToolGroup[] = [
  "Displays",
  "PC building",
  "Storage and network",
  "Power and batteries",
  "Cameras",
  "Audio and input",
  "Buying",
];
assertCalculatorSpecs(TECH_TOOLS);
export const techTool = (slug: string) =>
  TECH_TOOLS.find((t) => t.slug === slug);
