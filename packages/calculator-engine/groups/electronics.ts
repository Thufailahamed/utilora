/**
 * Electronics and electrical engineering calculators (Utilora Phase 6).
 *
 * Every value is derived from the documented formula in SI units (V, A, Ω, W,
 * J, F, H, Hz, Wh), with microfarads and milliamps where a field says so.
 * Pure and deterministic: no network, clock, randomness, eval or DOM access.
 */
import {
  assertNonNegative,
  assertPositive,
  assertRange,
  defineCalculator,
  inputInteger,
  inputNumber,
  inputNumberList,
  inputString,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";
import { requireFinite } from "../core/math.ts";

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

const TWO_PI = 2 * Math.PI;
const MICRO = 1e-6;

const DESIGN_NOTE =
  "Preliminary engineering estimate; have a qualified engineer verify any design, installation or safety decision.";

function requireNonZero(value: number, label: string): number {
  if (value === 0) throw new Error(`${label} must not be zero.`);
  return value;
}

function positiveList(
  input: CalculatorInput,
  key: string,
  label: string,
): number[] {
  const values = inputNumberList(input, key, { max: 50 });
  for (const value of values)
    if (!(value > 0)) throw new Error(`${label} must be greater than zero.`);
  return values;
}

function lookup(
  table: Record<string, number>,
  key: string,
  label: string,
): number {
  const value = table[key];
  if (value === undefined) throw new Error(`Unknown ${label} “${key}”.`);
  return value;
}

function trimmed(value: number): string {
  return Number(value.toPrecision(6)).toString();
}

function formatOhms(value: number): string {
  const magnitude = Math.abs(value);
  if (magnitude >= 1e9) return `${trimmed(value / 1e9)} GΩ`;
  if (magnitude >= 1e6) return `${trimmed(value / 1e6)} MΩ`;
  if (magnitude >= 1e3) return `${trimmed(value / 1e3)} kΩ`;
  return `${trimmed(value)} Ω`;
}

/* -------------------------- resistor color code -------------------------- */

const DIGIT_COLORS = [
  "black",
  "brown",
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "violet",
  "gray",
  "white",
];

const MULTIPLIER_COLORS = [...DIGIT_COLORS, "gold", "silver"];

const TOLERANCE_COLORS = [
  "brown",
  "red",
  "green",
  "blue",
  "violet",
  "gray",
  "gold",
  "silver",
];

const DIGIT_VALUES: Record<string, number> = {
  black: 0,
  brown: 1,
  red: 2,
  orange: 3,
  yellow: 4,
  green: 5,
  blue: 6,
  violet: 7,
  gray: 8,
  white: 9,
};

/** Standard IEC 60062 multiplier bands (gold and silver are sub-unity). */
const MULTIPLIER_VALUES: Record<string, number> = {
  black: 1,
  brown: 10,
  red: 100,
  orange: 1e3,
  yellow: 1e4,
  green: 1e5,
  blue: 1e6,
  violet: 1e7,
  gray: 1e8,
  white: 1e9,
  gold: 0.1,
  silver: 0.01,
};

/** Standard tolerance bands in percent. */
const TOLERANCE_VALUES: Record<string, number> = {
  brown: 1,
  red: 2,
  green: 0.5,
  blue: 0.25,
  violet: 0.1,
  gray: 0.05,
  gold: 5,
  silver: 10,
};

/* ---------------------------- E24 preferred ----------------------------- */

/** IEC 60063 E24 preferred numbers (one decade). */
const E24_SERIES = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9,
  4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1,
];

/** Closest E24 value on a logarithmic scale, across the neighbouring decades. */
function nearestE24(value: number): number {
  if (!(value > 0))
    throw new Error("The resistance must be greater than zero.");
  const decade = 10 ** Math.floor(Math.log10(value));
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestValue = E24_SERIES[0]!;
  for (const scale of [decade / 10, decade, decade * 10]) {
    for (const base of E24_SERIES) {
      const candidate = base * scale;
      const distance = Math.abs(Math.log(candidate / value));
      if (distance < bestDistance) {
        bestDistance = distance;
        bestValue = candidate;
      }
    }
  }
  return Number(bestValue.toPrecision(12));
}

/* -------------------------------- catalog -------------------------------- */

export const electronicsSpecs: CalculatorSpec[] = [
  /* --------------------------- Ohm's law family -------------------------- */
  defineCalculator({
    id: "ohms_law_calculator",
    name: "Ohm's law calculator",
    slug: "ohms-law",
    topic: "engineering",
    description:
      "Solve Ohm's law for voltage, current, resistance or power from the two known quantities.",
    keywords: [
      "ohm's law",
      "V = IR",
      "voltage current resistance",
      "electrical power",
    ],
    formula: {
      id: "electronics.ohms_law",
      expression: "V = I × R,  I = V ÷ R,  R = V ÷ I,  P = V × I",
      variables:
        "V = voltage (V), I = current (A), R = resistance (Ω), P = power (W)",
      assumptions: [
        "The field for the quantity being solved is ignored; the other values are used.",
        "Resistance must be positive whenever it is used as a divisor.",
        "Power is derived from the resulting voltage and current.",
      ],
      source: "Ohm's law and Joule's law",
    },
    fields: [
      {
        key: "solveFor",
        label: "Solve for",
        kind: "select",
        default: "current",
        options: ["voltage", "current", "resistance", "power"],
      },
      {
        key: "voltage",
        label: "Voltage (V)",
        kind: "number",
        default: 12,
        hint: "Ignored when solving for voltage.",
      },
      {
        key: "current",
        label: "Current (A)",
        kind: "number",
        default: 3,
        hint: "Ignored when solving for current.",
      },
      {
        key: "resistance",
        label: "Resistance (Ω)",
        kind: "number",
        default: 4,
        min: 0,
        hint: "Ignored when solving for resistance.",
      },
    ],
    outputs: [
      { key: "voltage", label: "Voltage", kind: "number", unit: "V" },
      { key: "current", label: "Current", kind: "number", unit: "A" },
      { key: "resistance", label: "Resistance", kind: "number", unit: "Ω" },
      { key: "power", label: "Power", kind: "number", unit: "W" },
    ],
    example: { solveFor: "current", voltage: 12, current: 3, resistance: 4 },
    compute: (input) => {
      const target = s(input, "solveFor");
      let voltage = n(input, "voltage");
      let current = n(input, "current");
      let resistance = n(input, "resistance");
      if (target === "voltage") {
        resistance = assertNonNegative(resistance, "Resistance");
        voltage = requireFinite(current * resistance, "Voltage");
      } else if (target === "current") {
        resistance = assertPositive(resistance, "Resistance");
        current = requireFinite(voltage / resistance, "Current");
      } else if (target === "resistance") {
        requireNonZero(current, "Current");
        resistance = requireFinite(voltage / current, "Resistance");
        if (!(resistance >= 0))
          throw new Error(
            "Voltage and current must have the same sign for a non-negative resistance.",
          );
      } else {
        requireNonZero(
          current,
          "Current (needed to derive resistance when solving for power)",
        );
        resistance = requireFinite(voltage / current, "Resistance");
        if (!(resistance >= 0))
          throw new Error(
            "Voltage and current must have the same sign for a non-negative resistance.",
          );
      }
      return {
        voltage,
        current,
        resistance,
        power: requireFinite(voltage * current, "Power"),
      };
    },
  }),

  defineCalculator({
    id: "electrical_power_calculator",
    name: "Electrical power calculator",
    slug: "electrical-power",
    topic: "engineering",
    description:
      "Find DC electrical power from voltage and current in watts, kilowatts and horsepower.",
    keywords: ["P = VI", "watt calculator", "electrical power", "joule's law"],
    formula: {
      id: "electronics.electrical_power",
      expression: "P = V × I",
      variables: "V = voltage (V), I = current (A), P = power (W)",
      assumptions: ["Valid for DC or purely resistive AC loads."],
      source: "Joule's law",
    },
    fields: [
      { key: "voltage", label: "Voltage (V)", kind: "number", default: 12 },
      { key: "current", label: "Current (A)", kind: "number", default: 2 },
    ],
    outputs: [
      { key: "power", label: "Power", kind: "number", unit: "W" },
      { key: "kilowatts", label: "Kilowatts", kind: "number", unit: "kW" },
      { key: "horsepower", label: "Horsepower", kind: "number", unit: "hp" },
    ],
    example: { voltage: 12, current: 2 },
    compute: (input) => {
      const voltage = n(input, "voltage");
      const current = n(input, "current");
      const power = requireFinite(voltage * current, "Power");
      return {
        power,
        kilowatts: power / 1000,
        horsepower: power / 745.6998715822702,
      };
    },
  }),

  defineCalculator({
    id: "electrical_energy_calculator",
    name: "Electrical energy calculator",
    slug: "electrical-energy",
    topic: "engineering",
    description:
      "Convert power and time into electrical energy in watt-hours, kilowatt-hours and joules.",
    keywords: ["energy = power × time", "kWh", "watt-hours", "joules"],
    formula: {
      id: "electronics.electrical_energy",
      expression: "E = P × t",
      variables: "P = power (W), t = time (h), E = energy (Wh); 1 Wh = 3600 J",
      assumptions: ["Power is assumed constant over the time period."],
      source: "Definition of electrical energy",
    },
    fields: [
      {
        key: "power",
        label: "Power (W)",
        kind: "number",
        default: 1000,
        min: 0,
      },
      { key: "time", label: "Time (h)", kind: "number", default: 2, min: 0 },
    ],
    outputs: [
      {
        key: "energyWattHours",
        label: "Watt-hours",
        kind: "number",
        unit: "Wh",
      },
      {
        key: "energyKilowattHours",
        label: "Kilowatt-hours",
        kind: "number",
        unit: "kWh",
      },
      { key: "energyJoules", label: "Joules", kind: "number", unit: "J" },
    ],
    example: { power: 1000, time: 2 },
    compute: (input) => {
      const power = assertNonNegative(n(input, "power"), "Power");
      const time = assertNonNegative(n(input, "time"), "Time");
      const energyWattHours = requireFinite(power * time, "Energy");
      return {
        energyWattHours,
        energyKilowattHours: energyWattHours / 1000,
        energyJoules: energyWattHours * 3600,
      };
    },
  }),

  defineCalculator({
    id: "voltage_calculator",
    name: "Voltage calculator",
    slug: "voltage",
    topic: "engineering",
    description:
      "Find the voltage across a component from current and resistance (V = I × R).",
    keywords: ["voltage drop", "V = IR", "potential difference"],
    formula: {
      id: "electronics.voltage",
      expression: "V = I × R",
      variables: "I = current (A), R = resistance (Ω), V = voltage (V)",
      assumptions: ["Resistance must not be negative."],
      source: "Ohm's law",
    },
    fields: [
      { key: "current", label: "Current (A)", kind: "number", default: 3 },
      {
        key: "resistance",
        label: "Resistance (Ω)",
        kind: "number",
        default: 4,
        min: 0,
      },
    ],
    outputs: [
      { key: "voltage", label: "Voltage", kind: "number", unit: "V" },
      { key: "power", label: "Power", kind: "number", unit: "W" },
    ],
    example: { current: 3, resistance: 4 },
    compute: (input) => {
      const current = n(input, "current");
      const resistance = assertNonNegative(
        n(input, "resistance"),
        "Resistance",
      );
      const voltage = requireFinite(current * resistance, "Voltage");
      return {
        voltage,
        power: requireFinite(voltage * current, "Power"),
      };
    },
  }),

  defineCalculator({
    id: "current_calculator",
    name: "Current calculator",
    slug: "current",
    topic: "engineering",
    description:
      "Find current from voltage and resistance (I = V ÷ R) in amps and milliamps.",
    keywords: ["amperage", "I = V/R", "milliamps"],
    formula: {
      id: "electronics.current",
      expression: "I = V ÷ R",
      variables: "V = voltage (V), R = resistance (Ω), I = current (A)",
      assumptions: ["Resistance must be greater than zero."],
      source: "Ohm's law",
    },
    fields: [
      { key: "voltage", label: "Voltage (V)", kind: "number", default: 12 },
      {
        key: "resistance",
        label: "Resistance (Ω)",
        kind: "number",
        default: 4,
        min: 0,
      },
    ],
    outputs: [
      { key: "current", label: "Current", kind: "number", unit: "A" },
      { key: "currentMilliamps", label: "Current", kind: "number", unit: "mA" },
      { key: "power", label: "Power", kind: "number", unit: "W" },
    ],
    example: { voltage: 12, resistance: 4 },
    compute: (input) => {
      const voltage = n(input, "voltage");
      const resistance = assertPositive(n(input, "resistance"), "Resistance");
      const current = requireFinite(voltage / resistance, "Current");
      return {
        current,
        currentMilliamps: current * 1000,
        power: requireFinite(voltage * current, "Power"),
      };
    },
  }),

  defineCalculator({
    id: "resistance_calculator",
    name: "Resistance calculator",
    slug: "resistance",
    topic: "engineering",
    description: "Find resistance from voltage and current (R = V ÷ I).",
    keywords: ["ohms", "R = V/I", "resistor value"],
    formula: {
      id: "electronics.resistance",
      expression: "R = V ÷ I",
      variables: "V = voltage (V), I = current (A), R = resistance (Ω)",
      assumptions: [
        "Current must not be zero.",
        "Voltage and current must have the same sign for a positive resistance.",
      ],
      source: "Ohm's law",
    },
    fields: [
      { key: "voltage", label: "Voltage (V)", kind: "number", default: 12 },
      { key: "current", label: "Current (A)", kind: "number", default: 0.5 },
    ],
    outputs: [
      { key: "resistance", label: "Resistance", kind: "number", unit: "Ω" },
      {
        key: "resistanceKiloohms",
        label: "Kilohms",
        kind: "number",
        unit: "kΩ",
      },
      { key: "power", label: "Power", kind: "number", unit: "W" },
    ],
    example: { voltage: 12, current: 0.5 },
    compute: (input) => {
      const voltage = n(input, "voltage");
      const current = requireNonZero(n(input, "current"), "Current");
      const resistance = requireFinite(voltage / current, "Resistance");
      if (!(resistance > 0))
        throw new Error(
          "Voltage and current must have the same sign to give a positive resistance.",
        );
      return {
        resistance,
        resistanceKiloohms: resistance / 1000,
        power: requireFinite(voltage * current, "Power"),
      };
    },
  }),

  /* -------------------------- resistive networks ------------------------- */
  defineCalculator({
    id: "series_resistance_calculator",
    name: "Series resistance calculator",
    slug: "series-resistance",
    topic: "engineering",
    description: "Add resistances in series into one total resistance.",
    keywords: ["resistors in series", "total resistance", "R1 + R2"],
    formula: {
      id: "electronics.series_resistance",
      expression: "R_total = R₁ + R₂ + … + Rₙ",
      assumptions: [
        "Up to 50 resistances per calculation.",
        "Each resistance must not be negative.",
      ],
      source: "Series circuit rules",
    },
    fields: [
      {
        key: "resistances",
        label: "Resistances (Ω)",
        kind: "text",
        default: "10, 22, 47",
        hint: "Comma-separated, up to 50 values.",
      },
    ],
    outputs: [
      {
        key: "totalResistance",
        label: "Total resistance",
        kind: "number",
        unit: "Ω",
      },
      { key: "totalKiloohms", label: "Kilohms", kind: "number", unit: "kΩ" },
      { key: "count", label: "Resistors", kind: "integer" },
    ],
    example: { resistances: "10, 22, 47" },
    compute: (input) => {
      const values = inputNumberList(input, "resistances", { max: 50 });
      let total = 0;
      for (const value of values) {
        if (value < 0) throw new Error("Each resistance must not be negative.");
        total += value;
      }
      const totalResistance = requireFinite(total, "Total resistance");
      return {
        totalResistance,
        totalKiloohms: totalResistance / 1000,
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "parallel_resistance_calculator",
    name: "Parallel resistance calculator",
    slug: "parallel-resistance",
    topic: "engineering",
    description:
      "Combine resistances in parallel into one equivalent resistance.",
    keywords: ["resistors in parallel", "equivalent resistance", "1/R total"],
    formula: {
      id: "electronics.parallel_resistance",
      expression: "1/R_eq = 1/R₁ + 1/R₂ + … + 1/Rₙ",
      assumptions: [
        "Up to 50 resistances per calculation.",
        "Each resistance must be greater than zero.",
      ],
      source: "Parallel circuit rules",
    },
    fields: [
      {
        key: "resistances",
        label: "Resistances (Ω)",
        kind: "text",
        default: "10, 10",
        hint: "Comma-separated, up to 50 values.",
      },
    ],
    outputs: [
      {
        key: "equivalentResistance",
        label: "Equivalent resistance",
        kind: "number",
        unit: "Ω",
      },
      {
        key: "equivalentKiloohms",
        label: "Kilohms",
        kind: "number",
        unit: "kΩ",
      },
      { key: "count", label: "Resistors", kind: "integer" },
    ],
    example: { resistances: "10, 10" },
    compute: (input) => {
      const values = positiveList(input, "resistances", "Each resistance");
      let reciprocal = 0;
      for (const value of values) reciprocal += 1 / value;
      const equivalentResistance = requireFinite(
        1 / reciprocal,
        "Equivalent resistance",
      );
      return {
        equivalentResistance,
        equivalentKiloohms: equivalentResistance / 1000,
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "voltage_divider_calculator",
    name: "Voltage divider calculator",
    slug: "voltage-divider",
    topic: "engineering",
    description:
      "Split an input voltage across two resistors in an unloaded divider.",
    keywords: ["voltage divider", "Vout", "potential divider"],
    formula: {
      id: "electronics.voltage_divider",
      expression: "V_out = V_in × R₂ ÷ (R₁ + R₂)",
      variables:
        "V_in = input voltage (V), R₁ and R₂ = resistances (Ω), V_out = output across R₂",
      assumptions: [
        "The output is unloaded (no current drawn by the load).",
        "Resistances must not be negative and must not both be zero.",
      ],
      source: "Voltage divider rule",
    },
    fields: [
      {
        key: "inputVoltage",
        label: "Input voltage (V)",
        kind: "number",
        default: 12,
      },
      {
        key: "resistance1",
        label: "R₁ (Ω)",
        kind: "number",
        default: 10000,
        min: 0,
      },
      {
        key: "resistance2",
        label: "R₂ (Ω)",
        kind: "number",
        default: 10000,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "outputVoltage",
        label: "Output voltage",
        kind: "number",
        unit: "V",
      },
      {
        key: "dividerCurrent",
        label: "Divider current",
        kind: "number",
        unit: "A",
      },
      { key: "totalPower", label: "Total power", kind: "number", unit: "W" },
      { key: "voltageRatio", label: "V_out ÷ V_in", kind: "number" },
    ],
    example: { inputVoltage: 12, resistance1: 10000, resistance2: 10000 },
    compute: (input) => {
      const inputVoltage = n(input, "inputVoltage");
      const resistance1 = assertNonNegative(n(input, "resistance1"), "R₁");
      const resistance2 = assertNonNegative(n(input, "resistance2"), "R₂");
      const total = resistance1 + resistance2;
      if (!(total > 0)) throw new Error("R₁ and R₂ must not both be zero.");
      const ratio = resistance2 / total;
      return {
        outputVoltage: requireFinite(inputVoltage * ratio, "Output voltage"),
        dividerCurrent: requireFinite(inputVoltage / total, "Divider current"),
        totalPower: requireFinite(
          (inputVoltage * inputVoltage) / total,
          "Total power",
        ),
        voltageRatio: ratio,
      };
    },
  }),

  defineCalculator({
    id: "current_divider_calculator",
    name: "Current divider calculator",
    slug: "current-divider",
    topic: "engineering",
    description: "Split a total current between two parallel resistors.",
    keywords: ["current divider", "branch current", "parallel current"],
    formula: {
      id: "electronics.current_divider",
      expression:
        "I₁ = I_total × R₂ ÷ (R₁ + R₂),  I₂ = I_total × R₁ ÷ (R₁ + R₂)",
      variables:
        "I_total = total current (A), R₁ and R₂ = branch resistances (Ω)",
      assumptions: ["Both resistances must be greater than zero."],
      source: "Current divider rule",
    },
    fields: [
      {
        key: "totalCurrent",
        label: "Total current (A)",
        kind: "number",
        default: 3,
      },
      {
        key: "resistance1",
        label: "R₁ (Ω)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "resistance2",
        label: "R₂ (Ω)",
        kind: "number",
        default: 20,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "current1",
        label: "Current through R₁",
        kind: "number",
        unit: "A",
      },
      {
        key: "current2",
        label: "Current through R₂",
        kind: "number",
        unit: "A",
      },
      {
        key: "equivalentResistance",
        label: "Equivalent resistance",
        kind: "number",
        unit: "Ω",
      },
    ],
    example: { totalCurrent: 3, resistance1: 10, resistance2: 20 },
    compute: (input) => {
      const totalCurrent = n(input, "totalCurrent");
      const resistance1 = assertPositive(n(input, "resistance1"), "R₁");
      const resistance2 = assertPositive(n(input, "resistance2"), "R₂");
      const total = resistance1 + resistance2;
      return {
        current1: requireFinite(
          totalCurrent * (resistance2 / total),
          "Current through R₁",
        ),
        current2: requireFinite(
          totalCurrent * (resistance1 / total),
          "Current through R₂",
        ),
        equivalentResistance: requireFinite(
          (resistance1 * resistance2) / total,
          "Equivalent resistance",
        ),
      };
    },
  }),

  /* ------------------------------ components ----------------------------- */
  defineCalculator({
    id: "resistor_color_code_calculator",
    name: "Resistor color code calculator",
    slug: "resistor-color-code",
    topic: "engineering",
    description:
      "Decode a four-band resistor color code into resistance, tolerance and range.",
    keywords: ["resistor bands", "color code", "4 band resistor", "tolerance"],
    formula: {
      id: "electronics.resistor_color_code",
      expression:
        "R = (10 × d₁ + d₂) × multiplier,  range = R × (1 ± tolerance)",
      variables:
        "d₁, d₂ = first two digit bands, multiplier = third band, tolerance = fourth band",
      assumptions: [
        "Four-band code: two significant digits, multiplier and tolerance.",
        "The tolerance range is the nominal value spread, not a measured value.",
      ],
      source: "IEC 60062 resistor color code",
    },
    fields: [
      {
        key: "band1",
        label: "Band 1 (first digit)",
        kind: "select",
        default: "yellow",
        options: DIGIT_COLORS,
      },
      {
        key: "band2",
        label: "Band 2 (second digit)",
        kind: "select",
        default: "violet",
        options: DIGIT_COLORS,
      },
      {
        key: "multiplier",
        label: "Band 3 (multiplier)",
        kind: "select",
        default: "red",
        options: MULTIPLIER_COLORS,
      },
      {
        key: "tolerance",
        label: "Band 4 (tolerance)",
        kind: "select",
        default: "gold",
        options: TOLERANCE_COLORS,
      },
    ],
    outputs: [
      { key: "resistance", label: "Resistance", kind: "number", unit: "Ω" },
      { key: "readable", label: "Human-readable value", kind: "text" },
      { key: "minOhms", label: "Minimum", kind: "number", unit: "Ω" },
      { key: "maxOhms", label: "Maximum", kind: "number", unit: "Ω" },
      {
        key: "tolerancePercent",
        label: "Tolerance",
        kind: "number",
        unit: "%",
      },
    ],
    example: {
      band1: "yellow",
      band2: "violet",
      multiplier: "red",
      tolerance: "gold",
    },
    compute: (input) => {
      const digit1 = lookup(DIGIT_VALUES, s(input, "band1"), "digit color");
      const digit2 = lookup(DIGIT_VALUES, s(input, "band2"), "digit color");
      const multiplier = lookup(
        MULTIPLIER_VALUES,
        s(input, "multiplier"),
        "multiplier color",
      );
      const tolerance = lookup(
        TOLERANCE_VALUES,
        s(input, "tolerance"),
        "tolerance color",
      );
      const resistance = requireFinite(
        (digit1 * 10 + digit2) * multiplier,
        "Resistance",
      );
      const fraction = tolerance / 100;
      return {
        resistance,
        readable: formatOhms(resistance),
        minOhms: resistance * (1 - fraction),
        maxOhms: resistance * (1 + fraction),
        tolerancePercent: tolerance,
      };
    },
  }),

  defineCalculator({
    id: "led_resistor_calculator",
    name: "LED resistor calculator",
    slug: "led-resistor",
    topic: "engineering",
    description:
      "Size the series resistor for an LED from supply voltage, forward voltage and forward current.",
    keywords: [
      "LED resistor",
      "series resistor",
      "current limiting resistor",
      "E24",
    ],
    formula: {
      id: "electronics.led_resistor",
      expression: "R = (V_supply − V_forward) ÷ I_forward",
      variables:
        "V_supply = supply voltage (V), V_forward = LED forward voltage (V), I_forward = forward current (A)",
      assumptions: [
        "One LED driven from a DC supply; forward voltage is treated as constant.",
        "The nearest E24 value is reported together with the resulting current.",
        DESIGN_NOTE,
      ],
      source: "Ohm's law and the IEC 60063 E24 series",
    },
    fields: [
      {
        key: "supplyVoltage",
        label: "Supply voltage (V)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "forwardVoltage",
        label: "LED forward voltage (V)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "forwardCurrentMa",
        label: "LED forward current (mA)",
        kind: "number",
        default: 20,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "requiredResistance",
        label: "Required resistance",
        kind: "number",
        unit: "Ω",
      },
      {
        key: "nearestE24",
        label: "Nearest E24 value",
        kind: "number",
        unit: "Ω",
      },
      { key: "nearestE24Label", label: "Nearest E24 label", kind: "text" },
      {
        key: "actualCurrentMilliamps",
        label: "Current with E24 value",
        kind: "number",
        unit: "mA",
      },
      {
        key: "resistorPowerWatts",
        label: "Resistor power",
        kind: "number",
        unit: "W",
      },
    ],
    example: { supplyVoltage: 5, forwardVoltage: 2, forwardCurrentMa: 20 },
    compute: (input) => {
      const supply = assertPositive(
        n(input, "supplyVoltage"),
        "Supply voltage",
      );
      const forward = assertNonNegative(
        n(input, "forwardVoltage"),
        "Forward voltage",
      );
      const currentMilliamps = assertPositive(
        n(input, "forwardCurrentMa"),
        "Forward current",
      );
      if (forward >= supply)
        throw new Error(
          "The forward voltage must be lower than the supply voltage.",
        );
      const current = currentMilliamps / 1000;
      const requiredResistance = (supply - forward) / current;
      const nearest = nearestE24(requiredResistance);
      return {
        requiredResistance,
        nearestE24: nearest,
        nearestE24Label: `${formatOhms(nearest)} (E24)`,
        actualCurrentMilliamps: ((supply - forward) / nearest) * 1000,
        resistorPowerWatts: (supply - forward) ** 2 / nearest,
      };
    },
  }),

  defineCalculator({
    id: "capacitor_charge_calculator",
    name: "Capacitor charge calculator",
    slug: "capacitor-charge",
    topic: "engineering",
    description:
      "Find the charge and energy stored in a capacitor at a given voltage.",
    keywords: ["Q = CV", "capacitor charge", "stored energy"],
    formula: {
      id: "electronics.capacitor_charge",
      expression: "Q = C × V,  E = ½ × C × V²",
      variables:
        "C = capacitance (F), V = voltage (V), Q = charge (C), E = energy (J)",
      assumptions: ["Capacitance must be greater than zero."],
      source: "Capacitance definition and energy of a charged capacitor",
    },
    fields: [
      {
        key: "capacitance",
        label: "Capacitance (µF)",
        kind: "number",
        default: 100,
        min: 0,
      },
      { key: "voltage", label: "Voltage (V)", kind: "number", default: 10 },
    ],
    outputs: [
      { key: "chargeCoulombs", label: "Charge", kind: "number", unit: "C" },
      {
        key: "chargeMicrocoulombs",
        label: "Charge",
        kind: "number",
        unit: "µC",
      },
      { key: "energyJoules", label: "Energy", kind: "number", unit: "J" },
    ],
    example: { capacitance: 100, voltage: 10 },
    compute: (input) => {
      const capacitance =
        assertPositive(n(input, "capacitance"), "Capacitance") * MICRO;
      const voltage = n(input, "voltage");
      const charge = requireFinite(capacitance * voltage, "Charge");
      return {
        chargeCoulombs: charge,
        chargeMicrocoulombs: charge * 1e6,
        energyJoules: requireFinite(
          0.5 * capacitance * voltage * voltage,
          "Energy",
        ),
      };
    },
  }),

  defineCalculator({
    id: "capacitor_energy_calculator",
    name: "Capacitor energy calculator",
    slug: "capacitor-energy",
    topic: "engineering",
    description:
      "Find the energy stored in a capacitor from capacitance and voltage.",
    keywords: ["½CV²", "capacitor energy", "joules stored"],
    formula: {
      id: "electronics.capacitor_energy",
      expression: "E = ½ × C × V²",
      variables: "C = capacitance (F), V = voltage (V), E = energy (J)",
      assumptions: ["Capacitance must be greater than zero."],
      source: "Energy of a charged capacitor",
    },
    fields: [
      {
        key: "capacitance",
        label: "Capacitance (µF)",
        kind: "number",
        default: 100,
        min: 0,
      },
      { key: "voltage", label: "Voltage (V)", kind: "number", default: 10 },
    ],
    outputs: [
      { key: "energyJoules", label: "Energy", kind: "number", unit: "J" },
      { key: "energyMillijoules", label: "Energy", kind: "number", unit: "mJ" },
      { key: "chargeCoulombs", label: "Charge", kind: "number", unit: "C" },
    ],
    example: { capacitance: 100, voltage: 10 },
    compute: (input) => {
      const capacitance =
        assertPositive(n(input, "capacitance"), "Capacitance") * MICRO;
      const voltage = n(input, "voltage");
      const energy = requireFinite(
        0.5 * capacitance * voltage * voltage,
        "Energy",
      );
      return {
        energyJoules: energy,
        energyMillijoules: energy * 1000,
        chargeCoulombs: capacitance * voltage,
      };
    },
  }),

  defineCalculator({
    id: "series_capacitance_calculator",
    name: "Series capacitance calculator",
    slug: "series-capacitance",
    topic: "engineering",
    description:
      "Combine capacitances in series into one equivalent capacitance.",
    keywords: ["capacitors in series", "equivalent capacitance", "1/C total"],
    formula: {
      id: "electronics.series_capacitance",
      expression: "1/C_eq = 1/C₁ + 1/C₂ + … + 1/Cₙ",
      assumptions: [
        "Up to 50 capacitances per calculation.",
        "Each capacitance must be greater than zero.",
      ],
      source: "Series circuit rules for capacitors",
    },
    fields: [
      {
        key: "capacitances",
        label: "Capacitances (µF)",
        kind: "text",
        default: "10, 10",
        hint: "Comma-separated, up to 50 values.",
      },
    ],
    outputs: [
      {
        key: "equivalentCapacitance",
        label: "Equivalent capacitance",
        kind: "number",
        unit: "µF",
      },
      {
        key: "equivalentFarads",
        label: "Equivalent capacitance",
        kind: "number",
        unit: "F",
      },
      { key: "count", label: "Capacitors", kind: "integer" },
    ],
    example: { capacitances: "10, 10" },
    compute: (input) => {
      const values = positiveList(input, "capacitances", "Each capacitance");
      let reciprocal = 0;
      for (const value of values) reciprocal += 1 / value;
      const equivalentCapacitance = requireFinite(
        1 / reciprocal,
        "Equivalent capacitance",
      );
      return {
        equivalentCapacitance,
        equivalentFarads: equivalentCapacitance * MICRO,
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "parallel_capacitance_calculator",
    name: "Parallel capacitance calculator",
    slug: "parallel-capacitance",
    topic: "engineering",
    description:
      "Add capacitances in parallel into one equivalent capacitance.",
    keywords: ["capacitors in parallel", "equivalent capacitance", "C1 + C2"],
    formula: {
      id: "electronics.parallel_capacitance",
      expression: "C_eq = C₁ + C₂ + … + Cₙ",
      assumptions: [
        "Up to 50 capacitances per calculation.",
        "Each capacitance must not be negative.",
      ],
      source: "Parallel circuit rules for capacitors",
    },
    fields: [
      {
        key: "capacitances",
        label: "Capacitances (µF)",
        kind: "text",
        default: "10, 22",
        hint: "Comma-separated, up to 50 values.",
      },
    ],
    outputs: [
      {
        key: "equivalentCapacitance",
        label: "Equivalent capacitance",
        kind: "number",
        unit: "µF",
      },
      {
        key: "equivalentFarads",
        label: "Equivalent capacitance",
        kind: "number",
        unit: "F",
      },
      { key: "count", label: "Capacitors", kind: "integer" },
    ],
    example: { capacitances: "10, 22" },
    compute: (input) => {
      const values = inputNumberList(input, "capacitances", { max: 50 });
      let total = 0;
      for (const value of values) {
        if (value < 0)
          throw new Error("Each capacitance must not be negative.");
        total += value;
      }
      const equivalentCapacitance = requireFinite(
        total,
        "Equivalent capacitance",
      );
      return {
        equivalentCapacitance,
        equivalentFarads: equivalentCapacitance * MICRO,
        count: values.length,
      };
    },
  }),

  /* --------------------------- reactive circuits -------------------------- */
  defineCalculator({
    id: "rc_time_constant_calculator",
    name: "RC time constant calculator",
    slug: "rc-time-constant",
    topic: "engineering",
    description:
      "Find the RC time constant and cutoff frequency of a resistor-capacitor pair.",
    keywords: ["RC time constant", "tau = RC", "cutoff frequency", "RC filter"],
    formula: {
      id: "electronics.rc_time_constant",
      expression: "τ = R × C,  f_c = 1 ÷ (2πτ)",
      variables:
        "R = resistance (Ω), C = capacitance (F), τ = time constant (s), f_c = cutoff frequency (Hz)",
      assumptions: [
        "Resistance and capacitance must be greater than zero.",
        "Time to 99% charge is approximated by 5τ.",
      ],
      source: "First-order RC circuit theory",
    },
    fields: [
      {
        key: "resistance",
        label: "Resistance (Ω)",
        kind: "number",
        default: 10000,
        min: 0,
      },
      {
        key: "capacitance",
        label: "Capacitance (µF)",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "timeConstantSeconds",
        label: "Time constant τ",
        kind: "number",
        unit: "s",
      },
      {
        key: "cutoffFrequencyHz",
        label: "Cutoff frequency",
        kind: "number",
        unit: "Hz",
      },
      {
        key: "chargeTo99PercentSeconds",
        label: "Time to 99% charge (5τ)",
        kind: "number",
        unit: "s",
      },
    ],
    example: { resistance: 10000, capacitance: 100 },
    compute: (input) => {
      const resistance = assertPositive(n(input, "resistance"), "Resistance");
      const capacitance =
        assertPositive(n(input, "capacitance"), "Capacitance") * MICRO;
      const timeConstant = requireFinite(
        resistance * capacitance,
        "Time constant",
      );
      return {
        timeConstantSeconds: timeConstant,
        cutoffFrequencyHz: requireFinite(
          1 / (TWO_PI * timeConstant),
          "Cutoff frequency",
        ),
        chargeTo99PercentSeconds: 5 * timeConstant,
      };
    },
  }),

  defineCalculator({
    id: "rl_time_constant_calculator",
    name: "RL time constant calculator",
    slug: "rl-time-constant",
    topic: "engineering",
    description:
      "Find the RL time constant and cutoff frequency of an inductor-resistor pair.",
    keywords: [
      "RL time constant",
      "tau = L/R",
      "cutoff frequency",
      "RL filter",
    ],
    formula: {
      id: "electronics.rl_time_constant",
      expression: "τ = L ÷ R,  f_c = 1 ÷ (2πτ)",
      variables:
        "L = inductance (H), R = resistance (Ω), τ = time constant (s), f_c = cutoff frequency (Hz)",
      assumptions: [
        "Inductance and resistance must be greater than zero.",
        "The inductor is ideal (no winding resistance or saturation).",
      ],
      source: "First-order RL circuit theory",
    },
    fields: [
      {
        key: "inductance",
        label: "Inductance (H)",
        kind: "number",
        default: 0.1,
        min: 0,
      },
      {
        key: "resistance",
        label: "Resistance (Ω)",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "timeConstantSeconds",
        label: "Time constant τ",
        kind: "number",
        unit: "s",
      },
      {
        key: "timeConstantMilliseconds",
        label: "Time constant τ",
        kind: "number",
        unit: "ms",
      },
      {
        key: "cutoffFrequencyHz",
        label: "Cutoff frequency",
        kind: "number",
        unit: "Hz",
      },
    ],
    example: { inductance: 0.1, resistance: 100 },
    compute: (input) => {
      const inductance = assertPositive(n(input, "inductance"), "Inductance");
      const resistance = assertPositive(n(input, "resistance"), "Resistance");
      const timeConstant = requireFinite(
        inductance / resistance,
        "Time constant",
      );
      return {
        timeConstantSeconds: timeConstant,
        timeConstantMilliseconds: timeConstant * 1000,
        cutoffFrequencyHz: requireFinite(
          1 / (TWO_PI * timeConstant),
          "Cutoff frequency",
        ),
      };
    },
  }),

  defineCalculator({
    id: "inductive_reactance_calculator",
    name: "Inductive reactance calculator",
    slug: "inductive-reactance",
    topic: "engineering",
    description: "Find inductive reactance from frequency and inductance.",
    keywords: ["X_L", "inductive reactance", "2πfL", "inductor impedance"],
    formula: {
      id: "electronics.inductive_reactance",
      expression: "X_L = 2π × f × L",
      variables:
        "f = frequency (Hz), L = inductance (H), X_L = inductive reactance (Ω)",
      assumptions: [
        "Frequency and inductance must be greater than zero.",
        "The inductor is ideal.",
      ],
      source: "AC circuit theory",
    },
    fields: [
      {
        key: "frequency",
        label: "Frequency (Hz)",
        kind: "number",
        default: 1000,
        min: 0,
      },
      {
        key: "inductance",
        label: "Inductance (H)",
        kind: "number",
        default: 0.01,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "inductiveReactance",
        label: "Inductive reactance",
        kind: "number",
        unit: "Ω",
      },
      {
        key: "angularFrequency",
        label: "Angular frequency",
        kind: "number",
        unit: "rad/s",
      },
    ],
    example: { frequency: 1000, inductance: 0.01 },
    compute: (input) => {
      const frequency = assertPositive(n(input, "frequency"), "Frequency");
      const inductance = assertPositive(n(input, "inductance"), "Inductance");
      const angularFrequency = TWO_PI * frequency;
      return {
        inductiveReactance: requireFinite(
          angularFrequency * inductance,
          "Inductive reactance",
        ),
        angularFrequency,
      };
    },
  }),

  defineCalculator({
    id: "capacitive_reactance_calculator",
    name: "Capacitive reactance calculator",
    slug: "capacitive-reactance",
    topic: "engineering",
    description: "Find capacitive reactance from frequency and capacitance.",
    keywords: [
      "X_C",
      "capacitive reactance",
      "1/(2πfC)",
      "capacitor impedance",
    ],
    formula: {
      id: "electronics.capacitive_reactance",
      expression: "X_C = 1 ÷ (2π × f × C)",
      variables:
        "f = frequency (Hz), C = capacitance (F), X_C = capacitive reactance (Ω)",
      assumptions: [
        "Frequency and capacitance must be greater than zero.",
        "The capacitor is ideal.",
      ],
      source: "AC circuit theory",
    },
    fields: [
      {
        key: "frequency",
        label: "Frequency (Hz)",
        kind: "number",
        default: 1000,
        min: 0,
      },
      {
        key: "capacitance",
        label: "Capacitance (µF)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "capacitiveReactance",
        label: "Capacitive reactance",
        kind: "number",
        unit: "Ω",
      },
      {
        key: "angularFrequency",
        label: "Angular frequency",
        kind: "number",
        unit: "rad/s",
      },
    ],
    example: { frequency: 1000, capacitance: 1 },
    compute: (input) => {
      const frequency = assertPositive(n(input, "frequency"), "Frequency");
      const capacitance =
        assertPositive(n(input, "capacitance"), "Capacitance") * MICRO;
      const angularFrequency = TWO_PI * frequency;
      return {
        capacitiveReactance: requireFinite(
          1 / (angularFrequency * capacitance),
          "Capacitive reactance",
        ),
        angularFrequency,
      };
    },
  }),

  defineCalculator({
    id: "rlc_impedance_calculator",
    name: "RLC impedance calculator",
    slug: "rlc-impedance",
    topic: "engineering",
    description:
      "Analyze a series RLC circuit: impedance, phase angle, net reactance and resonance.",
    keywords: [
      "RLC",
      "impedance",
      "phase angle",
      "resonance",
      "series circuit",
    ],
    formula: {
      id: "electronics.rlc_impedance",
      expression:
        "X_L = 2πfL,  X_C = 1 ÷ (2πfC),  |Z| = √(R² + (X_L − X_C)²),  φ = atan2(X_L − X_C, R)",
      variables:
        "R = resistance (Ω), L = inductance (H), C = capacitance (F), f = frequency (Hz), φ = phase angle",
      assumptions: [
        "Series RLC circuit with ideal components.",
        "Resonance is reported when |X_L − X_C| is within a small relative tolerance of zero.",
      ],
      source: "AC circuit theory",
    },
    fields: [
      {
        key: "resistance",
        label: "Resistance (Ω)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "inductance",
        label: "Inductance (H)",
        kind: "number",
        default: 0.01,
        min: 0,
      },
      {
        key: "capacitance",
        label: "Capacitance (µF)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "frequency",
        label: "Frequency (Hz)",
        kind: "number",
        default: 1000,
        min: 0,
      },
    ],
    outputs: [
      { key: "impedance", label: "Impedance |Z|", kind: "number", unit: "Ω" },
      {
        key: "phaseAngleDegrees",
        label: "Phase angle φ",
        kind: "number",
        unit: "°",
      },
      {
        key: "netReactance",
        label: "Net reactance (X_L − X_C)",
        kind: "number",
        unit: "Ω",
      },
      {
        key: "resonantFrequency",
        label: "Resonant frequency",
        kind: "number",
        unit: "Hz",
      },
      { key: "circuitType", label: "Circuit behavior", kind: "text" },
    ],
    example: {
      resistance: 100,
      inductance: 0.01,
      capacitance: 10,
      frequency: 1000,
    },
    compute: (input) => {
      const resistance = assertNonNegative(
        n(input, "resistance"),
        "Resistance",
      );
      const inductance = assertPositive(n(input, "inductance"), "Inductance");
      const capacitance =
        assertPositive(n(input, "capacitance"), "Capacitance") * MICRO;
      const frequency = assertPositive(n(input, "frequency"), "Frequency");
      const angularFrequency = TWO_PI * frequency;
      const inductiveReactance = angularFrequency * inductance;
      const capacitiveReactance = 1 / (angularFrequency * capacitance);
      const netReactance = inductiveReactance - capacitiveReactance;
      const tolerance =
        1e-9 *
        Math.max(
          1,
          Math.abs(inductiveReactance),
          Math.abs(capacitiveReactance),
        );
      return {
        impedance: requireFinite(
          Math.hypot(resistance, netReactance),
          "Impedance",
        ),
        phaseAngleDegrees:
          (Math.atan2(netReactance, resistance) * 180) / Math.PI,
        netReactance,
        resonantFrequency: requireFinite(
          1 / (TWO_PI * Math.sqrt(inductance * capacitance)),
          "Resonant frequency",
        ),
        circuitType:
          Math.abs(netReactance) <= tolerance
            ? "Resonant"
            : netReactance > 0
              ? "Inductive"
              : "Capacitive",
      };
    },
  }),

  defineCalculator({
    id: "resonant_frequency_calculator",
    name: "Resonant frequency calculator",
    slug: "resonant-frequency",
    topic: "engineering",
    description: "Find the resonant frequency of an LC circuit.",
    keywords: ["LC resonance", "f = 1/(2π√LC)", "tuned circuit"],
    formula: {
      id: "electronics.resonant_frequency",
      expression: "f = 1 ÷ (2π√(L × C))",
      variables:
        "L = inductance (H), C = capacitance (F), f = resonant frequency (Hz)",
      assumptions: [
        "Inductance and capacitance must be greater than zero.",
        "Ideal lossless LC circuit.",
      ],
      source: "LC resonance condition",
    },
    fields: [
      {
        key: "inductance",
        label: "Inductance (H)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "capacitance",
        label: "Capacitance (µF)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "resonantFrequency",
        label: "Resonant frequency",
        kind: "number",
        unit: "Hz",
      },
      {
        key: "angularFrequency",
        label: "Angular frequency",
        kind: "number",
        unit: "rad/s",
      },
      { key: "periodSeconds", label: "Period", kind: "number", unit: "s" },
    ],
    example: { inductance: 1, capacitance: 1 },
    compute: (input) => {
      const inductance = assertPositive(n(input, "inductance"), "Inductance");
      const capacitance =
        assertPositive(n(input, "capacitance"), "Capacitance") * MICRO;
      const resonantFrequency = requireFinite(
        1 / (TWO_PI * Math.sqrt(inductance * capacitance)),
        "Resonant frequency",
      );
      return {
        resonantFrequency,
        angularFrequency: TWO_PI * resonantFrequency,
        periodSeconds: 1 / resonantFrequency,
      };
    },
  }),

  /* ----------------------------- power systems ---------------------------- */
  defineCalculator({
    id: "transformer_turns_ratio_calculator",
    name: "Transformer turns ratio calculator",
    slug: "transformer-turns-ratio",
    topic: "engineering",
    description:
      "Compute transformer turns ratio and secondary voltage from the primary voltage.",
    keywords: ["turns ratio", "transformer", "step-up", "step-down"],
    formula: {
      id: "electronics.transformer_turns_ratio",
      expression: "ratio = N_p ÷ N_s,  V_s = V_p × N_s ÷ N_p",
      variables:
        "N_p = primary turns, N_s = secondary turns, V_p = primary voltage (V), V_s = secondary voltage (V)",
      assumptions: [
        "Ideal transformer with no losses, leakage or load regulation.",
        "Turns are whole numbers greater than zero.",
        DESIGN_NOTE,
      ],
      source: "Ideal transformer relations",
    },
    fields: [
      {
        key: "primaryTurns",
        label: "Primary turns (N_p)",
        kind: "number",
        default: 500,
        step: 1,
        min: 1,
      },
      {
        key: "secondaryTurns",
        label: "Secondary turns (N_s)",
        kind: "number",
        default: 50,
        step: 1,
        min: 1,
      },
      {
        key: "primaryVoltage",
        label: "Primary voltage (V)",
        kind: "number",
        default: 120,
        min: 0,
      },
    ],
    outputs: [
      { key: "turnsRatio", label: "Turns ratio (N_p ÷ N_s)", kind: "number" },
      {
        key: "secondaryVoltage",
        label: "Secondary voltage",
        kind: "number",
        unit: "V",
      },
      {
        key: "voltsPerTurn",
        label: "Volts per turn",
        kind: "number",
        unit: "V",
      },
      { key: "transformerType", label: "Type", kind: "text" },
    ],
    example: { primaryTurns: 500, secondaryTurns: 50, primaryVoltage: 120 },
    compute: (input) => {
      const primaryTurns = inputInteger(input, "primaryTurns");
      const secondaryTurns = inputInteger(input, "secondaryTurns");
      assertPositive(primaryTurns, "Primary turns");
      assertPositive(secondaryTurns, "Secondary turns");
      const primaryVoltage = assertNonNegative(
        n(input, "primaryVoltage"),
        "Primary voltage",
      );
      return {
        turnsRatio: primaryTurns / secondaryTurns,
        secondaryVoltage: primaryVoltage * (secondaryTurns / primaryTurns),
        voltsPerTurn: primaryVoltage / primaryTurns,
        transformerType:
          secondaryTurns > primaryTurns
            ? "Step-up"
            : secondaryTurns < primaryTurns
              ? "Step-down"
              : "Isolation (1:1)",
      };
    },
  }),

  defineCalculator({
    id: "single_phase_power_calculator",
    name: "Single-phase power calculator",
    slug: "single-phase-power",
    topic: "engineering",
    description:
      "Compute single-phase real, apparent and reactive power from voltage, current and power factor.",
    keywords: [
      "single phase",
      "P = VI cos φ",
      "apparent power",
      "reactive power",
    ],
    formula: {
      id: "electronics.single_phase_power",
      expression: "P = V × I × cos φ,  S = V × I,  Q = S × sin φ",
      variables:
        "V = RMS voltage (V), I = RMS current (A), cos φ = power factor, P = real power (W), S = apparent power (VA), Q = reactive power (var)",
      assumptions: [
        "Sinusoidal AC with RMS voltage and current.",
        "Power factor is between 0 and 1.",
        DESIGN_NOTE,
      ],
      source: "Standard AC power definitions",
    },
    fields: [
      {
        key: "voltage",
        label: "Voltage (V)",
        kind: "number",
        default: 230,
        min: 0,
      },
      {
        key: "current",
        label: "Current (A)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "powerFactor",
        label: "Power factor",
        kind: "number",
        default: 0.9,
        min: 0,
        max: 1,
        step: 0.01,
      },
    ],
    outputs: [
      { key: "realPower", label: "Real power", kind: "number", unit: "W" },
      {
        key: "apparentPower",
        label: "Apparent power",
        kind: "number",
        unit: "VA",
      },
      {
        key: "reactivePower",
        label: "Reactive power",
        kind: "number",
        unit: "var",
      },
    ],
    example: { voltage: 230, current: 10, powerFactor: 0.9 },
    compute: (input) => {
      const voltage = assertNonNegative(n(input, "voltage"), "Voltage");
      const current = assertNonNegative(n(input, "current"), "Current");
      const powerFactor = assertRange(
        n(input, "powerFactor"),
        0,
        1,
        "Power factor",
      );
      const apparentPower = requireFinite(voltage * current, "Apparent power");
      return {
        realPower: apparentPower * powerFactor,
        apparentPower,
        reactivePower:
          apparentPower * Math.sqrt(Math.max(0, 1 - powerFactor ** 2)),
      };
    },
  }),

  defineCalculator({
    id: "three_phase_power_calculator",
    name: "Three-phase power calculator",
    slug: "three-phase-power",
    topic: "engineering",
    description:
      "Compute three-phase power from line voltage, line current and power factor.",
    keywords: [
      "three phase",
      "P = √3 VI cos φ",
      "line voltage",
      "line current",
    ],
    formula: {
      id: "electronics.three_phase_power",
      expression: "P = √3 × V_line × I_line × cos φ,  S = √3 × V_line × I_line",
      variables:
        "V_line = line-to-line RMS voltage (V), I_line = line current (A), cos φ = power factor",
      assumptions: [
        "Balanced three-phase load with sinusoidal waveforms.",
        "Voltage is line-to-line and current is line current.",
        "Power factor is between 0 and 1.",
        DESIGN_NOTE,
      ],
      source: "Standard three-phase power relations",
    },
    fields: [
      {
        key: "lineVoltage",
        label: "Line voltage (V)",
        kind: "number",
        default: 400,
        min: 0,
      },
      {
        key: "lineCurrent",
        label: "Line current (A)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "powerFactor",
        label: "Power factor",
        kind: "number",
        default: 0.9,
        min: 0,
        max: 1,
        step: 0.01,
      },
    ],
    outputs: [
      { key: "realPower", label: "Real power", kind: "number", unit: "W" },
      {
        key: "apparentPower",
        label: "Apparent power",
        kind: "number",
        unit: "VA",
      },
      {
        key: "reactivePower",
        label: "Reactive power",
        kind: "number",
        unit: "var",
      },
    ],
    example: { lineVoltage: 400, lineCurrent: 10, powerFactor: 0.9 },
    compute: (input) => {
      const lineVoltage = assertNonNegative(
        n(input, "lineVoltage"),
        "Line voltage",
      );
      const lineCurrent = assertNonNegative(
        n(input, "lineCurrent"),
        "Line current",
      );
      const powerFactor = assertRange(
        n(input, "powerFactor"),
        0,
        1,
        "Power factor",
      );
      const apparentPower = requireFinite(
        Math.sqrt(3) * lineVoltage * lineCurrent,
        "Apparent power",
      );
      return {
        realPower: apparentPower * powerFactor,
        apparentPower,
        reactivePower:
          apparentPower * Math.sqrt(Math.max(0, 1 - powerFactor ** 2)),
      };
    },
  }),

  defineCalculator({
    id: "power_factor_calculator",
    name: "Power factor calculator",
    slug: "power-factor",
    topic: "engineering",
    description:
      "Find the power factor, phase angle and reactive power from real and apparent power.",
    keywords: ["power factor", "PF = P/S", "phase angle", "reactive power"],
    formula: {
      id: "electronics.power_factor",
      expression: "PF = P ÷ S,  φ = acos(PF),  Q = √(S² − P²)",
      variables:
        "P = real power (W), S = apparent power (VA), PF = power factor, Q = reactive power (var)",
      assumptions: [
        "Apparent power must be greater than zero.",
        "Real power must be between zero and apparent power.",
        "Sinusoidal waveforms.",
      ],
      source: "Standard AC power definitions",
    },
    fields: [
      {
        key: "realPower",
        label: "Real power (W)",
        kind: "number",
        default: 1800,
        min: 0,
      },
      {
        key: "apparentPower",
        label: "Apparent power (VA)",
        kind: "number",
        default: 2000,
        min: 0,
      },
    ],
    outputs: [
      { key: "powerFactor", label: "Power factor", kind: "number" },
      {
        key: "phaseAngleDegrees",
        label: "Phase angle",
        kind: "number",
        unit: "°",
      },
      {
        key: "reactivePower",
        label: "Reactive power",
        kind: "number",
        unit: "var",
      },
    ],
    example: { realPower: 1800, apparentPower: 2000 },
    compute: (input) => {
      const realPower = assertNonNegative(n(input, "realPower"), "Real power");
      const apparentPower = assertPositive(
        n(input, "apparentPower"),
        "Apparent power",
      );
      if (realPower > apparentPower)
        throw new Error("Real power cannot exceed apparent power.");
      const powerFactor = realPower / apparentPower;
      return {
        powerFactor,
        phaseAngleDegrees: (Math.acos(powerFactor) * 180) / Math.PI,
        reactivePower: Math.sqrt(
          Math.max(0, apparentPower ** 2 - realPower ** 2),
        ),
      };
    },
  }),

  /* --------------------------- batteries and PV --------------------------- */
  defineCalculator({
    id: "battery_runtime_calculator",
    name: "Battery runtime calculator",
    slug: "battery-runtime",
    topic: "engineering",
    description:
      "Estimate battery runtime from capacity, load current and depth of discharge.",
    keywords: ["battery life", "runtime", "Ah", "depth of discharge"],
    formula: {
      id: "electronics.battery_runtime",
      expression: "t = (C × DoD ÷ 100) ÷ I",
      variables:
        "C = battery capacity (Ah), DoD = depth of discharge (%), I = load current (A), t = runtime (h)",
      assumptions: [
        "Constant load current and nominal capacity.",
        "Ignores the Peukert effect, temperature, aging and inverter losses.",
        DESIGN_NOTE,
      ],
      source: "Battery capacity definition",
    },
    fields: [
      {
        key: "capacityAh",
        label: "Battery capacity (Ah)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "loadCurrent",
        label: "Load current (A)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "depthOfDischarge",
        label: "Depth of discharge (%)",
        kind: "number",
        default: 80,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      { key: "runtimeHours", label: "Runtime", kind: "number", unit: "h" },
      { key: "runtimeMinutes", label: "Runtime", kind: "number", unit: "min" },
      {
        key: "usableCapacityAh",
        label: "Usable capacity",
        kind: "number",
        unit: "Ah",
      },
    ],
    example: { capacityAh: 100, loadCurrent: 5, depthOfDischarge: 80 },
    compute: (input) => {
      const capacity = assertPositive(
        n(input, "capacityAh"),
        "Battery capacity",
      );
      const loadCurrent = assertPositive(
        n(input, "loadCurrent"),
        "Load current",
      );
      const depth = assertRange(
        n(input, "depthOfDischarge"),
        0,
        100,
        "Depth of discharge",
      );
      const usableCapacityAh = capacity * (depth / 100);
      const runtimeHours = requireFinite(
        usableCapacityAh / loadCurrent,
        "Runtime",
      );
      return {
        runtimeHours,
        runtimeMinutes: runtimeHours * 60,
        usableCapacityAh,
      };
    },
  }),

  defineCalculator({
    id: "battery_capacity_calculator",
    name: "Battery capacity calculator",
    slug: "battery-capacity",
    topic: "engineering",
    description:
      "Find battery capacity in Ah, mAh and coulombs from discharge current and time.",
    keywords: ["battery capacity", "Ah = A × h", "mAh", "coulombs"],
    formula: {
      id: "electronics.battery_capacity",
      expression: "C = I × t",
      variables:
        "I = discharge current (A), t = time (h), C = capacity (Ah); 1 Ah = 3600 C",
      assumptions: [
        "Constant current over the whole time period.",
        "Current and time must not be negative.",
        DESIGN_NOTE,
      ],
      source: "Ampere-hour definition",
    },
    fields: [
      {
        key: "dischargeCurrent",
        label: "Discharge current (A)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "timeHours",
        label: "Time (h)",
        kind: "number",
        default: 4,
        min: 0,
      },
    ],
    outputs: [
      { key: "capacityAh", label: "Capacity", kind: "number", unit: "Ah" },
      { key: "capacityMah", label: "Capacity", kind: "number", unit: "mAh" },
      { key: "chargeCoulombs", label: "Charge", kind: "number", unit: "C" },
    ],
    example: { dischargeCurrent: 5, timeHours: 4 },
    compute: (input) => {
      const current = assertNonNegative(
        n(input, "dischargeCurrent"),
        "Discharge current",
      );
      const time = assertNonNegative(n(input, "timeHours"), "Time");
      const capacityAh = requireFinite(current * time, "Capacity");
      return {
        capacityAh,
        capacityMah: capacityAh * 1000,
        chargeCoulombs: capacityAh * 3600,
      };
    },
  }),

  defineCalculator({
    id: "voltage_drop_calculator",
    name: "Electrical voltage drop calculator",
    slug: "voltage-drop",
    topic: "engineering",
    description:
      "Estimate voltage drop and power loss along a two-wire conductor run.",
    keywords: [
      "voltage drop",
      "cable loss",
      "conductor resistance",
      "V = 2IRL",
    ],
    formula: {
      id: "electronics.voltage_drop",
      expression:
        "V_drop = 2 × I × L × R_per_length,  P_loss = I² × 2 × L × R_per_length",
      variables:
        "I = current (A), L = one-way run length (m), R_per_length = conductor resistance (Ω/km), V_drop = voltage drop (V)",
      assumptions: [
        "Single-phase two-wire circuit: the drop counts the outgoing and return conductors.",
        "Conductor resistance is constant (typically the 20 °C value); reactance is ignored.",
        "A drop larger than the supply voltage indicates unrealistic inputs.",
        DESIGN_NOTE,
      ],
      source: "Ohm's law applied to a two-wire conductor run",
    },
    fields: [
      {
        key: "current",
        label: "Current (A)",
        kind: "number",
        default: 16,
        min: 0,
      },
      {
        key: "runLength",
        label: "One-way run length (m)",
        kind: "number",
        default: 30,
        min: 0,
      },
      {
        key: "resistancePerKm",
        label: "Conductor resistance (Ω/km)",
        kind: "number",
        default: 7.41,
        min: 0,
        hint: "For example 7.41 Ω/km for 2.5 mm² copper at 20 °C.",
      },
      {
        key: "supplyVoltage",
        label: "Supply voltage (V)",
        kind: "number",
        default: 230,
        min: 0,
      },
    ],
    outputs: [
      { key: "voltageDrop", label: "Voltage drop", kind: "number", unit: "V" },
      {
        key: "voltageDropPercent",
        label: "Voltage drop",
        kind: "number",
        unit: "%",
      },
      {
        key: "voltageAtLoad",
        label: "Voltage at load",
        kind: "number",
        unit: "V",
      },
      { key: "powerLoss", label: "Power loss", kind: "number", unit: "W" },
    ],
    example: {
      current: 16,
      runLength: 30,
      resistancePerKm: 7.41,
      supplyVoltage: 230,
    },
    compute: (input) => {
      const current = assertNonNegative(n(input, "current"), "Current");
      const length = assertPositive(n(input, "runLength"), "Run length");
      const resistancePerKm = assertPositive(
        n(input, "resistancePerKm"),
        "Conductor resistance",
      );
      const supplyVoltage = assertPositive(
        n(input, "supplyVoltage"),
        "Supply voltage",
      );
      const loopResistance = 2 * (length / 1000) * resistancePerKm;
      const voltageDrop = requireFinite(
        current * loopResistance,
        "Voltage drop",
      );
      return {
        voltageDrop,
        voltageDropPercent: (voltageDrop / supplyVoltage) * 100,
        voltageAtLoad: supplyVoltage - voltageDrop,
        powerLoss: requireFinite(
          current * current * loopResistance,
          "Power loss",
        ),
      };
    },
  }),

  defineCalculator({
    id: "solar_panel_energy_output_calculator",
    name: "Solar panel energy output calculator",
    slug: "solar-panel-energy-output",
    topic: "engineering",
    description:
      "Estimate daily and annual solar panel energy from irradiance, area, efficiency and sun hours.",
    keywords: ["solar panel output", "PV energy", "kWh per day", "irradiance"],
    formula: {
      id: "electronics.solar_panel_energy_output",
      expression: "P = G × A × η,  E_day = P × h_sun,  E_year = E_day × 365",
      variables:
        "G = irradiance (W/m²), A = panel area (m²), η = efficiency (fraction), h_sun = equivalent sun hours (h)",
      assumptions: [
        "Equivalent sun hours already average the irradiance over the day.",
        "Efficiency is the effective output efficiency; temperature, soiling, shading and inverter losses are not modelled separately.",
        DESIGN_NOTE,
      ],
      source: "Standard photovoltaic energy estimate",
    },
    fields: [
      {
        key: "irradiance",
        label: "Irradiance (W/m²)",
        kind: "number",
        default: 1000,
        min: 0,
      },
      {
        key: "panelArea",
        label: "Panel area (m²)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "efficiency",
        label: "Efficiency (%)",
        kind: "number",
        default: 20,
        min: 0,
        max: 100,
      },
      {
        key: "sunHours",
        label: "Equivalent sun hours (h)",
        kind: "number",
        default: 5,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "dailyEnergyWh",
        label: "Daily energy",
        kind: "number",
        unit: "Wh",
      },
      {
        key: "dailyEnergyKWh",
        label: "Daily energy",
        kind: "number",
        unit: "kWh",
      },
      {
        key: "instantaneousPowerW",
        label: "Power at given irradiance",
        kind: "number",
        unit: "W",
      },
      {
        key: "annualEnergyKWh",
        label: "Annual energy (365 identical days)",
        kind: "number",
        unit: "kWh",
      },
    ],
    example: { irradiance: 1000, panelArea: 2, efficiency: 20, sunHours: 5 },
    compute: (input) => {
      const irradiance = assertNonNegative(
        n(input, "irradiance"),
        "Irradiance",
      );
      const area = assertPositive(n(input, "panelArea"), "Panel area");
      const efficiency =
        assertRange(n(input, "efficiency"), 0, 100, "Efficiency") / 100;
      const sunHours = assertNonNegative(n(input, "sunHours"), "Sun hours");
      const instantaneousPowerW = requireFinite(
        irradiance * area * efficiency,
        "Power",
      );
      const dailyEnergyWh = requireFinite(
        instantaneousPowerW * sunHours,
        "Daily energy",
      );
      return {
        dailyEnergyWh,
        dailyEnergyKWh: dailyEnergyWh / 1000,
        instantaneousPowerW,
        annualEnergyKWh: (dailyEnergyWh * 365) / 1000,
      };
    },
  }),
];
