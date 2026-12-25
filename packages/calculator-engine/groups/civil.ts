import {
  assertInteger,
  assertNonNegative,
  assertPositive,
  assertRange,
  defineCalculator,
  inputNumber,
  inputString,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";
import { degToRad, radToDeg } from "../core/math.ts";
import { MATERIAL_CONSTANTS } from "../constants.ts";
import { roundNumber } from "../index.ts";

/*
 * Construction and civil engineering calculators (Phase 6).
 *
 * All dimensions are SI (m, m², m³, mm, kg). Material quantities expose a
 * waste allowance and report the net and with-waste values. Every result is a
 * preliminary estimate and must be checked by a qualified engineer.
 */

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

const ENGINEER_ASSUMPTION =
  "Preliminary estimate only; verify with a licensed engineer and local building codes.";

/** Nominal cement density used for bag counts (kg/m³). */
const CEMENT_DENSITY_KG_M3 = 1440;
const CEMENT_BAG_KG = 50;
/** Nominal dry-volume factor for concrete (dry volume / wet volume). */
const CONCRETE_DRY_VOLUME_FACTOR = 1.54;
/** Nominal dry-volume factor for mortar and plaster. */
const MORTAR_DRY_VOLUME_FACTOR = 1.33;
const PLASTER_DRY_VOLUME_FACTOR = 1.33;
const GRAVEL_DENSITY_KG_M3 = 1600;
const ASPHALT_DENSITY_KG_M3 = 2300;
const STEEL_DENSITY_KG_M3 = MATERIAL_CONSTANTS.steelDensity;
const CONCRETE_DENSITY_KG_M3 = MATERIAL_CONSTANTS.concreteDensity;

function positive(input: CalculatorInput, key: string, label: string): number {
  return assertPositive(n(input, key), label);
}

function nonNegative(
  input: CalculatorInput,
  key: string,
  label: string,
): number {
  return assertNonNegative(n(input, key), label);
}

function positiveCount(
  input: CalculatorInput,
  key: string,
  label: string,
): number {
  const value = assertInteger(n(input, key), label);
  return assertPositive(value, label);
}

function checked(value: number, label: string): number {
  if (!Number.isFinite(value))
    throw new Error(`${label} is outside the representable range.`);
  return value;
}

function wasteFactor(input: CalculatorInput, key = "wastePercent"): number {
  return 1 + assertRange(n(input, key), 0, 100, "Waste allowance") / 100;
}

/** Round a count up while tolerating floating-point noise (16.000000000000004). */
function ceilCount(value: number): number {
  return Math.ceil(value - 1e-9);
}

/** Round a count down while tolerating floating-point noise (3.9999999999999996). */
function floorCount(value: number): number {
  return Math.floor(value + 1e-9);
}

function parseMixRatio(raw: string, parts: 2 | 3): number[] {
  const values = raw
    .split(/[:;,\s]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map(Number);
  if (values.length !== parts)
    throw new Error(
      `Enter ${parts} mix parts separated by colons, e.g. ${
        parts === 3 ? "1:2:3" : "1:4"
      }.`,
    );
  if (values.some((value) => !Number.isFinite(value) || value <= 0))
    throw new Error("Every mix part must be a positive number.");
  return values;
}

function mixVolumes(
  volumeM3: number,
  ratio: readonly number[],
  dryFactor: number,
) {
  const totalParts = ratio.reduce((total, part) => total + part, 0);
  const dryVolume = checked(volumeM3 * dryFactor, "Dry mix volume");
  return {
    dryVolume,
    parts: ratio.map((part) => (dryVolume * part) / totalParts),
  };
}

function beamGeometry(input: CalculatorInput) {
  const span = positive(input, "spanM", "Span");
  const load = positive(input, "loadKN", "Load");
  const modulus = positive(input, "elasticModulusGPa", "Elastic modulus");
  const inertia = positive(input, "momentOfInertia", "Second moment of area");
  const inertiaUnit = s(input, "inertiaUnit");
  if (inertiaUnit !== "cm4" && inertiaUnit !== "mm4")
    throw new Error("Inertia unit must be cm4 or mm4.");
  const inertiaM4 = inertia * (inertiaUnit === "cm4" ? 1e-8 : 1e-12);
  const loadType = s(input, "loadType");
  if (loadType !== "udl" && loadType !== "point")
    throw new Error("Load type must be udl or point.");
  const stiffness = checked(modulus * 1e9 * inertiaM4, "Flexural stiffness");
  return { span, load, loadType, stiffness };
}

export const civilSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "concrete_volume_calculator",
    name: "Concrete Volume Calculator",
    slug: "concrete-volume",
    topic: "construction",
    description:
      "Compute the volume, volume with waste allowance and approximate mass of a rectangular concrete pour.",
    keywords: ["concrete volume", "m3 of concrete", "pour volume"],
    formula: {
      id: "civil.concrete_volume",
      expression: "V = L × W × T; V_waste = V × (1 + waste / 100)",
      variables: "L = length, W = width, T = thickness (all in m)",
      assumptions: [
        "Volume is measured in place; formwork, reinforcement and embedded items are not deducted.",
        "Waste allowance is applied on top of the net volume.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard prism volume geometry",
    },
    fields: [
      {
        key: "lengthM",
        label: "Length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      { key: "widthM", label: "Width (m)", kind: "number", default: 4, min: 0 },
      {
        key: "thicknessM",
        label: "Thickness (m)",
        kind: "number",
        default: 0.2,
        min: 0,
        step: 0.01,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "volumeM3", label: "Concrete volume", kind: "number", unit: "m³" },
      {
        key: "volumeWithWasteM3",
        label: "Volume with waste",
        kind: "number",
        unit: "m³",
      },
      {
        key: "concreteMassKg",
        label: "Approximate concrete mass",
        kind: "number",
        unit: "kg",
      },
    ],
    example: { lengthM: 5, widthM: 4, thicknessM: 0.2, wastePercent: 5 },
    compute: (input) => {
      const length = positive(input, "lengthM", "Length");
      const width = positive(input, "widthM", "Width");
      const thickness = positive(input, "thicknessM", "Thickness");
      const factor = wasteFactor(input);
      const volume = checked(length * width * thickness, "Concrete volume");
      return {
        volumeM3: volume,
        volumeWithWasteM3: checked(volume * factor, "Volume with waste"),
        concreteMassKg: checked(
          volume * CONCRETE_DENSITY_KG_M3,
          "Concrete mass",
        ),
      };
    },
  }),

  defineCalculator({
    id: "concrete_slab_calculator",
    name: "Concrete Slab Calculator",
    slug: "concrete-slab",
    topic: "construction",
    description:
      "Estimate slab area, concrete volume, volume with waste and mass from length, width and slab thickness.",
    keywords: ["slab concrete", "concrete slab volume", "floor slab"],
    formula: {
      id: "civil.concrete_slab",
      expression: "V = L × W × (t / 1000)",
      variables:
        "L = slab length (m), W = slab width (m), t = slab thickness (mm)",
      assumptions: [
        "The slab is a flat rectangle of uniform thickness.",
        "Waste allowance is applied on top of the net volume.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard prism volume geometry",
    },
    fields: [
      {
        key: "lengthM",
        label: "Slab length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "widthM",
        label: "Slab width (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
      {
        key: "thicknessMm",
        label: "Slab thickness (mm)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "slabAreaM2", label: "Slab area", kind: "number", unit: "m²" },
      { key: "volumeM3", label: "Concrete volume", kind: "number", unit: "m³" },
      {
        key: "volumeWithWasteM3",
        label: "Volume with waste",
        kind: "number",
        unit: "m³",
      },
      {
        key: "concreteMassKg",
        label: "Approximate concrete mass",
        kind: "number",
        unit: "kg",
      },
    ],
    example: { lengthM: 5, widthM: 4, thicknessMm: 100, wastePercent: 5 },
    compute: (input) => {
      const length = positive(input, "lengthM", "Slab length");
      const width = positive(input, "widthM", "Slab width");
      const thickness = positive(input, "thicknessMm", "Slab thickness");
      const factor = wasteFactor(input);
      const area = checked(length * width, "Slab area");
      const volume = checked((area * thickness) / 1000, "Concrete volume");
      return {
        slabAreaM2: area,
        volumeM3: volume,
        volumeWithWasteM3: checked(volume * factor, "Volume with waste"),
        concreteMassKg: checked(
          volume * CONCRETE_DENSITY_KG_M3,
          "Concrete mass",
        ),
      };
    },
  }),

  defineCalculator({
    id: "concrete_column_calculator",
    name: "Concrete Column Calculator",
    slug: "concrete-column",
    topic: "construction",
    description:
      "Compute cross-section area and concrete volume for round or square columns over their full height.",
    keywords: ["column concrete", "round column volume", "square column"],
    formula: {
      id: "civil.concrete_column",
      expression: "A = π d² / 4 (round) or A = a² (square); V = A × h × count",
      variables: "d = diameter (m), a = side (m), h = height (m)",
      assumptions: [
        "Columns are prismatic over their full height and have no capitals.",
        "Reinforcement and formwork are not deducted.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard prism volume geometry",
    },
    fields: [
      {
        key: "shape",
        label: "Column shape",
        kind: "select",
        default: "round",
        options: ["round", "square"],
      },
      {
        key: "diameterM",
        label: "Diameter (m)",
        kind: "number",
        default: 0.3,
        min: 0,
        hint: "Used for round columns.",
      },
      {
        key: "sideM",
        label: "Side (m)",
        kind: "number",
        default: 0.3,
        min: 0,
        hint: "Used for square columns.",
      },
      {
        key: "heightM",
        label: "Column height (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "count",
        label: "Number of columns",
        kind: "number",
        default: 4,
        min: 1,
        step: 1,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "crossSectionAreaM2",
        label: "Cross-section area",
        kind: "number",
        unit: "m²",
      },
      { key: "volumeM3", label: "Concrete volume", kind: "number", unit: "m³" },
      {
        key: "volumeWithWasteM3",
        label: "Volume with waste",
        kind: "number",
        unit: "m³",
      },
      {
        key: "concreteMassKg",
        label: "Approximate concrete mass",
        kind: "number",
        unit: "kg",
      },
    ],
    example: {
      shape: "round",
      diameterM: 0.3,
      sideM: 0.3,
      heightM: 3,
      count: 4,
      wastePercent: 5,
    },
    compute: (input) => {
      const shape = s(input, "shape");
      const height = positive(input, "heightM", "Column height");
      const count = positiveCount(input, "count", "Column count");
      const area =
        shape === "round"
          ? (Math.PI * positive(input, "diameterM", "Column diameter") ** 2) / 4
          : positive(input, "sideM", "Column side") ** 2;
      const factor = wasteFactor(input);
      const volume = checked(area * height * count, "Column volume");
      return {
        crossSectionAreaM2: area,
        volumeM3: volume,
        volumeWithWasteM3: checked(volume * factor, "Volume with waste"),
        concreteMassKg: checked(
          volume * CONCRETE_DENSITY_KG_M3,
          "Concrete mass",
        ),
      };
    },
  }),

  defineCalculator({
    id: "concrete_footing_calculator",
    name: "Concrete Footing Calculator",
    slug: "concrete-footing",
    topic: "construction",
    description:
      "Estimate concrete for rectangular pad footings from length, width, depth and the number of footings.",
    keywords: ["footing concrete", "pad footing", "foundation volume"],
    formula: {
      id: "civil.concrete_footing",
      expression: "V = L × W × D × count",
      variables: "L = footing length, W = width, D = depth (all in m)",
      assumptions: [
        "Footings are rectangular pads of uniform depth.",
        "The count is the number of identical footings.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard prism volume geometry",
    },
    fields: [
      {
        key: "lengthM",
        label: "Footing length (m)",
        kind: "number",
        default: 1.8,
        min: 0,
      },
      {
        key: "widthM",
        label: "Footing width (m)",
        kind: "number",
        default: 1.2,
        min: 0,
      },
      {
        key: "depthM",
        label: "Footing depth (m)",
        kind: "number",
        default: 0.3,
        min: 0,
      },
      {
        key: "count",
        label: "Number of footings",
        kind: "number",
        default: 6,
        min: 1,
        step: 1,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "volumeM3", label: "Concrete volume", kind: "number", unit: "m³" },
      {
        key: "volumeWithWasteM3",
        label: "Volume with waste",
        kind: "number",
        unit: "m³",
      },
      {
        key: "concreteMassKg",
        label: "Approximate concrete mass",
        kind: "number",
        unit: "kg",
      },
    ],
    example: {
      lengthM: 1.8,
      widthM: 1.2,
      depthM: 0.3,
      count: 6,
      wastePercent: 5,
    },
    compute: (input) => {
      const length = positive(input, "lengthM", "Footing length");
      const width = positive(input, "widthM", "Footing width");
      const depth = positive(input, "depthM", "Footing depth");
      const count = positiveCount(input, "count", "Footing count");
      const factor = wasteFactor(input);
      const volume = checked(length * width * depth * count, "Footing volume");
      return {
        volumeM3: volume,
        volumeWithWasteM3: checked(volume * factor, "Volume with waste"),
        concreteMassKg: checked(
          volume * CONCRETE_DENSITY_KG_M3,
          "Concrete mass",
        ),
      };
    },
  }),

  defineCalculator({
    id: "concrete_beam_volume_calculator",
    name: "Concrete Beam Volume Calculator",
    slug: "concrete-beam-volume",
    topic: "construction",
    description:
      "Compute concrete volume for rectangular beams from section width, depth, length and beam count.",
    keywords: ["beam concrete", "concrete beam volume", "girder volume"],
    formula: {
      id: "civil.concrete_beam_volume",
      expression: "V = b × h × L × count",
      variables: "b = width (mm), h = depth (mm), L = length (m)",
      assumptions: [
        "The beam has a constant rectangular section.",
        "Reinforcement and embedded items are not deducted.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard prism volume geometry",
    },
    fields: [
      {
        key: "widthMm",
        label: "Beam width (mm)",
        kind: "number",
        default: 300,
        min: 0,
      },
      {
        key: "depthMm",
        label: "Beam depth (mm)",
        kind: "number",
        default: 600,
        min: 0,
      },
      {
        key: "lengthM",
        label: "Beam length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "count",
        label: "Number of beams",
        kind: "number",
        default: 2,
        min: 1,
        step: 1,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "crossSectionAreaM2",
        label: "Cross-section area",
        kind: "number",
        unit: "m²",
      },
      { key: "volumeM3", label: "Concrete volume", kind: "number", unit: "m³" },
      {
        key: "volumeWithWasteM3",
        label: "Volume with waste",
        kind: "number",
        unit: "m³",
      },
      {
        key: "concreteMassKg",
        label: "Approximate concrete mass",
        kind: "number",
        unit: "kg",
      },
    ],
    example: {
      widthMm: 300,
      depthMm: 600,
      lengthM: 5,
      count: 2,
      wastePercent: 5,
    },
    compute: (input) => {
      const width = positive(input, "widthMm", "Beam width");
      const depth = positive(input, "depthMm", "Beam depth");
      const length = positive(input, "lengthM", "Beam length");
      const count = positiveCount(input, "count", "Beam count");
      const factor = wasteFactor(input);
      const area = (width / 1000) * (depth / 1000);
      const volume = checked(area * length * count, "Beam volume");
      return {
        crossSectionAreaM2: area,
        volumeM3: volume,
        volumeWithWasteM3: checked(volume * factor, "Volume with waste"),
        concreteMassKg: checked(
          volume * CONCRETE_DENSITY_KG_M3,
          "Concrete mass",
        ),
      };
    },
  }),

  defineCalculator({
    id: "concrete_mix_quantity_estimator",
    name: "Concrete Mix Quantity Estimator",
    slug: "concrete-mix-quantity",
    topic: "construction",
    description:
      "Estimate cement, sand and aggregate volumes from concrete volume and a cement:sand:aggregate mix ratio.",
    keywords: ["concrete mix", "1:2:3", "cement sand aggregate"],
    formula: {
      id: "civil.concrete_mix",
      expression:
        "V_dry = V × 1.54; part volume = V_dry × part / Σparts; cement bags = ceil(cement kg / 50)",
      variables: "V = concrete volume (m³), parts = mix ratio such as 1:2:3",
      assumptions: [
        "Nominal dry-volume factor 1.54 and cement density 1440 kg/m³ are used.",
        "This is a nominal estimate; use the approved mix design for ordering.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "volumeM3",
        label: "Concrete volume (m³)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "mixRatio",
        label: "Mix ratio (cement:sand:aggregate)",
        kind: "text",
        default: "1:2:3",
        hint: "For example 1:2:3 or 1:1.5:3.",
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "dryVolumeM3",
        label: "Dry mix volume (with waste)",
        kind: "number",
        unit: "m³",
      },
      { key: "cementKg", label: "Cement", kind: "number", unit: "kg" },
      { key: "cementBags", label: "Cement bags (50 kg)", kind: "integer" },
      { key: "sandVolumeM3", label: "Sand", kind: "number", unit: "m³" },
      {
        key: "aggregateVolumeM3",
        label: "Aggregate",
        kind: "number",
        unit: "m³",
      },
    ],
    example: { volumeM3: 1, mixRatio: "1:2:3", wastePercent: 5 },
    compute: (input) => {
      const volume = positive(input, "volumeM3", "Concrete volume");
      const ratio = parseMixRatio(s(input, "mixRatio"), 3);
      const factor = wasteFactor(input);
      const { dryVolume, parts } = mixVolumes(
        volume * factor,
        ratio,
        CONCRETE_DRY_VOLUME_FACTOR,
      );
      const cementKg = checked(parts[0]! * CEMENT_DENSITY_KG_M3, "Cement mass");
      return {
        dryVolumeM3: dryVolume,
        cementKg,
        cementBags: ceilCount(cementKg / CEMENT_BAG_KG),
        sandVolumeM3: parts[1]!,
        aggregateVolumeM3: parts[2]!,
      };
    },
  }),

  defineCalculator({
    id: "cement_quantity_calculator",
    name: "Cement Quantity Calculator",
    slug: "cement-quantity",
    topic: "construction",
    description:
      "Find the cement volume, mass and 50 kg bag count for a concrete volume and mix ratio.",
    keywords: ["cement bags", "cement for concrete", "50 kg bag"],
    formula: {
      id: "civil.cement_quantity",
      expression:
        "V_cement = V × 1.54 × cementPart / Σparts; bags = ceil(V_cement × 1440 / 50)",
      variables: "V = concrete volume (m³), parts = mix ratio",
      assumptions: [
        "Nominal dry-volume factor 1.54 and cement density 1440 kg/m³.",
        "Bag count is rounded up to whole 50 kg bags.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "volumeM3",
        label: "Concrete volume (m³)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "mixRatio",
        label: "Mix ratio (cement:sand:aggregate)",
        kind: "text",
        default: "1:2:3",
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "cementVolumeM3",
        label: "Cement volume (net)",
        kind: "number",
        unit: "m³",
      },
      {
        key: "cementVolumeWithWasteM3",
        label: "Cement volume with waste",
        kind: "number",
        unit: "m³",
      },
      { key: "cementKg", label: "Cement", kind: "number", unit: "kg" },
      { key: "cementBags", label: "Cement bags (50 kg)", kind: "integer" },
    ],
    example: { volumeM3: 1, mixRatio: "1:2:3", wastePercent: 5 },
    compute: (input) => {
      const volume = positive(input, "volumeM3", "Concrete volume");
      const ratio = parseMixRatio(s(input, "mixRatio"), 3);
      const factor = wasteFactor(input);
      const totalParts = ratio.reduce((total, part) => total + part, 0);
      const dryNet = checked(
        volume * CONCRETE_DRY_VOLUME_FACTOR,
        "Dry mix volume",
      );
      const cementNet = (dryNet * ratio[0]!) / totalParts;
      const cementWithWaste = cementNet * factor;
      const cementKg = checked(
        cementWithWaste * CEMENT_DENSITY_KG_M3,
        "Cement mass",
      );
      return {
        cementVolumeM3: cementNet,
        cementVolumeWithWasteM3: cementWithWaste,
        cementKg,
        cementBags: ceilCount(cementKg / CEMENT_BAG_KG),
      };
    },
  }),

  defineCalculator({
    id: "sand_quantity_calculator",
    name: "Sand Quantity Calculator",
    slug: "sand-quantity",
    topic: "construction",
    description:
      "Estimate sand volume and mass for a concrete mix from the mix ratio and a bulk density.",
    keywords: ["sand for concrete", "sand volume", "sand kg"],
    formula: {
      id: "civil.sand_quantity",
      expression:
        "V_sand = V × 1.54 × sandPart / Σparts; mass = V_sand × bulk density",
      variables: "V = concrete volume (m³), parts = mix ratio",
      assumptions: [
        "Nominal dry-volume factor 1.54 is used.",
        "Bulk density is a supplier-dependent nominal value.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "volumeM3",
        label: "Concrete volume (m³)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "mixRatio",
        label: "Mix ratio (cement:sand:aggregate)",
        kind: "text",
        default: "1:2:3",
      },
      {
        key: "bulkDensityKgM3",
        label: "Sand bulk density (kg/m³)",
        kind: "number",
        default: 1600,
        min: 0,
        hint: "Typical dry bulk density; confirm with your supplier.",
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "sandVolumeM3",
        label: "Sand volume (net)",
        kind: "number",
        unit: "m³",
      },
      {
        key: "sandVolumeWithWasteM3",
        label: "Sand volume with waste",
        kind: "number",
        unit: "m³",
      },
      { key: "sandMassKg", label: "Sand mass", kind: "number", unit: "kg" },
    ],
    example: {
      volumeM3: 1,
      mixRatio: "1:2:3",
      bulkDensityKgM3: 1600,
      wastePercent: 5,
    },
    compute: (input) => {
      const volume = positive(input, "volumeM3", "Concrete volume");
      const ratio = parseMixRatio(s(input, "mixRatio"), 3);
      const density = positive(input, "bulkDensityKgM3", "Sand bulk density");
      const factor = wasteFactor(input);
      const totalParts = ratio.reduce((total, part) => total + part, 0);
      const dryNet = checked(
        volume * CONCRETE_DRY_VOLUME_FACTOR,
        "Dry mix volume",
      );
      const sandNet = (dryNet * ratio[1]!) / totalParts;
      const sandWithWaste = sandNet * factor;
      return {
        sandVolumeM3: sandNet,
        sandVolumeWithWasteM3: sandWithWaste,
        sandMassKg: checked(sandWithWaste * density, "Sand mass"),
      };
    },
  }),

  defineCalculator({
    id: "aggregate_quantity_calculator",
    name: "Aggregate Quantity Calculator",
    slug: "aggregate-quantity",
    topic: "construction",
    description:
      "Estimate coarse aggregate volume and mass for a concrete mix from the mix ratio and bulk density.",
    keywords: [
      "aggregate for concrete",
      "gravel in concrete",
      "coarse aggregate",
    ],
    formula: {
      id: "civil.aggregate_quantity",
      expression:
        "V_agg = V × 1.54 × aggregatePart / Σparts; mass = V_agg × bulk density",
      variables: "V = concrete volume (m³), parts = mix ratio",
      assumptions: [
        "Nominal dry-volume factor 1.54 is used.",
        "Bulk density is a supplier-dependent nominal value.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "volumeM3",
        label: "Concrete volume (m³)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "mixRatio",
        label: "Mix ratio (cement:sand:aggregate)",
        kind: "text",
        default: "1:2:3",
      },
      {
        key: "bulkDensityKgM3",
        label: "Aggregate bulk density (kg/m³)",
        kind: "number",
        default: 1500,
        min: 0,
        hint: "Typical loose bulk density; confirm with your supplier.",
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "aggregateVolumeM3",
        label: "Aggregate volume (net)",
        kind: "number",
        unit: "m³",
      },
      {
        key: "aggregateVolumeWithWasteM3",
        label: "Aggregate volume with waste",
        kind: "number",
        unit: "m³",
      },
      {
        key: "aggregateMassKg",
        label: "Aggregate mass",
        kind: "number",
        unit: "kg",
      },
    ],
    example: {
      volumeM3: 1,
      mixRatio: "1:2:3",
      bulkDensityKgM3: 1500,
      wastePercent: 5,
    },
    compute: (input) => {
      const volume = positive(input, "volumeM3", "Concrete volume");
      const ratio = parseMixRatio(s(input, "mixRatio"), 3);
      const density = positive(
        input,
        "bulkDensityKgM3",
        "Aggregate bulk density",
      );
      const factor = wasteFactor(input);
      const totalParts = ratio.reduce((total, part) => total + part, 0);
      const dryNet = checked(
        volume * CONCRETE_DRY_VOLUME_FACTOR,
        "Dry mix volume",
      );
      const aggregateNet = (dryNet * ratio[2]!) / totalParts;
      const aggregateWithWaste = aggregateNet * factor;
      return {
        aggregateVolumeM3: aggregateNet,
        aggregateVolumeWithWasteM3: aggregateWithWaste,
        aggregateMassKg: checked(
          aggregateWithWaste * density,
          "Aggregate mass",
        ),
      };
    },
  }),

  defineCalculator({
    id: "brick_quantity_calculator",
    name: "Brick Quantity Calculator",
    slug: "brick-quantity",
    topic: "construction",
    description:
      "Estimate bricks per square metre and total bricks for a wall from brick size and mortar joint.",
    keywords: ["bricks per m2", "how many bricks", "brick wall"],
    formula: {
      id: "civil.brick_quantity",
      expression:
        "bricks/m² = 1 / ((brick length + joint) × (brick height + joint)); count = wall area × bricks/m²",
      variables: "Dimensions in mm; wall area in m²",
      assumptions: [
        "The nominal module includes one mortar joint on each face direction.",
        "For a 190 × 90 mm brick face with a 10 mm joint the module is 200 × 100 mm, or 50 bricks/m².",
        "Waste allowance covers cutting and breakage.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "wallLengthM",
        label: "Wall length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "wallHeightM",
        label: "Wall height (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "brickLengthMm",
        label: "Brick length (mm)",
        kind: "number",
        default: 190,
        min: 0,
      },
      {
        key: "brickHeightMm",
        label: "Brick height (mm)",
        kind: "number",
        default: 90,
        min: 0,
      },
      {
        key: "mortarJointMm",
        label: "Mortar joint (mm)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "wallAreaM2", label: "Wall area", kind: "number", unit: "m²" },
      { key: "bricksPerSquareMeter", label: "Bricks per m²", kind: "number" },
      { key: "bricksNet", label: "Bricks (net)", kind: "integer" },
      { key: "bricksWithWaste", label: "Bricks with waste", kind: "integer" },
    ],
    example: {
      wallLengthM: 5,
      wallHeightM: 3,
      brickLengthMm: 190,
      brickHeightMm: 90,
      mortarJointMm: 10,
      wastePercent: 5,
    },
    compute: (input) => {
      const length = positive(input, "wallLengthM", "Wall length");
      const height = positive(input, "wallHeightM", "Wall height");
      const brickLength = positive(input, "brickLengthMm", "Brick length");
      const brickHeight = positive(input, "brickHeightMm", "Brick height");
      const joint = nonNegative(input, "mortarJointMm", "Mortar joint");
      const factor = wasteFactor(input);
      const wallArea = checked(length * height, "Wall area");
      const perM2 =
        1 / (((brickLength + joint) / 1000) * ((brickHeight + joint) / 1000));
      const net = wallArea * perM2;
      return {
        wallAreaM2: wallArea,
        bricksPerSquareMeter: roundNumber(perM2, 4),
        bricksNet: ceilCount(net),
        bricksWithWaste: ceilCount(net * factor),
      };
    },
  }),

  defineCalculator({
    id: "concrete_block_calculator",
    name: "Concrete Block Calculator",
    slug: "concrete-block",
    topic: "construction",
    description:
      "Estimate concrete blocks per square metre and total blocks for a wall from block size and joint.",
    keywords: ["concrete blocks", "block wall", "blocks per m2"],
    formula: {
      id: "civil.concrete_block",
      expression:
        "blocks/m² = 1 / ((block length + joint) × (block height + joint)); count = wall area × blocks/m²",
      variables: "Dimensions in mm; wall area in m²",
      assumptions: [
        "Blocks are laid with a uniform mortar joint on both face directions.",
        "Waste allowance covers cutting and breakage.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "wallLengthM",
        label: "Wall length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "wallHeightM",
        label: "Wall height (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "blockLengthMm",
        label: "Block length (mm)",
        kind: "number",
        default: 390,
        min: 0,
      },
      {
        key: "blockHeightMm",
        label: "Block height (mm)",
        kind: "number",
        default: 190,
        min: 0,
      },
      {
        key: "mortarJointMm",
        label: "Mortar joint (mm)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "wallAreaM2", label: "Wall area", kind: "number", unit: "m²" },
      { key: "blocksPerSquareMeter", label: "Blocks per m²", kind: "number" },
      { key: "blocksNet", label: "Blocks (net)", kind: "integer" },
      { key: "blocksWithWaste", label: "Blocks with waste", kind: "integer" },
    ],
    example: {
      wallLengthM: 5,
      wallHeightM: 3,
      blockLengthMm: 390,
      blockHeightMm: 190,
      mortarJointMm: 10,
      wastePercent: 5,
    },
    compute: (input) => {
      const length = positive(input, "wallLengthM", "Wall length");
      const height = positive(input, "wallHeightM", "Wall height");
      const blockLength = positive(input, "blockLengthMm", "Block length");
      const blockHeight = positive(input, "blockHeightMm", "Block height");
      const joint = nonNegative(input, "mortarJointMm", "Mortar joint");
      const factor = wasteFactor(input);
      const wallArea = checked(length * height, "Wall area");
      const perM2 =
        1 / (((blockLength + joint) / 1000) * ((blockHeight + joint) / 1000));
      const net = wallArea * perM2;
      return {
        wallAreaM2: wallArea,
        blocksPerSquareMeter: roundNumber(perM2, 4),
        blocksNet: ceilCount(net),
        blocksWithWaste: ceilCount(net * factor),
      };
    },
  }),

  defineCalculator({
    id: "mortar_quantity_calculator",
    name: "Mortar Quantity Calculator",
    slug: "mortar-quantity",
    topic: "construction",
    description:
      "Estimate wet and dry mortar volume for a brick wall by subtracting brick volume from wall volume.",
    keywords: ["mortar volume", "mortar for brickwork", "sand cement mortar"],
    formula: {
      id: "civil.mortar_quantity",
      expression:
        "V_mortar = V_wall − bricks × V_brick; V_dry = V_mortar × 1.33",
      variables: "Wall and brick dimensions in m (mm converted)",
      assumptions: [
        "Bricks are counted from their modular volume including joints.",
        "A 1.33 dry-volume factor is applied to the wet mortar volume.",
        "This estimates mortar only; it does not split cement and sand.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "wallLengthM",
        label: "Wall length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "wallHeightM",
        label: "Wall height (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "wallThicknessMm",
        label: "Wall thickness (mm)",
        kind: "number",
        default: 230,
        min: 0,
      },
      {
        key: "brickLengthMm",
        label: "Brick length (mm)",
        kind: "number",
        default: 190,
        min: 0,
      },
      {
        key: "brickWidthMm",
        label: "Brick width (mm)",
        kind: "number",
        default: 90,
        min: 0,
      },
      {
        key: "brickHeightMm",
        label: "Brick height (mm)",
        kind: "number",
        default: 90,
        min: 0,
      },
      {
        key: "mortarJointMm",
        label: "Mortar joint (mm)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "wallVolumeM3", label: "Wall volume", kind: "number", unit: "m³" },
      { key: "brickCount", label: "Bricks", kind: "integer" },
      {
        key: "mortarVolumeWetM3",
        label: "Wet mortar volume",
        kind: "number",
        unit: "m³",
      },
      {
        key: "mortarVolumeDryM3",
        label: "Dry mortar volume",
        kind: "number",
        unit: "m³",
      },
      {
        key: "mortarVolumeWithWasteM3",
        label: "Dry mortar with waste",
        kind: "number",
        unit: "m³",
      },
    ],
    example: {
      wallLengthM: 5,
      wallHeightM: 3,
      wallThicknessMm: 230,
      brickLengthMm: 190,
      brickWidthMm: 90,
      brickHeightMm: 90,
      mortarJointMm: 10,
      wastePercent: 5,
    },
    compute: (input) => {
      const length = positive(input, "wallLengthM", "Wall length");
      const height = positive(input, "wallHeightM", "Wall height");
      const thickness = positive(input, "wallThicknessMm", "Wall thickness");
      const brickLength = positive(input, "brickLengthMm", "Brick length");
      const brickWidth = positive(input, "brickWidthMm", "Brick width");
      const brickHeight = positive(input, "brickHeightMm", "Brick height");
      const joint = nonNegative(input, "mortarJointMm", "Mortar joint");
      const factor = wasteFactor(input);
      const wallVolume = checked(
        (length * height * thickness) / 1000,
        "Wall volume",
      );
      const modularVolume =
        ((brickLength + joint) / 1000) *
        ((brickWidth + joint) / 1000) *
        ((brickHeight + joint) / 1000);
      const brickExact = wallVolume / modularVolume;
      const brickVolume =
        brickExact *
        ((brickLength / 1000) * (brickWidth / 1000) * (brickHeight / 1000));
      const mortarWet = assertPositive(
        wallVolume - brickVolume,
        "Mortar volume",
      );
      const mortarDry = checked(
        mortarWet * MORTAR_DRY_VOLUME_FACTOR,
        "Dry mortar volume",
      );
      return {
        wallVolumeM3: wallVolume,
        brickCount: ceilCount(brickExact),
        mortarVolumeWetM3: mortarWet,
        mortarVolumeDryM3: mortarDry,
        mortarVolumeWithWasteM3: checked(
          mortarDry * factor,
          "Dry mortar with waste",
        ),
      };
    },
  }),

  defineCalculator({
    id: "plaster_quantity_calculator",
    name: "Plaster Quantity Calculator",
    slug: "plaster-quantity",
    topic: "construction",
    description:
      "Estimate plaster volume plus cement bags and sand for a given area, thickness and mix ratio.",
    keywords: ["plaster cement", "plaster sand", "12 mm plaster"],
    formula: {
      id: "civil.plaster_quantity",
      expression:
        "V_wet = A × t / 1000; V_dry = V_wet × 1.33 × (1 + waste / 100)",
      variables: "A = plaster area (m²), t = thickness (mm)",
      assumptions: [
        "Nominal dry-volume factor 1.33 and cement density 1440 kg/m³.",
        "The mix ratio is cement:sand, for example 1:4.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "areaM2",
        label: "Plaster area (m²)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "thicknessMm",
        label: "Plaster thickness (mm)",
        kind: "number",
        default: 12,
        min: 0,
      },
      {
        key: "mixRatio",
        label: "Mix ratio (cement:sand)",
        kind: "text",
        default: "1:4",
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 10,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "wetVolumeM3",
        label: "Wet plaster volume",
        kind: "number",
        unit: "m³",
      },
      {
        key: "dryVolumeM3",
        label: "Dry mix volume (with waste)",
        kind: "number",
        unit: "m³",
      },
      { key: "cementKg", label: "Cement", kind: "number", unit: "kg" },
      { key: "cementBags", label: "Cement bags (50 kg)", kind: "integer" },
      { key: "sandVolumeM3", label: "Sand", kind: "number", unit: "m³" },
    ],
    example: {
      areaM2: 100,
      thicknessMm: 12,
      mixRatio: "1:4",
      wastePercent: 10,
    },
    compute: (input) => {
      const area = positive(input, "areaM2", "Plaster area");
      const thickness = positive(input, "thicknessMm", "Plaster thickness");
      const ratio = parseMixRatio(s(input, "mixRatio"), 2);
      const factor = wasteFactor(input);
      const wetVolume = checked(
        (area * thickness) / 1000,
        "Wet plaster volume",
      );
      const dryVolume = checked(
        wetVolume * PLASTER_DRY_VOLUME_FACTOR * factor,
        "Dry plaster volume",
      );
      const totalParts = ratio[0]! + ratio[1]!;
      const cementVolume = (dryVolume * ratio[0]!) / totalParts;
      const sandVolume = (dryVolume * ratio[1]!) / totalParts;
      const cementKg = checked(
        cementVolume * CEMENT_DENSITY_KG_M3,
        "Cement mass",
      );
      return {
        wetVolumeM3: wetVolume,
        dryVolumeM3: dryVolume,
        cementKg,
        cementBags: ceilCount(cementKg / CEMENT_BAG_KG),
        sandVolumeM3: sandVolume,
      };
    },
  }),

  defineCalculator({
    id: "paint_coverage_calculator",
    name: "Paint Coverage Calculator",
    slug: "paint-coverage",
    topic: "construction",
    description:
      "Estimate paint litres per coat and in total, including a waste allowance and 5 L cans.",
    keywords: ["paint litres", "coverage per litre", "how much paint"],
    formula: {
      id: "civil.paint_coverage",
      expression:
        "litres per coat = area / coverage; total = litres per coat × coats × (1 + waste / 100)",
      variables: "area = painted area (m²), coverage = m² per litre",
      assumptions: [
        "Coverage is the manufacturer's figure for the surface and paint type.",
        "The number of coats is a whole number.",
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "areaM2",
        label: "Painting area (m²)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "coverageM2PerL",
        label: "Coverage (m² per litre)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "coats",
        label: "Number of coats",
        kind: "number",
        default: 2,
        min: 1,
        step: 1,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "litersPerCoat",
        label: "Paint per coat",
        kind: "number",
        unit: "L",
      },
      {
        key: "totalLiters",
        label: "Paint for all coats",
        kind: "number",
        unit: "L",
      },
      {
        key: "totalLitersWithWaste",
        label: "Paint with waste",
        kind: "number",
        unit: "L",
      },
      { key: "cans5L", label: "5 L cans", kind: "integer" },
    ],
    example: { areaM2: 100, coverageM2PerL: 10, coats: 2, wastePercent: 5 },
    compute: (input) => {
      const area = positive(input, "areaM2", "Painting area");
      const coverage = positive(input, "coverageM2PerL", "Coverage");
      const coats = positiveCount(input, "coats", "Number of coats");
      const factor = wasteFactor(input);
      const litersPerCoat = area / coverage;
      const totalLiters = litersPerCoat * coats;
      const withWaste = totalLiters * factor;
      return {
        litersPerCoat,
        totalLiters,
        totalLitersWithWaste: withWaste,
        cans5L: ceilCount(withWaste / 5),
      };
    },
  }),

  defineCalculator({
    id: "tile_quantity_calculator",
    name: "Tile Quantity Calculator",
    slug: "tile-quantity",
    topic: "construction",
    description:
      "Estimate tiles needed for an area from tile size, with a separate waste allowance.",
    keywords: ["tiles needed", "tile calculator", "tiles per m2"],
    formula: {
      id: "civil.tile_quantity",
      expression:
        "tiles = ceil(area / tile area); with waste = ceil(area × (1 + waste / 100) / tile area)",
      variables: "Tile dimensions in mm; area in m²",
      assumptions: [
        "Tiles are laid in a simple grid and cut pieces are covered by the waste allowance.",
        "Grout joints are ignored.",
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "areaM2",
        label: "Tiled area (m²)",
        kind: "number",
        default: 20,
        min: 0,
      },
      {
        key: "tileLengthMm",
        label: "Tile length (mm)",
        kind: "number",
        default: 600,
        min: 0,
      },
      {
        key: "tileWidthMm",
        label: "Tile width (mm)",
        kind: "number",
        default: 600,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 10,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "tileAreaM2", label: "Area per tile", kind: "number", unit: "m²" },
      { key: "tilesNet", label: "Tiles (net)", kind: "integer" },
      { key: "tilesWithWaste", label: "Tiles with waste", kind: "integer" },
    ],
    example: {
      areaM2: 20,
      tileLengthMm: 600,
      tileWidthMm: 600,
      wastePercent: 10,
    },
    compute: (input) => {
      const area = positive(input, "areaM2", "Tiled area");
      const tileLength = positive(input, "tileLengthMm", "Tile length");
      const tileWidth = positive(input, "tileWidthMm", "Tile width");
      const factor = wasteFactor(input);
      const tileArea = (tileLength / 1000) * (tileWidth / 1000);
      return {
        tileAreaM2: tileArea,
        tilesNet: ceilCount(area / tileArea),
        tilesWithWaste: ceilCount((area * factor) / tileArea),
      };
    },
  }),

  defineCalculator({
    id: "flooring_calculator",
    name: "Flooring Calculator",
    slug: "flooring",
    topic: "construction",
    description:
      "Compute floor area, perimeter for skirting and the area to buy with a waste allowance.",
    keywords: ["floor area", "laminate calculator", "wood flooring"],
    formula: {
      id: "civil.flooring",
      expression:
        "A = L × W; A_waste = A × (1 + waste / 100); perimeter = 2(L + W)",
      variables: "L = room length, W = room width (m)",
      assumptions: [
        "The room is a rectangle.",
        "The waste allowance covers cuts and offcuts.",
      ],
      source: "Standard area geometry",
    },
    fields: [
      {
        key: "roomLengthM",
        label: "Room length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "roomWidthM",
        label: "Room width (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 10,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "floorAreaM2", label: "Floor area", kind: "number", unit: "m²" },
      { key: "perimeterM", label: "Perimeter", kind: "number", unit: "m" },
      {
        key: "areaWithWasteM2",
        label: "Flooring to buy",
        kind: "number",
        unit: "m²",
      },
    ],
    example: { roomLengthM: 5, roomWidthM: 4, wastePercent: 10 },
    compute: (input) => {
      const length = positive(input, "roomLengthM", "Room length");
      const width = positive(input, "roomWidthM", "Room width");
      const factor = wasteFactor(input);
      const area = checked(length * width, "Floor area");
      return {
        floorAreaM2: area,
        perimeterM: 2 * (length + width),
        areaWithWasteM2: checked(area * factor, "Flooring to buy"),
      };
    },
  }),

  defineCalculator({
    id: "carpet_quantity_calculator",
    name: "Carpet Quantity Calculator",
    slug: "carpet-quantity",
    topic: "construction",
    description:
      "Estimate carpet strips, roll length and purchased area for a room from the roll width.",
    keywords: ["carpet needed", "carpet roll", "carpet area"],
    formula: {
      id: "civil.carpet_quantity",
      expression:
        "strips = ceil(room width / roll width); roll length = strips × room length × (1 + waste / 100)",
      variables: "Room and roll dimensions in m",
      assumptions: [
        "Strips run along the room length and are seamed side by side.",
        "Pattern matching is covered only by the waste allowance.",
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "roomLengthM",
        label: "Room length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "roomWidthM",
        label: "Room width (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
      {
        key: "rollWidthM",
        label: "Carpet roll width (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 10,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "roomAreaM2", label: "Room area", kind: "number", unit: "m²" },
      { key: "strips", label: "Carpet strips", kind: "integer" },
      {
        key: "rollLengthM",
        label: "Roll length to buy",
        kind: "number",
        unit: "m",
      },
      {
        key: "purchasedAreaM2",
        label: "Purchased carpet area",
        kind: "number",
        unit: "m²",
      },
    ],
    example: { roomLengthM: 5, roomWidthM: 4, rollWidthM: 4, wastePercent: 10 },
    compute: (input) => {
      const length = positive(input, "roomLengthM", "Room length");
      const width = positive(input, "roomWidthM", "Room width");
      const rollWidth = positive(input, "rollWidthM", "Roll width");
      const factor = wasteFactor(input);
      const strips = ceilCount(width / rollWidth);
      const rollLength = checked(
        strips * length * factor,
        "Carpet roll length",
      );
      return {
        roomAreaM2: checked(length * width, "Room area"),
        strips,
        rollLengthM: rollLength,
        purchasedAreaM2: checked(
          rollLength * rollWidth,
          "Purchased carpet area",
        ),
      };
    },
  }),

  defineCalculator({
    id: "wallpaper_calculator",
    name: "Wallpaper Calculator",
    slug: "wallpaper",
    topic: "construction",
    description:
      "Estimate wallpaper strips and rolls from wall size, openings, roll size and pattern repeat.",
    keywords: ["wallpaper rolls", "pattern repeat", "wallpaper needed"],
    formula: {
      id: "civil.wallpaper",
      expression:
        "strip length = wall height + pattern repeat; strips per roll = floor(roll length / strip length); rolls = ceil(strips / strips per roll × waste factor)",
      variables: "Wall and roll dimensions in m",
      assumptions: [
        "Openings are subtracted as area and converted back to an equivalent wall length.",
        "Pattern repeat is the matching allowance per strip.",
        "Waste allowance adds spare rolls for damaged strips.",
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "wallLengthM",
        label: "Wall length (m)",
        kind: "number",
        default: 6,
        min: 0,
      },
      {
        key: "wallHeightM",
        label: "Wall height (m)",
        kind: "number",
        default: 2.7,
        min: 0,
      },
      {
        key: "openingsAreaM2",
        label: "Doors and windows area (m²)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "rollWidthM",
        label: "Roll width (m)",
        kind: "number",
        default: 0.53,
        min: 0,
      },
      {
        key: "rollLengthM",
        label: "Roll length (m)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "patternRepeatM",
        label: "Pattern repeat (m)",
        kind: "number",
        default: 0.3,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "netWallAreaM2",
        label: "Net wall area",
        kind: "number",
        unit: "m²",
      },
      { key: "strips", label: "Strips needed", kind: "integer" },
      { key: "stripsPerRoll", label: "Strips per roll", kind: "integer" },
      { key: "rolls", label: "Rolls to buy", kind: "integer" },
      {
        key: "purchasedAreaM2",
        label: "Purchased wallpaper area",
        kind: "number",
        unit: "m²",
      },
    ],
    example: {
      wallLengthM: 6,
      wallHeightM: 2.7,
      openingsAreaM2: 3,
      rollWidthM: 0.53,
      rollLengthM: 10,
      patternRepeatM: 0.3,
      wastePercent: 5,
    },
    compute: (input) => {
      const wallLength = positive(input, "wallLengthM", "Wall length");
      const wallHeight = positive(input, "wallHeightM", "Wall height");
      const openings = nonNegative(
        input,
        "openingsAreaM2",
        "Doors and windows area",
      );
      const rollWidth = positive(input, "rollWidthM", "Roll width");
      const rollLength = positive(input, "rollLengthM", "Roll length");
      const patternRepeat = nonNegative(
        input,
        "patternRepeatM",
        "Pattern repeat",
      );
      const factor = wasteFactor(input);
      const grossArea = checked(wallLength * wallHeight, "Wall area");
      if (openings >= grossArea)
        throw new Error("Openings area must be smaller than the wall area.");
      const netArea = grossArea - openings;
      const stripLength = wallHeight + patternRepeat;
      const stripsPerRoll = floorCount(rollLength / stripLength);
      if (stripsPerRoll < 1)
        throw new Error(
          "One strip is longer than the roll; reduce the wall height or pattern repeat, or use a longer roll.",
        );
      const strips = ceilCount(netArea / wallHeight / rollWidth);
      const rolls = ceilCount((strips / stripsPerRoll) * factor);
      return {
        netWallAreaM2: netArea,
        strips,
        stripsPerRoll,
        rolls,
        purchasedAreaM2: checked(
          rolls * rollWidth * rollLength,
          "Purchased wallpaper area",
        ),
      };
    },
  }),

  defineCalculator({
    id: "roofing_area_calculator",
    name: "Roofing Area Calculator",
    slug: "roofing-area",
    topic: "construction",
    description:
      "Convert a roof plan area to sloped roof area using the pitch, with overhang and waste allowance.",
    keywords: ["roof area", "sloped roof", "roofing squares"],
    formula: {
      id: "civil.roofing_area",
      expression:
        "A_roof = A_plan / cos(pitch); A_plan = (L + 2 × overhang) × (W + 2 × overhang)",
      variables: "L, W = building plan dimensions (m); pitch in degrees",
      assumptions: [
        "The pitch is measured from horizontal and is constant over the roof.",
        "The plan area includes the overhang on all sides.",
        "Hips, valleys and dormers are not modelled; the waste allowance covers them.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard trigonometric roof geometry",
    },
    fields: [
      {
        key: "buildingLengthM",
        label: "Building length (m)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "buildingWidthM",
        label: "Building width (m)",
        kind: "number",
        default: 8,
        min: 0,
      },
      {
        key: "pitchDegrees",
        label: "Roof pitch (°)",
        kind: "number",
        default: 30,
        min: 0,
        max: 75,
      },
      {
        key: "overhangM",
        label: "Overhang (m)",
        kind: "number",
        default: 0.3,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 10,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "planAreaM2", label: "Plan area", kind: "number", unit: "m²" },
      {
        key: "roofAreaM2",
        label: "Sloped roof area",
        kind: "number",
        unit: "m²",
      },
      {
        key: "roofAreaWithWasteM2",
        label: "Roof area with waste",
        kind: "number",
        unit: "m²",
      },
      { key: "slopeFactor", label: "Slope factor", kind: "number" },
    ],
    example: {
      buildingLengthM: 10,
      buildingWidthM: 8,
      pitchDegrees: 30,
      overhangM: 0.3,
      wastePercent: 10,
    },
    compute: (input) => {
      const length = positive(input, "buildingLengthM", "Building length");
      const width = positive(input, "buildingWidthM", "Building width");
      const pitch = assertRange(n(input, "pitchDegrees"), 0, 75, "Roof pitch");
      const overhang = nonNegative(input, "overhangM", "Overhang");
      const factor = wasteFactor(input);
      const slopeFactor = 1 / Math.cos(degToRad(pitch));
      const planArea = checked(
        (length + 2 * overhang) * (width + 2 * overhang),
        "Plan area",
      );
      const roofArea = checked(planArea * slopeFactor, "Roof area");
      return {
        planAreaM2: planArea,
        roofAreaM2: roofArea,
        roofAreaWithWasteM2: checked(roofArea * factor, "Roof area with waste"),
        slopeFactor,
      };
    },
  }),

  defineCalculator({
    id: "roof_pitch_calculator",
    name: "Roof Pitch Calculator",
    slug: "roof-pitch",
    topic: "construction",
    description:
      "Convert roof rise and run into angle, x:12 ratio, slope percentage and rafter factor.",
    keywords: ["roof pitch", "rise over run", "6/12 pitch"],
    formula: {
      id: "civil.roof_pitch",
      expression:
        "angle = atan(rise / run); ratio = rise / run × 12; percent = rise / run × 100",
      variables:
        "rise, run = vertical and horizontal dimensions in the same unit",
      assumptions: ["Rise and run are measured over the same horizontal span."],
      source: "Standard trigonometric slope definitions",
    },
    fields: [
      { key: "riseM", label: "Rise (m)", kind: "number", default: 3, min: 0 },
      { key: "runM", label: "Run (m)", kind: "number", default: 6, min: 0 },
    ],
    outputs: [
      { key: "angleDegrees", label: "Pitch angle", kind: "number", unit: "°" },
      { key: "ratio12", label: "Pitch ratio", kind: "text" },
      { key: "slopePercent", label: "Slope", kind: "number", unit: "%" },
      { key: "slopeFactor", label: "Rafter length factor", kind: "number" },
    ],
    example: { riseM: 3, runM: 6 },
    compute: (input) => {
      const rise = positive(input, "riseM", "Rise");
      const run = positive(input, "runM", "Run");
      const slope = rise / run;
      return {
        angleDegrees: radToDeg(Math.atan(slope)),
        ratio12: `${roundNumber(slope * 12, 2)}:12`,
        slopePercent: slope * 100,
        slopeFactor: Math.hypot(rise, run) / run,
      };
    },
  }),

  defineCalculator({
    id: "stair_geometry_calculator",
    name: "Stair Geometry Calculator",
    slug: "stair-geometry",
    topic: "construction",
    description:
      "Lay out a straight stair: risers, actual riser height, Blondel tread, run and stringer length.",
    keywords: ["stair calculator", "riser tread", "blondel", "stringer length"],
    formula: {
      id: "civil.stair_geometry",
      expression:
        "risers = ceil(total rise / desired riser); tread = 630 mm − 2 × riser; run = (risers − 1) × tread",
      variables: "total rise and desired riser in m",
      assumptions: [
        "Blondel's rule 2R + T ≈ 630 mm sets the tread depth.",
        "The top floor level is the last riser, so there are risers − 1 treads.",
        "The stair is straight with no landing; a landing changes the run.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Blondel's rule (2R + T ≈ 630 mm)",
    },
    fields: [
      {
        key: "totalRiseM",
        label: "Total rise (m)",
        kind: "number",
        default: 2.8,
        min: 0,
      },
      {
        key: "desiredRiserM",
        label: "Desired riser height (m)",
        kind: "number",
        default: 0.175,
        min: 0,
        step: 0.005,
      },
    ],
    outputs: [
      { key: "riserCount", label: "Number of risers", kind: "integer" },
      {
        key: "actualRiserMm",
        label: "Actual riser height",
        kind: "number",
        unit: "mm",
      },
      { key: "treadDepthMm", label: "Tread depth", kind: "number", unit: "mm" },
      { key: "runM", label: "Total run", kind: "number", unit: "m" },
      {
        key: "stringerLengthM",
        label: "Stringer length",
        kind: "number",
        unit: "m",
      },
    ],
    example: { totalRiseM: 2.8, desiredRiserM: 0.175 },
    compute: (input) => {
      const totalRise = positive(input, "totalRiseM", "Total rise");
      const desiredRiser = positive(
        input,
        "desiredRiserM",
        "Desired riser height",
      );
      const risers = ceilCount(totalRise / desiredRiser);
      const actualRiser = totalRise / risers;
      const treadMm = 630 - actualRiser * 2000;
      if (!(treadMm > 0))
        throw new Error(
          "The riser height is too large for a positive tread depth under Blondel's rule.",
        );
      const run = ((risers - 1) * treadMm) / 1000;
      return {
        riserCount: risers,
        actualRiserMm: actualRiser * 1000,
        treadDepthMm: treadMm,
        runM: run,
        stringerLengthM: Math.hypot(totalRise, run),
      };
    },
  }),

  defineCalculator({
    id: "excavation_volume_calculator",
    name: "Excavation Volume Calculator",
    slug: "excavation-volume",
    topic: "construction",
    description:
      "Compute trench or pit excavation volume and the loose volume after soil swell.",
    keywords: ["excavation volume", "trench volume", "soil swell"],
    formula: {
      id: "civil.excavation_volume",
      expression: "V_bank = L × W × D; V_loose = V_bank × (1 + swell / 100)",
      variables: "L = length, W = width, D = depth (m)",
      assumptions: [
        "The excavation is a rectangular prism with vertical sides.",
        "Swell (bulking) is the increase in volume when soil is excavated.",
      ],
      source: "Standard prism volume geometry",
    },
    fields: [
      {
        key: "lengthM",
        label: "Length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      { key: "widthM", label: "Width (m)", kind: "number", default: 3, min: 0 },
      {
        key: "depthM",
        label: "Depth (m)",
        kind: "number",
        default: 1.5,
        min: 0,
      },
      {
        key: "swellPercent",
        label: "Soil swell (%)",
        kind: "number",
        default: 25,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "surfaceAreaM2",
        label: "Surface area",
        kind: "number",
        unit: "m²",
      },
      {
        key: "bankVolumeM3",
        label: "Excavation volume (in situ)",
        kind: "number",
        unit: "m³",
      },
      {
        key: "looseVolumeM3",
        label: "Loose volume after swell",
        kind: "number",
        unit: "m³",
      },
    ],
    example: { lengthM: 5, widthM: 3, depthM: 1.5, swellPercent: 25 },
    compute: (input) => {
      const length = positive(input, "lengthM", "Length");
      const width = positive(input, "widthM", "Width");
      const depth = positive(input, "depthM", "Depth");
      const swell = assertRange(n(input, "swellPercent"), 0, 100, "Soil swell");
      const bankVolume = checked(length * width * depth, "Excavation volume");
      return {
        surfaceAreaM2: checked(length * width, "Surface area"),
        bankVolumeM3: bankVolume,
        looseVolumeM3: checked(bankVolume * (1 + swell / 100), "Loose volume"),
      };
    },
  }),

  defineCalculator({
    id: "backfill_volume_calculator",
    name: "Backfill Volume Calculator",
    slug: "backfill-volume",
    topic: "construction",
    description:
      "Subtract a structure volume from an excavation to find backfill volume, with waste allowance.",
    keywords: ["backfill", "excavation minus foundation", "fill volume"],
    formula: {
      id: "civil.backfill_volume",
      expression:
        "V_backfill = L × W × D − V_structure; V_waste = V_backfill × (1 + waste / 100)",
      variables:
        "L, W, D = excavation dimensions; V_structure = displaced volume",
      assumptions: [
        "The structure occupies a known volume inside the excavation.",
        "Compaction losses are covered by the waste allowance.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard prism volume geometry",
    },
    fields: [
      {
        key: "lengthM",
        label: "Excavation length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "widthM",
        label: "Excavation width (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "depthM",
        label: "Excavation depth (m)",
        kind: "number",
        default: 1.5,
        min: 0,
      },
      {
        key: "structureVolumeM3",
        label: "Structure volume (m³)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "excavationVolumeM3",
        label: "Excavation volume",
        kind: "number",
        unit: "m³",
      },
      {
        key: "backfillVolumeM3",
        label: "Backfill volume",
        kind: "number",
        unit: "m³",
      },
      {
        key: "backfillWithWasteM3",
        label: "Backfill with waste",
        kind: "number",
        unit: "m³",
      },
    ],
    example: {
      lengthM: 5,
      widthM: 3,
      depthM: 1.5,
      structureVolumeM3: 10,
      wastePercent: 5,
    },
    compute: (input) => {
      const length = positive(input, "lengthM", "Excavation length");
      const width = positive(input, "widthM", "Excavation width");
      const depth = positive(input, "depthM", "Excavation depth");
      const structure = nonNegative(
        input,
        "structureVolumeM3",
        "Structure volume",
      );
      const factor = wasteFactor(input);
      const excavation = checked(length * width * depth, "Excavation volume");
      if (structure > excavation + 1e-9)
        throw new Error(
          "Structure volume must not exceed the excavation volume.",
        );
      const backfill = Math.max(0, excavation - structure);
      return {
        excavationVolumeM3: excavation,
        backfillVolumeM3: backfill,
        backfillWithWasteM3: checked(backfill * factor, "Backfill with waste"),
      };
    },
  }),

  defineCalculator({
    id: "gravel_quantity_calculator",
    name: "Gravel Quantity Calculator",
    slug: "gravel-quantity",
    topic: "construction",
    description:
      "Estimate gravel volume, mass and tonnes for a layer from area dimensions and depth.",
    keywords: ["gravel calculator", "gravel tonnes", "driveway gravel"],
    formula: {
      id: "civil.gravel_quantity",
      expression: "V = L × W × (d / 1000); mass = V × 1600 kg/m³",
      variables: "L, W = area dimensions (m), d = layer depth (mm)",
      assumptions: [
        "A nominal bulk density of 1600 kg/m³ is used for loose gravel.",
        "The layer has a uniform compacted thickness.",
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "lengthM",
        label: "Length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      { key: "widthM", label: "Width (m)", kind: "number", default: 4, min: 0 },
      {
        key: "depthMm",
        label: "Layer depth (mm)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "volumeM3", label: "Gravel volume", kind: "number", unit: "m³" },
      {
        key: "volumeWithWasteM3",
        label: "Volume with waste",
        kind: "number",
        unit: "m³",
      },
      { key: "massKg", label: "Gravel mass", kind: "number", unit: "kg" },
      { key: "massTonnes", label: "Gravel mass", kind: "number", unit: "t" },
      {
        key: "massTonnesWithWaste",
        label: "Mass with waste",
        kind: "number",
        unit: "t",
      },
    ],
    example: { lengthM: 5, widthM: 4, depthMm: 100, wastePercent: 5 },
    compute: (input) => {
      const length = positive(input, "lengthM", "Length");
      const width = positive(input, "widthM", "Width");
      const depth = positive(input, "depthMm", "Layer depth");
      const factor = wasteFactor(input);
      const volume = checked((length * width * depth) / 1000, "Gravel volume");
      const mass = checked(volume * GRAVEL_DENSITY_KG_M3, "Gravel mass");
      return {
        volumeM3: volume,
        volumeWithWasteM3: checked(volume * factor, "Volume with waste"),
        massKg: mass,
        massTonnes: mass / 1000,
        massTonnesWithWaste: (mass * factor) / 1000,
      };
    },
  }),

  defineCalculator({
    id: "asphalt_quantity_calculator",
    name: "Asphalt Quantity Calculator",
    slug: "asphalt-quantity",
    topic: "construction",
    description:
      "Estimate asphalt volume, mass and tonnes for a paved layer from area dimensions and depth.",
    keywords: ["asphalt calculator", "hot mix asphalt", "asphalt tonnes"],
    formula: {
      id: "civil.asphalt_quantity",
      expression: "V = L × W × (d / 1000); mass = V × 2300 kg/m³",
      variables: "L, W = area dimensions (m), d = layer depth (mm)",
      assumptions: [
        "A nominal compacted density of 2300 kg/m³ is used for asphalt.",
        "The layer has a uniform compacted thickness.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "lengthM",
        label: "Length (m)",
        kind: "number",
        default: 10,
        min: 0,
      },
      { key: "widthM", label: "Width (m)", kind: "number", default: 4, min: 0 },
      {
        key: "depthMm",
        label: "Layer depth (mm)",
        kind: "number",
        default: 50,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "volumeM3", label: "Asphalt volume", kind: "number", unit: "m³" },
      {
        key: "volumeWithWasteM3",
        label: "Volume with waste",
        kind: "number",
        unit: "m³",
      },
      { key: "massKg", label: "Asphalt mass", kind: "number", unit: "kg" },
      { key: "massTonnes", label: "Asphalt mass", kind: "number", unit: "t" },
      {
        key: "massTonnesWithWaste",
        label: "Mass with waste",
        kind: "number",
        unit: "t",
      },
    ],
    example: { lengthM: 10, widthM: 4, depthMm: 50, wastePercent: 5 },
    compute: (input) => {
      const length = positive(input, "lengthM", "Length");
      const width = positive(input, "widthM", "Width");
      const depth = positive(input, "depthMm", "Layer depth");
      const factor = wasteFactor(input);
      const volume = checked((length * width * depth) / 1000, "Asphalt volume");
      const mass = checked(volume * ASPHALT_DENSITY_KG_M3, "Asphalt mass");
      return {
        volumeM3: volume,
        volumeWithWasteM3: checked(volume * factor, "Volume with waste"),
        massKg: mass,
        massTonnes: mass / 1000,
        massTonnesWithWaste: (mass * factor) / 1000,
      };
    },
  }),

  defineCalculator({
    id: "reinforcement_bar_weight_calculator",
    name: "Reinforcement Bar Weight Calculator",
    slug: "reinforcement-bar-weight",
    topic: "construction",
    description:
      "Compute rebar weight per metre and total weight from bar diameter, length and count.",
    keywords: ["rebar weight", "steel bar weight", "d2/162"],
    formula: {
      id: "civil.rebar_weight",
      expression: "weight/m = d² / 162; total = weight/m × length × count",
      variables: "d = bar diameter (mm), length (m), count = number of bars",
      assumptions: [
        "kg/m = d²/162 is a metric approximation for deformed steel bars.",
        "Density variation between bars is not modelled.",
      ],
      source: "Common construction estimating practice",
    },
    fields: [
      {
        key: "barDiameterMm",
        label: "Bar diameter (mm)",
        kind: "number",
        default: 12,
        min: 1,
        max: 100,
      },
      {
        key: "barLengthM",
        label: "Bar length (m)",
        kind: "number",
        default: 12,
        min: 0,
      },
      {
        key: "barCount",
        label: "Number of bars",
        kind: "number",
        default: 10,
        min: 1,
        step: 1,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "weightPerMeterKg",
        label: "Weight per metre",
        kind: "number",
        unit: "kg/m",
      },
      {
        key: "totalLengthM",
        label: "Total bar length",
        kind: "number",
        unit: "m",
      },
      {
        key: "totalWeightKg",
        label: "Total weight",
        kind: "number",
        unit: "kg",
      },
      {
        key: "totalWeightWithWasteKg",
        label: "Weight with waste",
        kind: "number",
        unit: "kg",
      },
    ],
    example: {
      barDiameterMm: 12,
      barLengthM: 12,
      barCount: 10,
      wastePercent: 5,
    },
    compute: (input) => {
      const diameter = assertRange(
        n(input, "barDiameterMm"),
        1,
        100,
        "Bar diameter",
      );
      const length = positive(input, "barLengthM", "Bar length");
      const count = positiveCount(input, "barCount", "Bar count");
      const factor = wasteFactor(input);
      const weightPerMeter = (diameter * diameter) / 162;
      const totalLength = checked(length * count, "Total bar length");
      const totalWeight = checked(weightPerMeter * totalLength, "Rebar weight");
      return {
        weightPerMeterKg: weightPerMeter,
        totalLengthM: totalLength,
        totalWeightKg: totalWeight,
        totalWeightWithWasteKg: checked(
          totalWeight * factor,
          "Rebar weight with waste",
        ),
      };
    },
  }),

  defineCalculator({
    id: "steel_plate_weight_calculator",
    name: "Steel Plate Weight Calculator",
    slug: "steel-plate-weight",
    topic: "construction",
    description:
      "Compute the volume, weight and tonnes of a steel plate from length, width and thickness.",
    keywords: ["steel plate weight", "mild steel plate", "plate kg"],
    formula: {
      id: "civil.steel_plate_weight",
      expression: "mass = L × W × (t / 1000) × 7850",
      variables: "L, W = plate dimensions (m), t = thickness (mm)",
      assumptions: ["A steel density of 7850 kg/m³ is used."],
      source: "Standard mass-volume relation",
    },
    fields: [
      {
        key: "lengthM",
        label: "Length (m)",
        kind: "number",
        default: 1,
        min: 0,
      },
      { key: "widthM", label: "Width (m)", kind: "number", default: 1, min: 0 },
      {
        key: "thicknessMm",
        label: "Thickness (mm)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "volumeM3", label: "Steel volume", kind: "number", unit: "m³" },
      { key: "weightKg", label: "Steel weight", kind: "number", unit: "kg" },
      {
        key: "weightWithWasteKg",
        label: "Weight with waste",
        kind: "number",
        unit: "kg",
      },
      { key: "weightTonnes", label: "Steel weight", kind: "number", unit: "t" },
    ],
    example: { lengthM: 1, widthM: 1, thicknessMm: 10, wastePercent: 5 },
    compute: (input) => {
      const length = positive(input, "lengthM", "Length");
      const width = positive(input, "widthM", "Width");
      const thickness = positive(input, "thicknessMm", "Thickness");
      const factor = wasteFactor(input);
      const volume = checked(
        (length * width * thickness) / 1000,
        "Steel volume",
      );
      const weight = checked(volume * STEEL_DENSITY_KG_M3, "Steel weight");
      return {
        volumeM3: volume,
        weightKg: weight,
        weightWithWasteKg: checked(weight * factor, "Weight with waste"),
        weightTonnes: weight / 1000,
      };
    },
  }),

  defineCalculator({
    id: "steel_pipe_weight_calculator",
    name: "Steel Pipe Weight Calculator",
    slug: "steel-pipe-weight",
    topic: "construction",
    description:
      "Compute the weight of a steel pipe from outer diameter, wall thickness and length.",
    keywords: ["pipe weight", "steel tube weight", "hollow section"],
    formula: {
      id: "civil.steel_pipe_weight",
      expression: "mass = π × (OD − t) × t × L × 7850 (mm converted to m)",
      variables:
        "OD = outer diameter (mm), t = wall thickness (mm), L = length (m)",
      assumptions: [
        "The annular area is π(OD − t)t, exact for a circular pipe.",
        "A steel density of 7850 kg/m³ is used.",
      ],
      source: "Standard mass-volume relation",
    },
    fields: [
      {
        key: "outerDiameterMm",
        label: "Outer diameter (mm)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "wallThicknessMm",
        label: "Wall thickness (mm)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "lengthM",
        label: "Pipe length (m)",
        kind: "number",
        default: 6,
        min: 0,
      },
      {
        key: "wastePercent",
        label: "Waste allowance (%)",
        kind: "number",
        default: 5,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "innerDiameterMm",
        label: "Inner diameter",
        kind: "number",
        unit: "mm",
      },
      {
        key: "weightPerMeterKg",
        label: "Weight per metre",
        kind: "number",
        unit: "kg/m",
      },
      {
        key: "totalWeightKg",
        label: "Total weight",
        kind: "number",
        unit: "kg",
      },
      {
        key: "totalWeightWithWasteKg",
        label: "Weight with waste",
        kind: "number",
        unit: "kg",
      },
    ],
    example: {
      outerDiameterMm: 100,
      wallThicknessMm: 5,
      lengthM: 6,
      wastePercent: 5,
    },
    compute: (input) => {
      const outer = positive(input, "outerDiameterMm", "Outer diameter");
      const wall = positive(input, "wallThicknessMm", "Wall thickness");
      const length = positive(input, "lengthM", "Pipe length");
      const factor = wasteFactor(input);
      if (wall >= outer / 2)
        throw new Error(
          "Wall thickness must be less than half the outer diameter.",
        );
      const areaMm2 = Math.PI * (outer - wall) * wall;
      const weightPerMeter = checked(
        areaMm2 * 1e-6 * STEEL_DENSITY_KG_M3,
        "Weight per metre",
      );
      const total = checked(weightPerMeter * length, "Pipe weight");
      return {
        innerDiameterMm: outer - 2 * wall,
        weightPerMeterKg: weightPerMeter,
        totalWeightKg: total,
        totalWeightWithWasteKg: checked(
          total * factor,
          "Pipe weight with waste",
        ),
      };
    },
  }),

  defineCalculator({
    id: "structural_section_area_calculator",
    name: "Structural Section Area Calculator",
    slug: "structural-section-area",
    topic: "construction",
    description:
      "Find the cross-sectional area of a rectangle, circle or I-section with mass per metre.",
    keywords: ["section area", "I beam area", "cross section"],
    formula: {
      id: "civil.section_area",
      expression:
        "A = b × h (rectangle); A = π d² / 4 (circle); A = 2 b t_f + (h − 2 t_f) t_w (I-section)",
      variables: "Dimensions in mm",
      assumptions: [
        "The I-section has equal flanges and a constant web thickness.",
        "Mass per metre assumes 7850 kg/m³ steel.",
      ],
      source: "Standard section geometry",
    },
    fields: [
      {
        key: "mode",
        label: "Section shape",
        kind: "select",
        default: "rectangle",
        options: ["rectangle", "circle", "i-section"],
      },
      {
        key: "widthMm",
        label: "Width b (mm)",
        kind: "number",
        default: 200,
        min: 0,
      },
      {
        key: "heightMm",
        label: "Height h (mm)",
        kind: "number",
        default: 300,
        min: 0,
      },
      {
        key: "flangeThicknessMm",
        label: "Flange thickness (mm)",
        kind: "number",
        default: 15,
        min: 0,
        hint: "Used for I-sections.",
      },
      {
        key: "webThicknessMm",
        label: "Web thickness (mm)",
        kind: "number",
        default: 10,
        min: 0,
        hint: "Used for I-sections.",
      },
      {
        key: "diameterMm",
        label: "Diameter (mm)",
        kind: "number",
        default: 100,
        min: 0,
        hint: "Used for circles.",
      },
    ],
    outputs: [
      { key: "areaMm2", label: "Section area", kind: "number", unit: "mm²" },
      { key: "areaCm2", label: "Section area", kind: "number", unit: "cm²" },
      {
        key: "massPerMeterKg",
        label: "Mass per metre",
        kind: "number",
        unit: "kg/m",
      },
    ],
    example: {
      mode: "rectangle",
      widthMm: 200,
      heightMm: 300,
      flangeThicknessMm: 15,
      webThicknessMm: 10,
      diameterMm: 100,
    },
    compute: (input) => {
      const mode = s(input, "mode");
      let area: number;
      if (mode === "rectangle") {
        const width = positive(input, "widthMm", "Width");
        const height = positive(input, "heightMm", "Height");
        area = width * height;
      } else if (mode === "circle") {
        const diameter = positive(input, "diameterMm", "Diameter");
        area = (Math.PI * diameter * diameter) / 4;
      } else if (mode === "i-section") {
        const width = positive(input, "widthMm", "Width");
        const height = positive(input, "heightMm", "Height");
        const flange = positive(input, "flangeThicknessMm", "Flange thickness");
        const web = positive(input, "webThicknessMm", "Web thickness");
        if (height <= 2 * flange)
          throw new Error(
            "Section height must exceed twice the flange thickness.",
          );
        area = 2 * width * flange + (height - 2 * flange) * web;
      } else {
        throw new Error("Unknown section shape.");
      }
      return {
        areaMm2: area,
        areaCm2: area / 100,
        massPerMeterKg: checked(
          area * 1e-6 * STEEL_DENSITY_KG_M3,
          "Mass per metre",
        ),
      };
    },
  }),

  defineCalculator({
    id: "beam_reaction_calculator",
    name: "Beam Reaction Calculator",
    slug: "beam-reaction",
    topic: "construction",
    description:
      "Find support reactions and maximum bending moment for a simply supported beam with a point load and UDL.",
    keywords: ["beam reactions", "support reaction", "simply supported beam"],
    formula: {
      id: "civil.beam_reaction",
      expression: "R_A = P (L − a) / L + w L / 2; R_B = P a / L + w L / 2",
      variables:
        "P = point load (kN), a = distance from A (m), w = UDL (kN/m), L = span (m)",
      assumptions: [
        "The beam is simply supported, weightless and in static equilibrium.",
        "The point load and UDL act downward.",
        "The maximum moment is evaluated at supports, the point load and the zero-shear positions.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard structural statics",
    },
    fields: [
      { key: "spanM", label: "Span L (m)", kind: "number", default: 6, min: 0 },
      {
        key: "pointLoadKN",
        label: "Point load P (kN)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "distanceAM",
        label: "Point load distance from A (m)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "udlKNPerM",
        label: "Uniform load w (kN/m)",
        kind: "number",
        default: 2,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "reactionAKN",
        label: "Reaction at A",
        kind: "number",
        unit: "kN",
      },
      {
        key: "reactionBKN",
        label: "Reaction at B",
        kind: "number",
        unit: "kN",
      },
      { key: "totalLoadKN", label: "Total load", kind: "number", unit: "kN" },
      {
        key: "maxBendingMomentKNm",
        label: "Maximum bending moment",
        kind: "number",
        unit: "kN·m",
      },
    ],
    example: { spanM: 6, pointLoadKN: 10, distanceAM: 2, udlKNPerM: 2 },
    compute: (input) => {
      const span = positive(input, "spanM", "Span");
      const pointLoad = nonNegative(input, "pointLoadKN", "Point load");
      const distance = assertRange(
        n(input, "distanceAM"),
        0,
        span,
        "Point load position",
      );
      const udl = nonNegative(input, "udlKNPerM", "Uniform load");
      if (pointLoad + udl <= 0)
        throw new Error(
          "Enter a point load or a uniform load greater than zero.",
        );
      const reactionA =
        (pointLoad * (span - distance)) / span + (udl * span) / 2;
      const reactionB = (pointLoad * distance) / span + (udl * span) / 2;
      const momentAt = (x: number) =>
        reactionA * x -
        (udl * x * x) / 2 -
        (x > distance ? pointLoad * (x - distance) : 0);
      const candidates = [0, span, distance];
      if (udl > 0) {
        const leftZero = reactionA / udl;
        if (leftZero >= 0 && leftZero <= distance) candidates.push(leftZero);
        const rightZero = (reactionA - pointLoad) / udl;
        if (rightZero >= distance && rightZero <= span)
          candidates.push(rightZero);
      }
      return {
        reactionAKN: reactionA,
        reactionBKN: reactionB,
        totalLoadKN: pointLoad + udl * span,
        maxBendingMomentKNm: Math.max(...candidates.map(momentAt)),
      };
    },
  }),

  defineCalculator({
    id: "simply_supported_beam_deflection_calculator",
    name: "Simply Supported Beam Deflection Calculator",
    slug: "simply-supported-beam-deflection",
    topic: "construction",
    description:
      "Compute midspan deflection of a simply supported beam under a uniform load or a central point load.",
    keywords: ["beam deflection", "5wL4/384EI", "PL3/48EI"],
    formula: {
      id: "civil.simply_supported_deflection",
      expression:
        "δ = 5 w L⁴ / (384 E I) for UDL; δ = P L³ / (48 E I) for a midspan point load",
      variables: "w (N/m), P (N), L (m), E (Pa), I (m⁴)",
      assumptions: [
        "Euler–Bernoulli theory with small deflections and a uniform section.",
        "The point load acts at midspan.",
        "Inputs are converted to SI internally: E in GPa, I in cm⁴ or mm⁴.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Euler–Bernoulli beam theory",
    },
    fields: [
      { key: "spanM", label: "Span L (m)", kind: "number", default: 6, min: 0 },
      {
        key: "loadType",
        label: "Load type",
        kind: "select",
        default: "udl",
        options: ["udl", "point"],
      },
      {
        key: "loadKN",
        label: "Load (kN/m for UDL, kN for point)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "elasticModulusGPa",
        label: "Elastic modulus E (GPa)",
        kind: "number",
        default: 200,
        min: 0,
      },
      {
        key: "momentOfInertia",
        label: "Second moment of area I",
        kind: "number",
        default: 10000,
        min: 0,
      },
      {
        key: "inertiaUnit",
        label: "Inertia unit",
        kind: "select",
        default: "cm4",
        options: ["cm4", "mm4"],
      },
    ],
    outputs: [
      {
        key: "deflectionMm",
        label: "Maximum deflection",
        kind: "number",
        unit: "mm",
      },
      {
        key: "spanDeflectionRatio",
        label: "Span / deflection",
        kind: "number",
      },
      {
        key: "flexuralStiffnessKNm2",
        label: "Flexural stiffness EI",
        kind: "number",
        unit: "kN·m²",
      },
    ],
    example: {
      spanM: 6,
      loadType: "udl",
      loadKN: 10,
      elasticModulusGPa: 200,
      momentOfInertia: 10000,
      inertiaUnit: "cm4",
    },
    compute: (input) => {
      const { span, load, loadType, stiffness } = beamGeometry(input);
      const deflectionM =
        loadType === "udl"
          ? (5 * (load * 1000) * span ** 4) / (384 * stiffness)
          : (load * 1000 * span ** 3) / (48 * stiffness);
      return {
        deflectionMm: checked(deflectionM * 1000, "Deflection"),
        spanDeflectionRatio: span / deflectionM,
        flexuralStiffnessKNm2: stiffness / 1000,
      };
    },
  }),

  defineCalculator({
    id: "cantilever_beam_deflection_calculator",
    name: "Cantilever Beam Deflection Calculator",
    slug: "cantilever-beam-deflection",
    topic: "construction",
    description:
      "Compute tip deflection of a cantilever under a uniform load or an end point load.",
    keywords: ["cantilever deflection", "wL4/8EI", "PL3/3EI"],
    formula: {
      id: "civil.cantilever_deflection",
      expression:
        "δ = w L⁴ / (8 E I) for UDL; δ = P L³ / (3 E I) for an end point load",
      variables: "w (N/m), P (N), L (m), E (Pa), I (m⁴)",
      assumptions: [
        "Euler–Bernoulli theory with small deflections and a uniform section.",
        "The point load acts at the free end.",
        "Inputs are converted to SI internally: E in GPa, I in cm⁴ or mm⁴.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Euler–Bernoulli beam theory",
    },
    fields: [
      {
        key: "spanM",
        label: "Cantilever length L (m)",
        kind: "number",
        default: 6,
        min: 0,
      },
      {
        key: "loadType",
        label: "Load type",
        kind: "select",
        default: "udl",
        options: ["udl", "point"],
      },
      {
        key: "loadKN",
        label: "Load (kN/m for UDL, kN for point)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "elasticModulusGPa",
        label: "Elastic modulus E (GPa)",
        kind: "number",
        default: 200,
        min: 0,
      },
      {
        key: "momentOfInertia",
        label: "Second moment of area I",
        kind: "number",
        default: 10000,
        min: 0,
      },
      {
        key: "inertiaUnit",
        label: "Inertia unit",
        kind: "select",
        default: "cm4",
        options: ["cm4", "mm4"],
      },
    ],
    outputs: [
      {
        key: "deflectionMm",
        label: "Tip deflection",
        kind: "number",
        unit: "mm",
      },
      {
        key: "spanDeflectionRatio",
        label: "Length / deflection",
        kind: "number",
      },
      {
        key: "flexuralStiffnessKNm2",
        label: "Flexural stiffness EI",
        kind: "number",
        unit: "kN·m²",
      },
    ],
    example: {
      spanM: 6,
      loadType: "udl",
      loadKN: 10,
      elasticModulusGPa: 200,
      momentOfInertia: 10000,
      inertiaUnit: "cm4",
    },
    compute: (input) => {
      const { span, load, loadType, stiffness } = beamGeometry(input);
      const deflectionM =
        loadType === "udl"
          ? (load * 1000 * span ** 4) / (8 * stiffness)
          : (load * 1000 * span ** 3) / (3 * stiffness);
      return {
        deflectionMm: checked(deflectionM * 1000, "Deflection"),
        spanDeflectionRatio: span / deflectionM,
        flexuralStiffnessKNm2: stiffness / 1000,
      };
    },
  }),

  defineCalculator({
    id: "bending_stress_calculator",
    name: "Bending Stress Calculator",
    slug: "bending-stress",
    topic: "construction",
    description:
      "Compute bending stress from a moment and section modulus, or from moment, inertia and distance.",
    keywords: ["bending stress", "sigma = M/S", "flexure formula"],
    formula: {
      id: "civil.bending_stress",
      expression: "σ = M / S = M c / I",
      variables:
        "M = bending moment (kN·m), S = section modulus (cm³), I = inertia (cm⁴), c = distance (mm)",
      assumptions: [
        "Linear-elastic material and plane sections remain plane.",
        "The neutral axis passes through the section centroid.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard flexure formula",
    },
    fields: [
      {
        key: "mode",
        label: "Input method",
        kind: "select",
        default: "section-modulus",
        options: ["section-modulus", "inertia"],
      },
      {
        key: "momentKNm",
        label: "Bending moment M (kN·m)",
        kind: "number",
        default: 50,
        min: 0,
      },
      {
        key: "sectionModulusCm3",
        label: "Section modulus S (cm³)",
        kind: "number",
        default: 500,
        min: 0,
        hint: "Used with the section-modulus method.",
      },
      {
        key: "momentOfInertiaCm4",
        label: "Second moment of area I (cm⁴)",
        kind: "number",
        default: 10000,
        min: 0,
        hint: "Used with the inertia method.",
      },
      {
        key: "distanceMm",
        label: "Distance from neutral axis c (mm)",
        kind: "number",
        default: 100,
        min: 0,
        hint: "Used with the inertia method.",
      },
    ],
    outputs: [
      {
        key: "bendingStressMPa",
        label: "Bending stress",
        kind: "number",
        unit: "MPa",
      },
      {
        key: "governingSectionModulusCm3",
        label: "Section modulus used",
        kind: "number",
        unit: "cm³",
      },
    ],
    example: {
      mode: "section-modulus",
      momentKNm: 50,
      sectionModulusCm3: 500,
      momentOfInertiaCm4: 10000,
      distanceMm: 100,
    },
    compute: (input) => {
      const mode = s(input, "mode");
      const momentNm = positive(input, "momentKNm", "Bending moment") * 1000;
      let stress: number;
      let sectionModulusCm3: number;
      if (mode === "section-modulus") {
        const sectionM3 =
          positive(input, "sectionModulusCm3", "Section modulus") * 1e-6;
        stress = momentNm / sectionM3;
        sectionModulusCm3 = sectionM3 * 1e6;
      } else if (mode === "inertia") {
        const inertiaM4 =
          positive(input, "momentOfInertiaCm4", "Second moment of area") * 1e-8;
        const distanceM =
          positive(input, "distanceMm", "Distance from neutral axis") / 1000;
        stress = (momentNm * distanceM) / inertiaM4;
        sectionModulusCm3 = (inertiaM4 / distanceM) * 1e6;
      } else {
        throw new Error("Unknown bending stress input method.");
      }
      return {
        bendingStressMPa: checked(stress / 1e6, "Bending stress"),
        governingSectionModulusCm3: sectionModulusCm3,
      };
    },
  }),

  defineCalculator({
    id: "shear_stress_calculator",
    name: "Shear Stress Calculator",
    slug: "shear-stress",
    topic: "construction",
    description:
      "Compute average shear stress V/A or transverse shear stress VQ/(It) across a section.",
    keywords: ["shear stress", "VQ/It", "average shear"],
    formula: {
      id: "civil.shear_stress",
      expression: "τ_average = V / A; τ_transverse = V Q / (I t)",
      variables:
        "V = shear force (kN), A = area (mm²), Q = first moment (mm³), I = inertia (mm⁴), t = thickness (mm)",
      assumptions: [
        "The section is prismatic and the material is linear-elastic.",
        "Q is the first moment of area of the portion beyond the point considered.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard shear formula",
    },
    fields: [
      {
        key: "mode",
        label: "Shear method",
        kind: "select",
        default: "average",
        options: ["average", "transverse"],
      },
      {
        key: "shearForceKN",
        label: "Shear force V (kN)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "areaMm2",
        label: "Cross-section area A (mm²)",
        kind: "number",
        default: 5000,
        min: 0,
      },
      {
        key: "firstMomentMm3",
        label: "First moment of area Q (mm³)",
        kind: "number",
        default: 250000,
        min: 0,
        hint: "Used for transverse shear.",
      },
      {
        key: "momentOfInertiaMm4",
        label: "Second moment of area I (mm⁴)",
        kind: "number",
        default: 100000000,
        min: 0,
        hint: "Used for transverse shear.",
      },
      {
        key: "thicknessMm",
        label: "Section thickness t (mm)",
        kind: "number",
        default: 10,
        min: 0,
        hint: "Used for transverse shear.",
      },
    ],
    outputs: [
      {
        key: "shearStressMPa",
        label: "Shear stress",
        kind: "number",
        unit: "MPa",
      },
      {
        key: "averageShearStressMPa",
        label: "Average shear stress V/A",
        kind: "number",
        unit: "MPa",
      },
    ],
    example: {
      mode: "average",
      shearForceKN: 100,
      areaMm2: 5000,
      firstMomentMm3: 250000,
      momentOfInertiaMm4: 100000000,
      thicknessMm: 10,
    },
    compute: (input) => {
      const mode = s(input, "mode");
      const forceN = positive(input, "shearForceKN", "Shear force") * 1000;
      const area = positive(input, "areaMm2", "Cross-section area");
      const average = forceN / area;
      let stress = average;
      if (mode === "transverse") {
        const firstMoment = positive(
          input,
          "firstMomentMm3",
          "First moment of area",
        );
        const inertia = positive(
          input,
          "momentOfInertiaMm4",
          "Second moment of area",
        );
        const thickness = positive(input, "thicknessMm", "Section thickness");
        stress = (forceN * firstMoment) / (inertia * thickness);
      } else if (mode !== "average") {
        throw new Error("Unknown shear method.");
      }
      return {
        shearStressMPa: checked(stress, "Shear stress"),
        averageShearStressMPa: average,
      };
    },
  }),

  defineCalculator({
    id: "soil_bearing_pressure_calculator",
    name: "Soil Bearing Pressure Calculator",
    slug: "soil-bearing-pressure",
    topic: "construction",
    description:
      "Compute bearing pressure under a rectangular footing and compare it with the allowable capacity.",
    keywords: [
      "soil bearing pressure",
      "footing pressure",
      "allowable bearing",
    ],
    formula: {
      id: "civil.soil_bearing_pressure",
      expression: "q = P / (B × L); utilization = q / q_allow × 100",
      variables:
        "P = total load (kN), B, L = footing dimensions (m), q_allow = allowable pressure (kPa)",
      assumptions: [
        "The load is concentric and the pressure is uniform over the footing area.",
        "The total load must include all structural and footing self-weight.",
        "The allowable capacity must come from a geotechnical investigation.",
        ENGINEER_ASSUMPTION,
      ],
      source: "Standard bearing pressure definition",
    },
    fields: [
      {
        key: "totalLoadKN",
        label: "Total load P (kN)",
        kind: "number",
        default: 500,
        min: 0,
      },
      {
        key: "footingLengthM",
        label: "Footing length (m)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "footingWidthM",
        label: "Footing width (m)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "allowableCapacityKPa",
        label: "Allowable bearing capacity (kPa)",
        kind: "number",
        default: 150,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "footingAreaM2",
        label: "Footing area",
        kind: "number",
        unit: "m²",
      },
      {
        key: "bearingPressureKPa",
        label: "Bearing pressure",
        kind: "number",
        unit: "kPa",
      },
      {
        key: "utilizationPercent",
        label: "Utilization",
        kind: "number",
        unit: "%",
      },
      {
        key: "isWithinCapacity",
        label: "Within allowable capacity?",
        kind: "boolean",
      },
    ],
    example: {
      totalLoadKN: 500,
      footingLengthM: 2,
      footingWidthM: 2,
      allowableCapacityKPa: 150,
    },
    compute: (input) => {
      const load = positive(input, "totalLoadKN", "Total load");
      const length = positive(input, "footingLengthM", "Footing length");
      const width = positive(input, "footingWidthM", "Footing width");
      const allowable = positive(
        input,
        "allowableCapacityKPa",
        "Allowable bearing capacity",
      );
      const area = checked(length * width, "Footing area");
      const pressure = load / area;
      return {
        footingAreaM2: area,
        bearingPressureKPa: pressure,
        utilizationPercent: (pressure / allowable) * 100,
        isWithinCapacity: pressure <= allowable,
      };
    },
  }),
];
