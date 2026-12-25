import {
  defineCalculator,
  type CalculatorField,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";
import { currencyField } from "./finance-shared.ts";

/*
 * Home planning estimates. Every price is typed by the user: the engine holds
 * no market rates. Lengths are metres or feet according to the units field and
 * outputs give both systems where a quantity is bought by volume or area.
 */
const FT = 0.3048;
const FT2 = FT * FT;
const YD3 = 0.764554857984;
const ESTIMATE =
  "This is an estimate from the values you enter, not a quote. Get written quotes before you commit money.";

const num = (
  key: string,
  label: string,
  value: number,
  more: { min?: number; max?: number; step?: number; hint?: string } = {},
): CalculatorField => ({
  key,
  label,
  kind: "number",
  default: value,
  min: 0,
  ...more,
});
const units: CalculatorField = {
  key: "units",
  label: "Units",
  kind: "select",
  default: "metric",
  options: ["metric", "imperial"],
  hint: "Metric uses metres and centimetres. Imperial uses feet and inches.",
};
const pick = (
  key: string,
  label: string,
  value: string,
  options: string[],
  hint?: string,
): CalculatorField => ({
  key,
  label,
  kind: "select",
  default: value,
  options,
  ...(hint ? { hint } : {}),
});
const n = (input: CalculatorInput, key: string) => Number(input[key]);
const above = (input: CalculatorInput, key: string, label: string) => {
  const v = n(input, key);
  if (!(v > 0)) throw new Error(`${label} must be greater than 0.`);
  return v;
};
const metric = (input: CalculatorInput) => input.units !== "imperial";
/** Metres from metres or feet. */
const long = (input: CalculatorInput, key: string, label: string) =>
  above(input, key, label) * (metric(input) ? 1 : FT);
/** Metres from centimetres or inches. */
const short = (input: CalculatorInput, key: string, label: string) =>
  above(input, key, label) * (metric(input) ? 0.01 : 0.0254);
const cents = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const round = (v: number, places = 3) => {
  const f = 10 ** places;
  return Math.round(v * f) / f;
};
/** Whole units, tolerating binary noise such as 12.000000000000002. */
const whole = (v: number) => Math.ceil(v - 1e-9);
const money = (key: string, label: string) => ({
  key,
  label,
  kind: "number" as const,
  format: "currency" as const,
});
const value = (key: string, label: string, unit?: string) => ({
  key,
  label,
  kind: "number" as const,
  ...(unit ? { unit } : {}),
});
const integer = (key: string, label: string) => ({
  key,
  label,
  kind: "integer" as const,
});
const lines = (key: string, label: string) => ({
  key,
  label,
  kind: "texts" as const,
});
const text = (key: string, label: string) => ({
  key,
  label,
  kind: "text" as const,
});
const cash = (input: CalculatorInput, v: number) =>
  `${input.currency} ${cents(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const homeSpecs: readonly CalculatorSpec[] = [
  defineCalculator({
    id: "house_construction_cost_calculator",
    name: "House Construction Cost Calculator",
    slug: "house-construction-cost",
    topic: "construction",
    description:
      "Estimate a house build from floor area and your own rate, with a stage breakdown, fees, tax and contingency.",
    keywords: [
      "house building cost",
      "construction budget",
      "cost per square metre",
      "cost per square foot",
    ],
    formula: {
      id: "home.construction_cost",
      expression:
        "build = area × rate; fees = build × fee%; contingency = (build + external works + fees) × contingency%; total = (build + external works + fees + contingency) × (1 + tax%)",
      variables:
        "Area and rate use the same area unit, m² or ft². The stage shares must add up to 100%.",
      assumptions: [
        "The rate per area is yours. Local builders or a quantity surveyor can give a current one.",
        "Land, finance, furniture and legal costs are not included.",
        "Default stage shares are editable starting points, not market data.",
        ESTIMATE,
      ],
    },
    fields: [
      units,
      num("floorArea", "Total floor area", 150, {
        max: 100000,
        hint: "All floors added together, in m² or ft².",
      }),
      num("rate", "Build rate per area unit", 1500, {
        max: 1e7,
        hint: "Your cost per m² or ft². Ask local builders for a current rate.",
      }),
      num("foundationShare", "Foundations share (%)", 12, { max: 100 }),
      num("structureShare", "Walls, floors and roof share (%)", 38, {
        max: 100,
      }),
      num("servicesShare", "Plumbing, electrical and heating share (%)", 18, {
        max: 100,
      }),
      num("finishesShare", "Finishes and fittings share (%)", 32, {
        max: 100,
      }),
      num("externalWorks", "External works", 10000, {
        max: 1e9,
        hint: "Driveway, drainage, fences and garden.",
      }),
      num("feePercent", "Design fees and permits (%)", 10, { max: 100 }),
      num("contingencyPercent", "Contingency (%)", 10, { max: 100 }),
      num("taxPercent", "Sales tax or VAT (%)", 0, { max: 100 }),
      currencyField(),
    ],
    outputs: [
      money("total", "Estimated total"),
      money("buildCost", "Building work"),
      money("fees", "Design fees and permits"),
      money("contingency", "Contingency"),
      money("tax", "Tax"),
      money("costPerArea", "Total per area unit"),
      lines("breakdown", "Breakdown"),
    ],
    example: {},
    compute: (input) => {
      const build =
        above(input, "floorArea", "Floor area") * above(input, "rate", "Rate");
      const stages = [
        ["Foundations", "foundationShare"],
        ["Walls, floors and roof", "structureShare"],
        ["Plumbing, electrical and heating", "servicesShare"],
        ["Finishes and fittings", "finishesShare"],
      ] as const;
      const shares = stages.reduce((sum, [, key]) => sum + n(input, key), 0);
      if (Math.abs(shares - 100) > 0.01)
        throw new Error(
          `The four stage shares add up to ${round(shares, 2)}%. They must add up to 100%.`,
        );
      const external = n(input, "externalWorks");
      const fees = (build * n(input, "feePercent")) / 100;
      const contingency =
        ((build + external + fees) * n(input, "contingencyPercent")) / 100;
      const before = build + external + fees + contingency;
      const tax = (before * n(input, "taxPercent")) / 100;
      const total = before + tax;
      return {
        total: cents(total),
        buildCost: cents(build),
        fees: cents(fees),
        contingency: cents(contingency),
        tax: cents(tax),
        costPerArea: cents(total / n(input, "floorArea")),
        breakdown: [
          ...stages.map(
            ([label, key]) =>
              `${label}: ${cash(input, (build * n(input, key)) / 100)}`,
          ),
          `External works: ${cash(input, external)}`,
          `Design fees and permits: ${cash(input, fees)}`,
          `Contingency: ${cash(input, contingency)}`,
          `Tax: ${cash(input, tax)}`,
        ],
      };
    },
  }),

  defineCalculator({
    id: "renovation_budget_calculator",
    name: "Renovation Budget Calculator",
    slug: "renovation-budget",
    topic: "construction",
    description:
      "Add up materials and labour for each renovation job, then include contingency and tax.",
    keywords: ["remodel budget", "home improvement cost", "kitchen budget"],
    formula: {
      id: "home.renovation_budget",
      expression:
        "subtotal = Σ (materials + labour); contingency = subtotal × contingency%; total = (subtotal + contingency) × (1 + tax%)",
      assumptions: [
        "All prices are the ones you enter.",
        "Older buildings often hide extra work, so allow a larger contingency.",
        ESTIMATE,
      ],
    },
    fields: [
      {
        key: "jobs",
        label: "Jobs",
        kind: "text",
        default:
          "Kitchen units | 4500 | 1200\nWorktop | 900 | 300\nFlooring | 800 | 450\nPainting | 180 | 600",
        rows: 6,
        hint: "One per line: job | materials | labour. Up to 100 lines.",
      },
      num("contingencyPercent", "Contingency (%)", 15, { max: 100 }),
      num("taxPercent", "Sales tax or VAT (%)", 0, { max: 100 }),
      num("available", "Money available", 12000, {
        max: 1e10,
        hint: "Use 0 to skip the comparison.",
      }),
      currencyField(),
    ],
    outputs: [
      money("total", "Total budget"),
      money("materials", "Materials"),
      money("labour", "Labour"),
      money("contingency", "Contingency"),
      money("tax", "Tax"),
      money("remaining", "Left after the project"),
      integer("jobCount", "Jobs"),
      lines("breakdown", "Cost by job"),
    ],
    example: {},
    compute: (input) => {
      const rows = String(input.jobs)
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (rows.length === 0) throw new Error("Add at least one job.");
      if (rows.length > 100) throw new Error("Enter up to 100 jobs.");
      const jobs = rows.map((line) => {
        const [name, m, l] = line.split("|").map((cell) => cell.trim());
        const [materials, labour] = [Number(m || 0), Number(l || 0)];
        if (
          !name ||
          !(materials >= 0) ||
          !(labour >= 0) ||
          materials > 1e10 ||
          labour > 1e10
        )
          throw new Error(
            `Check “${line.slice(0, 60)}”. Use “job | materials | labour”.`,
          );
        return { name: name.slice(0, 80), materials, labour };
      });
      const materials = jobs.reduce((sum, j) => sum + j.materials, 0);
      const labour = jobs.reduce((sum, j) => sum + j.labour, 0);
      const contingency =
        ((materials + labour) * n(input, "contingencyPercent")) / 100;
      const tax =
        ((materials + labour + contingency) * n(input, "taxPercent")) / 100;
      const total = materials + labour + contingency + tax;
      const available = n(input, "available");
      return {
        total: cents(total),
        materials: cents(materials),
        labour: cents(labour),
        contingency: cents(contingency),
        tax: cents(tax),
        remaining: available ? cents(available - total) : 0,
        jobCount: jobs.length,
        breakdown: jobs.map(
          (j) => `${j.name}: ${cash(input, j.materials + j.labour)}`,
        ),
      };
    },
  }),

  defineCalculator({
    id: "construction_contingency_calculator",
    name: "Construction Contingency Calculator",
    slug: "construction-contingency",
    topic: "construction",
    description:
      "Size a contingency fund from a percentage or from a list of priced risks, and see how much is left.",
    keywords: ["contingency budget", "risk allowance", "building reserve"],
    formula: {
      id: "home.contingency",
      expression:
        "percentage reserve = cost × %; risk reserve = Σ (probability × impact); suggested = larger of the two",
      assumptions: [
        "Expected value treats every listed risk as independent.",
        "The percentage is your choice. Older buildings and unclear ground usually need more.",
        ESTIMATE,
      ],
    },
    fields: [
      num("cost", "Project cost", 80000, { max: 1e10 }),
      num("percent", "Contingency (%)", 10, { max: 100 }),
      {
        key: "risks",
        label: "Known risks",
        kind: "text",
        default:
          "Hidden damp | 30 | 6000\nPoor ground | 10 | 15000\nLate delivery | 40 | 2000",
        rows: 5,
        hint: "One per line: risk | chance in % | cost if it happens.",
      },
      num("spent", "Contingency already spent", 0, { max: 1e10 }),
      currencyField(),
    ],
    outputs: [
      money("suggested", "Suggested contingency"),
      money("byPercent", "By percentage"),
      money("byRisk", "By listed risks"),
      money("worstCase", "If every listed risk happens"),
      money("remaining", "Contingency left"),
      money("budget", "Project budget with contingency"),
    ],
    example: {},
    compute: (input) => {
      const cost = above(input, "cost", "Project cost");
      const risks = String(input.risks)
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 100)
        .map((line) => {
          const [name, p, c] = line.split("|").map((cell) => cell.trim());
          const [chance, impact] = [Number(p), Number(c)];
          if (
            !name ||
            !(chance >= 0 && chance <= 100) ||
            !(impact >= 0 && impact <= 1e10)
          )
            throw new Error(
              `Check “${line.slice(0, 60)}”. Use “risk | chance in % | cost”.`,
            );
          return { chance, impact };
        });
      const byPercent = (cost * n(input, "percent")) / 100;
      const byRisk = risks.reduce((s, r) => s + (r.chance / 100) * r.impact, 0);
      const suggested = Math.max(byPercent, byRisk);
      return {
        suggested: cents(suggested),
        byPercent: cents(byPercent),
        byRisk: cents(byRisk),
        worstCase: cents(risks.reduce((s, r) => s + r.impact, 0)),
        remaining: cents(suggested - n(input, "spent")),
        budget: cents(cost + suggested),
      };
    },
  }),

  defineCalculator({
    id: "material_wastage_calculator",
    name: "Material Wastage Calculator",
    slug: "material-wastage",
    topic: "construction",
    description:
      "Work out how much material to order after waste, how many packs that is and what the waste costs.",
    keywords: ["waste allowance", "overage", "order quantity", "offcuts"],
    formula: {
      id: "home.material_wastage",
      expression:
        "order = net × (1 + waste%); packs = ceil(order / pack size); real waste = (packs × pack size − net) / net",
      assumptions: [
        "Net quantity, order and pack size share one unit, such as m², metres or pieces.",
        "Waste depends on the pattern, room shape and installer.",
        ESTIMATE,
      ],
    },
    fields: [
      num("net", "Net quantity", 24, {
        max: 1e9,
        hint: "Measured quantity before waste.",
      }),
      num("wastePercent", "Waste allowance (%)", 10, { max: 200 }),
      num("packSize", "Quantity in one pack", 2.2, { max: 1e6 }),
      num("packPrice", "Price per pack", 38, { max: 1e9 }),
      currencyField(),
    ],
    outputs: [
      integer("packs", "Packs to buy"),
      value("order", "Quantity with waste"),
      value("supplied", "Quantity supplied"),
      value("spare", "Spare after fitting"),
      money("cost", "Total cost"),
      money("wasteCost", "Cost of waste and spare"),
      { key: "realWaste", label: "Real overage", kind: "number", unit: "%" },
    ],
    example: {},
    compute: (input) => {
      const net = above(input, "net", "Net quantity");
      const pack = above(input, "packSize", "Pack size");
      const order = net * (1 + n(input, "wastePercent") / 100);
      const packs = whole(order / pack);
      const supplied = packs * pack;
      const price = n(input, "packPrice");
      return {
        packs,
        order: round(order),
        supplied: round(supplied),
        spare: round(supplied - net),
        cost: cents(packs * price),
        wasteCost: cents(((supplied - net) / pack) * price),
        realWaste: round(((supplied - net) / net) * 100, 1),
      };
    },
  }),

  defineCalculator({
    id: "moving_cost_calculator",
    name: "Moving Cost Calculator",
    slug: "moving-cost",
    topic: "everyday",
    description:
      "Compare hiring movers with moving yourself, using your own rates for time, distance, fuel and supplies.",
    keywords: ["moving expenses", "removal cost", "house move budget"],
    formula: {
      id: "home.moving_cost",
      expression:
        "movers = crew × hours × rate + distance × distance rate + supplies + extras; do it yourself = van days × day rate + distance × trips × 2 × fuel rate + supplies + extras",
      assumptions: [
        "Rates are the ones you enter. Movers may charge minimum hours or access fees.",
        "Each van trip is a return journey.",
        ESTIMATE,
      ],
    },
    fields: [
      num("distance", "Distance between homes", 30, {
        max: 50000,
        hint: "In km or miles. Use the same unit for the distance rates.",
      }),
      num("crew", "Movers", 3, { max: 20, step: 1 }),
      num("hours", "Hours", 6, { max: 200 }),
      num("crewRate", "Rate per mover per hour", 35, { max: 1e6 }),
      num("distanceRate", "Movers' rate per distance unit", 1.5, { max: 1e5 }),
      num("vanDays", "Van hire days", 1, { max: 30, step: 1 }),
      num("vanRate", "Van hire per day", 90, { max: 1e6 }),
      num("trips", "Van trips", 2, { max: 50, step: 1 }),
      num("fuelRate", "Fuel cost per distance unit", 0.2, { max: 1e4 }),
      num("supplies", "Boxes and supplies", 120, { max: 1e7 }),
      num("extras", "Cleaning, storage and insurance", 150, { max: 1e8 }),
      currencyField(),
    ],
    outputs: [
      money("movers", "With movers"),
      money("yourself", "Moving yourself"),
      money("difference", "Extra cost of movers"),
      text("cheaper", "Lower cost"),
    ],
    example: {},
    compute: (input) => {
      const shared = n(input, "supplies") + n(input, "extras");
      const distance = n(input, "distance");
      const movers =
        n(input, "crew") * n(input, "hours") * n(input, "crewRate") +
        distance * n(input, "distanceRate") +
        shared;
      const yourself =
        n(input, "vanDays") * n(input, "vanRate") +
        distance * n(input, "trips") * 2 * n(input, "fuelRate") +
        shared;
      return {
        movers: cents(movers),
        yourself: cents(yourself),
        difference: cents(movers - yourself),
        cheaper:
          cents(movers) === cents(yourself)
            ? "Same cost"
            : movers < yourself
              ? "Movers"
              : "Moving yourself",
      };
    },
  }),

  defineCalculator({
    id: "garden_soil_calculator",
    name: "Garden Soil Calculator",
    slug: "garden-soil",
    topic: "construction",
    description:
      "Find the topsoil, compost or mulch needed for a bed, with settling, bag counts and cost.",
    keywords: ["topsoil", "compost", "mulch", "raised bed soil"],
    formula: {
      id: "home.garden_soil",
      expression:
        "volume = area × depth × (1 + settling%); area = length × width, or π × (diameter / 2)² for a round bed",
      variables: "1 yd³ = 0.764554857984 m³",
      assumptions: [
        "The bed has straight sides and an even depth.",
        "Loose soil settles after watering. The allowance is yours to change.",
        ESTIMATE,
      ],
    },
    fields: [
      units,
      pick("shape", "Bed shape", "rectangle", ["rectangle", "circle"]),
      num("length", "Length or diameter", 4, {
        max: 10000,
        hint: "In metres or feet.",
      }),
      num("width", "Width", 1.2, {
        max: 10000,
        hint: "In metres or feet. Not used for a round bed.",
      }),
      num("depth", "Depth", 25, {
        max: 1000,
        hint: "In centimetres or inches.",
      }),
      num("beds", "Number of beds", 1, { min: 1, max: 1000, step: 1 }),
      num("settling", "Settling allowance (%)", 10, { max: 100 }),
      num("bagLitres", "Bag size (litres)", 50, { max: 5000 }),
      num("bagPrice", "Price per bag", 6, { max: 1e6 }),
      currencyField(),
    ],
    outputs: [
      value("volumeM3", "Soil volume", "m³"),
      value("volumeYd3", "Soil volume", "yd³"),
      value("litres", "Litres", "L"),
      integer("bags", "Bags"),
      money("cost", "Cost in bags"),
      value("areaM2", "Bed area", "m²"),
    ],
    example: {},
    compute: (input) => {
      const length = long(input, "length", "Length");
      const base =
        input.shape === "circle"
          ? Math.PI * (length / 2) ** 2
          : length * long(input, "width", "Width");
      const surface = base * n(input, "beds");
      const volume =
        surface *
        short(input, "depth", "Depth") *
        (1 + n(input, "settling") / 100);
      const bags = whole(
        (volume * 1000) / above(input, "bagLitres", "Bag size"),
      );
      return {
        volumeM3: round(volume),
        volumeYd3: round(volume / YD3),
        litres: round(volume * 1000, 1),
        bags,
        cost: cents(bags * n(input, "bagPrice")),
        areaM2: round(surface),
      };
    },
  }),

  defineCalculator({
    id: "plant_spacing_calculator",
    name: "Plant Spacing Calculator",
    slug: "plant-spacing",
    topic: "construction",
    description:
      "Count the plants that fit a bed in square or triangular rows from the spacing on the label.",
    keywords: ["plants per square metre", "planting distance", "ground cover"],
    formula: {
      id: "home.plant_spacing",
      expression:
        "square: rows = floor(W / s) + 1, plants per row = floor(L / s) + 1; triangular: rows are s × √3 / 2 apart and every second row is shifted by s / 2",
      variables:
        "L and W are the bed size after the edge gap; s is the spacing between plants",
      assumptions: [
        "Use the mature spread from the plant label or a trusted plant reference.",
        "Plants are placed on a regular grid inside a rectangular bed.",
      ],
    },
    fields: [
      units,
      pick("pattern", "Pattern", "triangular", ["square", "triangular"]),
      num("length", "Bed length", 3, {
        max: 1000,
        hint: "In metres or feet.",
      }),
      num("width", "Bed width", 1.5, {
        max: 1000,
        hint: "In metres or feet.",
      }),
      num("spacing", "Plant spacing", 30, {
        max: 2000,
        hint: "In centimetres or inches.",
      }),
      num("edge", "Gap to the edge", 15, {
        max: 2000,
        hint: "In centimetres or inches.",
      }),
      num("price", "Price per plant", 4, { max: 1e6 }),
      currencyField(),
    ],
    outputs: [
      integer("plants", "Plants"),
      integer("rows", "Rows"),
      integer("perRow", "Plants in a full row"),
      value("rowGapCm", "Gap between rows", "cm"),
      value("density", "Plants per m²"),
      money("cost", "Cost"),
    ],
    example: {},
    compute: (input) => {
      const s = short(input, "spacing", "Plant spacing");
      const edge = n(input, "edge") * (metric(input) ? 0.01 : 0.0254);
      const outer = [
        long(input, "length", "Bed length"),
        long(input, "width", "Bed width"),
      ] as const;
      const L = outer[0] - 2 * edge;
      const W = outer[1] - 2 * edge;
      if (L < 0 || W < 0)
        throw new Error("The edge gap is wider than the bed.");
      const fit = (size: number, gap: number) =>
        Math.floor(size / gap + 1e-9) + 1;
      const triangular = input.pattern === "triangular";
      const rowGap = triangular ? (s * Math.sqrt(3)) / 2 : s;
      const rows = fit(W, rowGap);
      const perRow = fit(L, s);
      const shifted = L >= s / 2 ? fit(L - s / 2, s) : 0;
      const plants = triangular
        ? Math.ceil(rows / 2) * perRow + Math.floor(rows / 2) * shifted
        : rows * perRow;
      return {
        plants,
        rows,
        perRow,
        rowGapCm: round(rowGap * 100, 1),
        density: round(plants / (outer[0] * outer[1]), 2),
        cost: cents(plants * n(input, "price")),
      };
    },
  }),

  defineCalculator({
    id: "room_dimensions_calculator",
    name: "Room Dimensions Calculator",
    slug: "room-dimensions",
    topic: "construction",
    description:
      "Get floor area, wall area, perimeter and volume for a room, less doors and windows, in metric and imperial.",
    keywords: ["room area", "wall area", "square footage", "room volume"],
    formula: {
      id: "home.room_dimensions",
      expression:
        "floor = L × W − cut-out; perimeter = 2(L + W); walls = perimeter × H − openings; volume = floor × H",
      variables: "An L-shaped room is a rectangle with one corner cut out",
      assumptions: [
        "A corner cut-out does not change the perimeter of the room.",
        "The ceiling is flat.",
      ],
    },
    fields: [
      units,
      num("length", "Length", 5, { max: 1000, hint: "In metres or feet." }),
      num("width", "Width", 4, { max: 1000, hint: "In metres or feet." }),
      num("height", "Ceiling height", 2.5, {
        max: 100,
        hint: "In metres or feet.",
      }),
      num("cutLength", "Corner cut-out length", 0, {
        max: 1000,
        hint: "For an L-shaped room. Use 0 for a rectangle.",
      }),
      num("cutWidth", "Corner cut-out width", 0, { max: 1000 }),
      num("openings", "Doors and windows area", 4, {
        max: 10000,
        hint: "Total area in m² or ft².",
      }),
    ],
    outputs: [
      value("floorM2", "Floor area", "m²"),
      value("floorFt2", "Floor area", "ft²"),
      value("wallM2", "Wall area", "m²"),
      value("wallFt2", "Wall area", "ft²"),
      value("perimeterM", "Perimeter", "m"),
      value("volumeM3", "Volume", "m³"),
      value("diagonalM", "Diagonal", "m"),
    ],
    example: {},
    compute: (input) => {
      const k = metric(input) ? 1 : FT;
      const L = long(input, "length", "Length");
      const W = long(input, "width", "Width");
      const H = long(input, "height", "Ceiling height");
      const [cl, cw] = [n(input, "cutLength") * k, n(input, "cutWidth") * k];
      if (cl >= L || cw >= W)
        throw new Error("The corner cut-out must be smaller than the room.");
      const floor = L * W - cl * cw;
      const perimeter = 2 * (L + W);
      const wall = perimeter * H - n(input, "openings") * k * k;
      if (wall < 0)
        throw new Error("Doors and windows are larger than the walls.");
      return {
        floorM2: round(floor),
        floorFt2: round(floor / FT2),
        wallM2: round(wall),
        wallFt2: round(wall / FT2),
        perimeterM: round(perimeter),
        volumeM3: round(floor * H),
        diagonalM: round(Math.hypot(L, W)),
      };
    },
  }),

  defineCalculator({
    id: "furniture_spacing_calculator",
    name: "Furniture Spacing Calculator",
    slug: "furniture-spacing",
    topic: "construction",
    description:
      "Check if a piece of furniture fits a room and leaves the walkway you want on each side.",
    keywords: ["furniture fit", "walkway clearance", "room layout"],
    formula: {
      id: "home.furniture_spacing",
      expression:
        "side gap = (room width − piece width) / 2 when centred, or room width − piece width against a wall",
      assumptions: [
        "The room is rectangular and the piece is parallel to the walls.",
        "The clearance is your target. Accessibility rules differ by country.",
      ],
    },
    fields: [
      units,
      num("roomLength", "Room length", 4.5, {
        max: 1000,
        hint: "In metres or feet.",
      }),
      num("roomWidth", "Room width", 3.6, {
        max: 1000,
        hint: "In metres or feet.",
      }),
      num("pieceLength", "Piece length", 180, {
        max: 10000,
        hint: "In centimetres or inches.",
      }),
      num("pieceWidth", "Piece width", 90, {
        max: 10000,
        hint: "In centimetres or inches.",
      }),
      num("clearance", "Walkway you want", 75, {
        max: 1000,
        hint: "In centimetres or inches.",
      }),
      pick("position", "Position", "centred", ["centred", "against a wall"]),
    ],
    outputs: [
      { key: "fits", label: "Fits with that walkway", kind: "boolean" },
      value("endGapCm", "Gap at the ends", "cm"),
      value("sideGapCm", "Gap at the side", "cm"),
      value("maxLengthCm", "Longest piece that fits", "cm"),
      value("maxWidthCm", "Widest piece that fits", "cm"),
      {
        key: "floorShare",
        label: "Floor covered",
        kind: "number",
        unit: "%",
      },
    ],
    example: {},
    compute: (input) => {
      const RL = long(input, "roomLength", "Room length");
      const RW = long(input, "roomWidth", "Room width");
      const PL = short(input, "pieceLength", "Piece length");
      const PW = short(input, "pieceWidth", "Piece width");
      const gap = n(input, "clearance") * (metric(input) ? 0.01 : 0.0254);
      if (PL > RL || PW > RW)
        throw new Error("The piece is larger than the room. Try turning it.");
      // Against a wall the back needs no walkway; the ends still do.
      const sides = input.position === "centred" ? 2 : 1;
      const end = (RL - PL) / 2;
      const side = (RW - PW) / sides;
      return {
        fits: end >= gap - 1e-9 && side >= gap - 1e-9,
        endGapCm: round(end * 100, 1),
        sideGapCm: round(side * 100, 1),
        maxLengthCm: round(Math.max(0, RL - 2 * gap) * 100, 1),
        maxWidthCm: round(Math.max(0, RW - sides * gap) * 100, 1),
        floorShare: round(((PL * PW) / (RL * RW)) * 100, 1),
      };
    },
  }),

  defineCalculator({
    id: "home_solar_system_calculator",
    name: "Home Solar System Calculator",
    slug: "home-solar-system",
    topic: "construction",
    description:
      "Size a rooftop solar system from your yearly electricity use, then estimate roof area, output and payback.",
    keywords: ["solar payback", "solar panel count", "rooftop solar"],
    formula: {
      id: "home.solar_system",
      expression:
        "size kW = yearly use × share / (sun hours × 365 × performance ratio); panels = ceil(size / panel power); payback = net cost / yearly saving",
      variables:
        "Sun hours are the average daily peak sun hours for your location and roof angle",
      assumptions: [
        "Output is the same every year. Panel ageing, shade and battery losses are not modelled.",
        "Self-used energy is valued at your tariff and the rest at the export rate.",
        "Have a licensed electrician or installer design and connect the system.",
        ESTIMATE,
      ],
      source:
        "Standard photovoltaic yield relation E = P × H × PR (IEC 61724 performance ratio)",
    },
    fields: [
      num("yearlyUse", "Electricity use per year (kWh)", 4000, { max: 1e7 }),
      num("share", "Share to cover (%)", 90, { min: 1, max: 200 }),
      num("sunHours", "Peak sun hours per day", 4, { max: 12 }),
      num("performance", "Performance ratio (%)", 78, {
        min: 1,
        max: 100,
        hint: "Losses from heat, wiring and inverter.",
      }),
      num("panelWatts", "Panel power (W)", 430, { max: 2000 }),
      num("panelArea", "Panel area (m²)", 1.95, { max: 10 }),
      num("costPerKw", "Installed cost per kW", 1400, { max: 1e7 }),
      num("incentive", "Grant or tax credit", 0, { max: 1e9 }),
      num("tariff", "Electricity price per kWh", 0.28, { max: 1e4 }),
      num("exportRate", "Export price per kWh", 0.06, { max: 1e4 }),
      num("selfUse", "Share you use yourself (%)", 40, { max: 100 }),
      currencyField(),
    ],
    outputs: [
      integer("panels", "Panels"),
      value("sizeKw", "System size", "kW"),
      value("roofM2", "Panel area", "m²"),
      value("output", "Output per year", "kWh"),
      money("cost", "Net cost"),
      money("saving", "Saving per year"),
      value("payback", "Simple payback", "years"),
    ],
    example: {},
    compute: (input) => {
      const perKw =
        above(input, "sunHours", "Sun hours") *
        365 *
        (above(input, "performance", "Performance ratio") / 100);
      const need =
        (above(input, "yearlyUse", "Yearly use") * n(input, "share")) /
        100 /
        perKw;
      const panel = above(input, "panelWatts", "Panel power") / 1000;
      const panels = whole(need / panel);
      const size = panels * panel;
      const output = size * perKw;
      const cost = Math.max(
        0,
        size * n(input, "costPerKw") - n(input, "incentive"),
      );
      const own = Math.min(
        (output * n(input, "selfUse")) / 100,
        n(input, "yearlyUse"),
      );
      const saving =
        own * n(input, "tariff") + (output - own) * n(input, "exportRate");
      if (!(saving > 0))
        throw new Error("Enter an electricity or export price above 0.");
      return {
        panels,
        sizeKw: round(size, 2),
        roofM2: round(panels * n(input, "panelArea"), 1),
        output: round(output, 0),
        cost: cents(cost),
        saving: cents(saving),
        payback: round(cost / saving, 1),
      };
    },
  }),

  defineCalculator({
    id: "roofing_materials_calculator",
    name: "Roofing Materials Calculator",
    slug: "roofing-materials",
    topic: "construction",
    description:
      "Estimate roof covering, underlay rolls, battens and cost from the footprint and pitch of a simple roof.",
    keywords: ["shingles", "roof tiles", "underlay", "roofing squares"],
    formula: {
      id: "home.roofing_materials",
      expression:
        "roof area = (length + 2 × overhang) × (width + 2 × overhang) / cos(pitch); units = ceil(area × (1 + waste%) × units per m²)",
      variables: "1 roofing square = 100 ft² = 9.290304 m²",
      assumptions: [
        "A plain gable, hip or single-slope roof with one pitch and no dormers.",
        "Measure from the ground or a plan. Leave work at height to a trained roofer.",
        ESTIMATE,
      ],
    },
    fields: [
      units,
      num("length", "Building length", 10, {
        max: 1000,
        hint: "In metres or feet.",
      }),
      num("width", "Building width", 8, {
        max: 1000,
        hint: "In metres or feet.",
      }),
      num("overhang", "Overhang", 0.4, {
        max: 10,
        hint: "In metres or feet, on every side.",
      }),
      num("pitch", "Pitch (degrees)", 30, { max: 75 }),
      num("perM2", "Tiles or shingles per m²", 10, {
        max: 1000,
        hint: "From the product data sheet.",
      }),
      num("wastePercent", "Waste allowance (%)", 10, { max: 100 }),
      num("rollM2", "Underlay roll covers (m²)", 45, { max: 1000 }),
      num("battenGap", "Batten spacing (cm)", 32, { max: 200 }),
      num("unitPrice", "Price per tile or shingle", 1.2, { max: 1e6 }),
      currencyField(),
    ],
    outputs: [
      value("roofM2", "Roof area", "m²"),
      value("squares", "Roofing squares"),
      integer("pieces", "Tiles or shingles"),
      integer("rolls", "Underlay rolls"),
      value("battenM", "Battens", "m"),
      money("cost", "Covering cost"),
    ],
    example: {},
    compute: (input) => {
      const over = n(input, "overhang") * (metric(input) ? 1 : FT);
      const flat =
        (long(input, "length", "Building length") + 2 * over) *
        (long(input, "width", "Building width") + 2 * over);
      const roof = flat / Math.cos((n(input, "pitch") * Math.PI) / 180);
      const covered = roof * (1 + n(input, "wastePercent") / 100);
      const pieces = whole(covered * above(input, "perM2", "Tiles per m²"));
      return {
        roofM2: round(roof, 2),
        squares: round(roof / (100 * FT2), 2),
        pieces,
        rolls: whole(covered / above(input, "rollM2", "Roll coverage")),
        battenM: round(
          covered / (above(input, "battenGap", "Batten spacing") / 100),
          1,
        ),
        cost: cents(pieces * n(input, "unitPrice")),
      };
    },
  }),
];
