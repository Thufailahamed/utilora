/** Unit families used by calculator groups. Factors convert to the base unit. */

export type UnitFamily =
  | "length"
  | "mass"
  | "area"
  | "volume"
  | "time"
  | "speed"
  | "pressure"
  | "energy"
  | "power"
  | "force"
  | "angle"
  | "data"
  | "temperature";

export type UnitInfo = { factor: number; label: string };

const length: Record<string, UnitInfo> = {
  m: { factor: 1, label: "Meters (m)" },
  km: { factor: 1000, label: "Kilometers (km)" },
  cm: { factor: 0.01, label: "Centimeters (cm)" },
  mm: { factor: 0.001, label: "Millimeters (mm)" },
  in: { factor: 0.0254, label: "Inches (in)" },
  ft: { factor: 0.3048, label: "Feet (ft)" },
  yd: { factor: 0.9144, label: "Yards (yd)" },
  mi: { factor: 1609.344, label: "Miles (mi)" },
  nmi: { factor: 1852, label: "Nautical miles (nmi)" },
};

const mass: Record<string, UnitInfo> = {
  kg: { factor: 1, label: "Kilograms (kg)" },
  g: { factor: 0.001, label: "Grams (g)" },
  mg: { factor: 1e-6, label: "Milligrams (mg)" },
  t: { factor: 1000, label: "Metric tonnes (t)" },
  lb: { factor: 0.45359237, label: "Pounds (lb)" },
  oz: { factor: 0.028349523125, label: "Ounces (oz)" },
  st: { factor: 6.35029318, label: "Stone (st)" },
};

const area: Record<string, UnitInfo> = {
  m2: { factor: 1, label: "Square meters (m²)" },
  cm2: { factor: 0.0001, label: "Square centimeters (cm²)" },
  mm2: { factor: 1e-6, label: "Square millimeters (mm²)" },
  km2: { factor: 1e6, label: "Square kilometers (km²)" },
  in2: { factor: 0.00064516, label: "Square inches (in²)" },
  ft2: { factor: 0.09290304, label: "Square feet (ft²)" },
  yd2: { factor: 0.83612736, label: "Square yards (yd²)" },
  acre: { factor: 4046.8564224, label: "Acres" },
  ha: { factor: 10000, label: "Hectares (ha)" },
};

const volume: Record<string, UnitInfo> = {
  m3: { factor: 1, label: "Cubic meters (m³)" },
  L: { factor: 0.001, label: "Liters (L)" },
  mL: { factor: 1e-6, label: "Milliliters (mL)" },
  cm3: { factor: 1e-6, label: "Cubic centimeters (cm³)" },
  in3: { factor: 0.000016387064, label: "Cubic inches (in³)" },
  ft3: { factor: 0.028316846592, label: "Cubic feet (ft³)" },
  yd3: { factor: 0.764554857984, label: "Cubic yards (yd³)" },
  galUS: { factor: 0.003785411784, label: "US gallons" },
  qtUS: { factor: 0.000946352946, label: "US quarts" },
  ptUS: { factor: 0.000473176473, label: "US pints" },
  cupUS: { factor: 0.0002365882365, label: "US cups" },
  flOzUS: { factor: 0.0000295735295625, label: "US fluid ounces" },
};

const time: Record<string, UnitInfo> = {
  s: { factor: 1, label: "Seconds (s)" },
  min: { factor: 60, label: "Minutes (min)" },
  h: { factor: 3600, label: "Hours (h)" },
  day: { factor: 86400, label: "Days" },
  week: { factor: 604800, label: "Weeks" },
};

const speed: Record<string, UnitInfo> = {
  "m/s": { factor: 1, label: "Meters per second (m/s)" },
  "km/h": { factor: 1000 / 3600, label: "Kilometers per hour (km/h)" },
  mph: { factor: 1609.344 / 3600, label: "Miles per hour (mph)" },
  kn: { factor: 1852 / 3600, label: "Knots (kn)" },
  "ft/s": { factor: 0.3048, label: "Feet per second (ft/s)" },
};

const pressure: Record<string, UnitInfo> = {
  Pa: { factor: 1, label: "Pascals (Pa)" },
  kPa: { factor: 1000, label: "Kilopascals (kPa)" },
  MPa: { factor: 1e6, label: "Megapascals (MPa)" },
  bar: { factor: 100000, label: "Bar" },
  atm: { factor: 101325, label: "Atmospheres (atm)" },
  psi: { factor: 6894.757293168, label: "Pounds per square inch (psi)" },
  mmHg: { factor: 133.322387415, label: "Millimeters of mercury (mmHg)" },
};

const energy: Record<string, UnitInfo> = {
  J: { factor: 1, label: "Joules (J)" },
  kJ: { factor: 1000, label: "Kilojoules (kJ)" },
  cal: { factor: 4.184, label: "Calories (cal)" },
  kcal: { factor: 4184, label: "Kilocalories (kcal)" },
  Wh: { factor: 3600, label: "Watt-hours (Wh)" },
  kWh: { factor: 3.6e6, label: "Kilowatt-hours (kWh)" },
  BTU: { factor: 1055.05585262, label: "British thermal units (BTU)" },
};

const power: Record<string, UnitInfo> = {
  W: { factor: 1, label: "Watts (W)" },
  kW: { factor: 1000, label: "Kilowatts (kW)" },
  MW: { factor: 1e6, label: "Megawatts (MW)" },
  hp: { factor: 745.6998715822702, label: "Mechanical horsepower (hp)" },
  "BTU/h": { factor: 0.29307107017222, label: "BTU per hour" },
};

const force: Record<string, UnitInfo> = {
  N: { factor: 1, label: "Newtons (N)" },
  kN: { factor: 1000, label: "Kilonewtons (kN)" },
  kgf: { factor: 9.80665, label: "Kilogram-force (kgf)" },
  lbf: { factor: 4.4482216152605, label: "Pounds-force (lbf)" },
};

const angle: Record<string, UnitInfo> = {
  deg: { factor: Math.PI / 180, label: "Degrees (°)" },
  rad: { factor: 1, label: "Radians (rad)" },
  grad: { factor: Math.PI / 200, label: "Gradians (grad)" },
  turn: { factor: Math.PI * 2, label: "Turns" },
};

const data: Record<string, UnitInfo> = {
  B: { factor: 1, label: "Bytes (B)" },
  KB: { factor: 1000, label: "Kilobytes (KB, decimal)" },
  MB: { factor: 1e6, label: "Megabytes (MB, decimal)" },
  GB: { factor: 1e9, label: "Gigabytes (GB, decimal)" },
  KiB: { factor: 1024, label: "Kibibytes (KiB)" },
  MiB: { factor: 1024 ** 2, label: "Mebibytes (MiB)" },
  GiB: { factor: 1024 ** 3, label: "Gibibytes (GiB)" },
};

// Temperature is affine, not a factor; handled explicitly below.
const temperature: Record<string, UnitInfo> = {
  C: { factor: 1, label: "Celsius (°C)" },
  F: { factor: 1, label: "Fahrenheit (°F)" },
  K: { factor: 1, label: "Kelvin (K)" },
};

export const UNIT_FAMILIES: Record<UnitFamily, Record<string, UnitInfo>> = {
  length,
  mass,
  area,
  volume,
  time,
  speed,
  pressure,
  energy,
  power,
  force,
  angle,
  data,
  temperature,
};

export function unitOptions(family: UnitFamily): string[] {
  return Object.keys(UNIT_FAMILIES[family]);
}

export function unitLabel(family: UnitFamily, unit: string): string {
  const info = UNIT_FAMILIES[family][unit];
  if (!info) throw new Error(`Unknown ${family} unit “${unit}”.`);
  return info.label;
}

export function convertUnitValue(
  value: number,
  family: UnitFamily,
  from: string,
  to: string,
): number {
  if (!Number.isFinite(value))
    throw new Error("Value must be a finite number.");
  if (family === "temperature") {
    const units = UNIT_FAMILIES.temperature;
    if (!units[from] || !units[to])
      throw new Error("Unknown temperature unit.");
    const celsius =
      from === "C"
        ? value
        : from === "F"
          ? ((value - 32) * 5) / 9
          : value - 273.15;
    if (celsius < -273.15)
      throw new Error("Temperature is below absolute zero.");
    return to === "C"
      ? celsius
      : to === "F"
        ? (celsius * 9) / 5 + 32
        : celsius + 273.15;
  }
  const units = UNIT_FAMILIES[family];
  const source = units[from];
  const target = units[to];
  if (!source || !target) throw new Error(`Unknown ${family} unit.`);
  return (value * source.factor) / target.factor;
}
