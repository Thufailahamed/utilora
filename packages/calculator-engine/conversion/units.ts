/** Central unit and quantity registry for the conversion platform. */
import { Rational, type RatioInput } from "./rational.ts";

export type UnitSystem =
  | "SI"
  | "metric"
  | "imperial"
  | "US customary"
  | "regional"
  | "digital"
  | "astronomical"
  | "other";

export type UnitDefinition = {
  id: string;
  quantity: string;
  label: string;
  symbol: string;
  factor: RatioInput;
  offset?: RatioInput;
  aliases: readonly string[];
  system: UnitSystem;
  approximate?: boolean;
  reciprocal?: boolean;
  toBase?: (value: number) => number;
  fromBase?: (value: number) => number;
  note?: string;
};

export type QuantityDefinition = {
  id: string;
  name: string;
  description: string;
  baseUnit: string;
  formula: string;
  assumptions: readonly string[];
  units: readonly UnitDefinition[];
};

type UnitOptions = {
  offset?: RatioInput;
  aliases?: readonly string[];
  system?: UnitSystem;
  approximate?: boolean;
  reciprocal?: boolean;
  toBase?: (value: number) => number;
  fromBase?: (value: number) => number;
  note?: string;
};

function unit(
  quantity: string,
  id: string,
  label: string,
  symbol: string,
  factor: RatioInput,
  options: UnitOptions = {},
): UnitDefinition {
  return {
    id,
    quantity,
    label,
    symbol,
    factor,
    ...(options.offset === undefined ? {} : { offset: options.offset }),
    aliases: options.aliases ?? [],
    system: options.system ?? "SI",
    ...(options.approximate ? { approximate: true } : {}),
    ...(options.reciprocal ? { reciprocal: true } : {}),
    ...(options.toBase ? { toBase: options.toBase } : {}),
    ...(options.fromBase ? { fromBase: options.fromBase } : {}),
    ...(options.note ? { note: options.note } : {}),
  };
}

function quantity(input: {
  id: string;
  name: string;
  description: string;
  baseUnit: string;
  formula: string;
  assumptions?: readonly string[];
  units: readonly UnitDefinition[];
}): QuantityDefinition {
  if (!input.units.some((item) => item.id === input.baseUnit))
    throw new Error(`Quantity ${input.id} is missing its base unit.`);
  const ids = new Set(input.units.map((item) => item.id));
  if (ids.size !== input.units.length)
    throw new Error(`Quantity ${input.id} has duplicate unit ids.`);
  return { ...input, assumptions: input.assumptions ?? [] };
}

/* Approximate transcendental factors are written to 17 significant digits. */
const PI = Math.PI;
const TAU = 2 * Math.PI;

export const QUANTITIES: readonly QuantityDefinition[] = [
  quantity({
    id: "length",
    name: "Length",
    description:
      "Length, distance, altitude and other one-dimensional measures.",
    baseUnit: "m",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "Astronomical units use the IAU 2012 definition of the astronomical unit.",
    ],
    units: [
      unit("length", "m", "Meters", "m", "1", {
        aliases: ["meter", "metre", "metres"],
      }),
      unit("length", "km", "Kilometers", "km", "1000", {
        aliases: ["kilometer", "kilometre"],
      }),
      unit("length", "cm", "Centimeters", "cm", "0.01", {
        aliases: ["centimeter", "centimetre"],
      }),
      unit("length", "mm", "Millimeters", "mm", "0.001", {
        aliases: ["millimeter", "millimetre"],
      }),
      unit("length", "um", "Micrometers", "µm", "0.000001", {
        aliases: ["micrometer", "micron"],
      }),
      unit("length", "nm", "Nanometers", "nm", "1e-9"),
      unit("length", "angstrom", "Ångströms", "Å", "1e-10", {
        aliases: ["angstrom"],
      }),
      unit("length", "mi", "Miles", "mi", "1609.344", {
        system: "US customary",
        aliases: ["mile"],
      }),
      unit("length", "yd", "Yards", "yd", "0.9144", {
        system: "imperial",
        aliases: ["yard"],
      }),
      unit("length", "ft", "Feet", "ft", "0.3048", {
        system: "imperial",
        aliases: ["foot"],
      }),
      unit("length", "in", "Inches", "in", "0.0254", {
        system: "imperial",
        aliases: ["inch"],
      }),
      unit("length", "nmi", "Nautical miles", "nmi", "1852", {
        aliases: ["nautical mile"],
      }),
      unit("length", "fathom", "Fathoms", "ftm", "1.8288", {
        system: "imperial",
      }),
      unit("length", "rod", "Rods", "rd", "5.0292", {
        system: "imperial",
        aliases: ["perch", "pole"],
      }),
      unit("length", "chain", "Chains", "ch", "20.1168", {
        system: "imperial",
      }),
      unit("length", "furlong", "Furlongs", "fur", "201.168", {
        system: "imperial",
      }),
      unit("length", "league", "Leagues", "lea", "4828.032", {
        system: "imperial",
      }),
      unit("length", "mil", "Mils", "mil", "0.0000254", { system: "imperial" }),
      unit("length", "AU", "Astronomical units", "AU", "149597870700", {
        system: "astronomical",
      }),
      unit("length", "ly", "Light-years", "ly", "9460730472580800", {
        system: "astronomical",
      }),
      unit("length", "pc", "Parsecs", "pc", "30856775814913673", {
        system: "astronomical",
        approximate: true,
      }),
    ],
  }),
  quantity({
    id: "area",
    name: "Area",
    description: "Area, land area and surface measurements.",
    baseUnit: "m2",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("area", "m2", "Square meters", "m²", "1", {
        aliases: ["square metre", "sqm"],
      }),
      unit("area", "km2", "Square kilometers", "km²", "1000000", {
        aliases: ["square kilometre"],
      }),
      unit("area", "cm2", "Square centimeters", "cm²", "0.0001"),
      unit("area", "mm2", "Square millimeters", "mm²", "0.000001"),
      unit("area", "ha", "Hectares", "ha", "10000", { system: "metric" }),
      unit("area", "are", "Ares", "a", "100", { system: "metric" }),
      unit("area", "acre", "Acres", "ac", "4046.8564224", {
        system: "US customary",
      }),
      unit("area", "ft2", "Square feet", "ft²", "0.09290304", {
        system: "imperial",
        aliases: ["square foot", "sqft"],
      }),
      unit("area", "in2", "Square inches", "in²", "0.00064516", {
        system: "imperial",
      }),
      unit("area", "yd2", "Square yards", "yd²", "0.83612736", {
        system: "imperial",
      }),
      unit("area", "mi2", "Square miles", "mi²", "2589988.110336", {
        system: "US customary",
      }),
      unit("area", "rood", "Roods", "rood", "1011.7141056", {
        system: "imperial",
        note: "One rood is one quarter of an acre.",
      }),
      unit("area", "perch", "Perches", "perch", "25.29285264", {
        system: "imperial",
        aliases: ["square rod", "rod²"],
        note: "A perch of area is one square rod using the international yard.",
      }),
      unit("area", "section", "Sections", "section", "2589988.110336", {
        system: "US customary",
        note: "One section is one square mile.",
      }),
      unit("area", "township", "Townships", "twp", "93239571.972096", {
        system: "US customary",
        note: "One township is 36 sections.",
      }),
      unit("area", "barn", "Barns", "b", "1e-28", { system: "other" }),
    ],
  }),
  quantity({
    id: "volume",
    name: "Volume",
    description:
      "Volume and capacity, including distinct US and imperial measures.",
    baseUnit: "m3",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "US and imperial gallons, pints, quarts and fluid ounces are different sizes and are labelled separately.",
      "US legal cup is 240 mL; US customary cup is 236.5882365 mL.",
    ],
    units: [
      unit("volume", "m3", "Cubic meters", "m³", "1"),
      unit("volume", "L", "Liters", "L", "0.001", {
        system: "metric",
        aliases: ["litre"],
      }),
      unit("volume", "mL", "Milliliters", "mL", "0.000001", {
        system: "metric",
        aliases: ["millilitre"],
      }),
      unit("volume", "cm3", "Cubic centimeters", "cm³", "0.000001", {
        aliases: ["cc"],
      }),
      unit("volume", "in3", "Cubic inches", "in³", "0.000016387064", {
        system: "imperial",
      }),
      unit("volume", "ft3", "Cubic feet", "ft³", "0.028316846592", {
        system: "imperial",
      }),
      unit("volume", "yd3", "Cubic yards", "yd³", "0.764554857984", {
        system: "imperial",
      }),
      unit("volume", "galUS", "US gallons", "US gal", "0.003785411784", {
        system: "US customary",
        aliases: ["gallon", "gal"],
      }),
      unit("volume", "galUK", "Imperial gallons", "imp gal", "0.00454609", {
        system: "imperial",
        aliases: ["imperial gallon", "uk gallon"],
      }),
      unit("volume", "qtUS", "US quarts", "US qt", "0.000946352946", {
        system: "US customary",
      }),
      unit("volume", "qtUK", "Imperial quarts", "imp qt", "0.0011365225", {
        system: "imperial",
      }),
      unit("volume", "ptUS", "US pints", "US pt", "0.000473176473", {
        system: "US customary",
      }),
      unit("volume", "ptUK", "Imperial pints", "imp pt", "0.00056826125", {
        system: "imperial",
      }),
      unit("volume", "cupUS", "US cups", "US cup", "0.0002365882365", {
        system: "US customary",
      }),
      unit("volume", "cupUSLegal", "US legal cups", "US legal cup", "0.00024", {
        system: "US customary",
        note: "Used on US nutrition labels.",
      }),
      unit("volume", "cupMetric", "Metric cups", "metric cup", "0.00025", {
        system: "metric",
      }),
      unit(
        "volume",
        "flOzUS",
        "US fluid ounces",
        "US fl oz",
        "0.0000295735295625",
        { system: "US customary" },
      ),
      unit(
        "volume",
        "flOzUK",
        "Imperial fluid ounces",
        "imp fl oz",
        "0.0000284130625",
        { system: "imperial" },
      ),
      unit(
        "volume",
        "tbspUS",
        "US tablespoons",
        "US tbsp",
        "0.00001478676478125",
        { system: "US customary" },
      ),
      unit("volume", "tspUS", "US teaspoons", "US tsp", "0.00000492892159375", {
        system: "US customary",
      }),
      unit(
        "volume",
        "tbspMetric",
        "Metric tablespoons",
        "metric tbsp",
        "0.000015",
        { system: "metric" },
      ),
      unit(
        "volume",
        "tspMetric",
        "Metric teaspoons",
        "metric tsp",
        "0.000005",
        { system: "metric" },
      ),
      unit("volume", "bblOil", "Oil barrels", "bbl", "0.158987294928", {
        system: "US customary",
      }),
      unit("volume", "buUS", "US bushels", "bu", "0.03523907016688", {
        system: "US customary",
      }),
      unit("volume", "acreFt", "Acre-feet", "acre·ft", "1233.48183754752", {
        system: "US customary",
      }),
    ],
  }),
  quantity({
    id: "mass",
    name: "Mass",
    description: "Mass and weight measures.",
    baseUnit: "kg",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "“Weight” in everyday use is treated as mass; local gravity is not applied.",
    ],
    units: [
      unit("mass", "kg", "Kilograms", "kg", "1"),
      unit("mass", "g", "Grams", "g", "0.001"),
      unit("mass", "mg", "Milligrams", "mg", "0.000001"),
      unit("mass", "ug", "Micrograms", "µg", "1e-9"),
      unit("mass", "t", "Metric tonnes", "t", "1000", {
        system: "metric",
        aliases: ["tonne"],
      }),
      unit("mass", "lb", "Pounds", "lb", "0.45359237", {
        system: "US customary",
        aliases: ["pound"],
      }),
      unit("mass", "oz", "Ounces", "oz", "0.028349523125", {
        system: "US customary",
        aliases: ["ounce"],
      }),
      unit("mass", "st", "Stone", "st", "6.35029318", { system: "imperial" }),
      unit("mass", "tonUS", "Short tons", "short ton", "907.18474", {
        system: "US customary",
      }),
      unit("mass", "tonUK", "Long tons", "long ton", "1016.0469088", {
        system: "imperial",
      }),
      unit("mass", "carat", "Carats", "ct", "0.0002"),
      unit("mass", "grain", "Grains", "gr", "0.00006479891", {
        system: "imperial",
      }),
    ],
  }),
  quantity({
    id: "temperature",
    name: "Temperature",
    description: "Absolute temperature scales. Offsets are applied.",
    baseUnit: "K",
    formula:
      "kelvin = value × source factor + source offset; target = (kelvin − target offset) ÷ target factor",
    assumptions: ["Absolute zero is 0 K, −273.15 °C, −459.67 °F and 0 °R."],
    units: [
      unit("temperature", "K", "Kelvin", "K", "1"),
      unit("temperature", "C", "Celsius", "°C", "1", { offset: "273.15" }),
      unit("temperature", "F", "Fahrenheit", "°F", "5/9", {
        offset: "45967/180",
        system: "US customary",
      }),
      unit("temperature", "R", "Rankine", "°R", "5/9", {
        system: "US customary",
      }),
    ],
  }),
  quantity({
    id: "temperature_difference",
    name: "Temperature difference",
    description: "Temperature intervals, without the absolute-scale offset.",
    baseUnit: "K",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "A difference is not an absolute temperature: 10 °C difference equals 18 °F difference.",
    ],
    units: [
      unit("temperature_difference", "K", "Kelvin difference", "K", "1"),
      unit("temperature_difference", "C", "Celsius difference", "°C", "1"),
      unit(
        "temperature_difference",
        "F",
        "Fahrenheit difference",
        "°F",
        "5/9",
        { system: "US customary" },
      ),
      unit("temperature_difference", "R", "Rankine difference", "°R", "5/9", {
        system: "US customary",
      }),
    ],
  }),
  quantity({
    id: "time",
    name: "Time",
    description:
      "Durations. Months and years are not included because they have no fixed length.",
    baseUnit: "s",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "A Julian year is exactly 365.25 days; a tropical year is about 365.24219 days.",
    ],
    units: [
      unit("time", "s", "Seconds", "s", "1"),
      unit("time", "ms", "Milliseconds", "ms", "0.001"),
      unit("time", "us", "Microseconds", "µs", "0.000001"),
      unit("time", "ns", "Nanoseconds", "ns", "1e-9"),
      unit("time", "min", "Minutes", "min", "60"),
      unit("time", "h", "Hours", "h", "3600"),
      unit("time", "day", "Days", "d", "86400"),
      unit("time", "week", "Weeks", "wk", "604800"),
      unit("time", "fortnight", "Fortnights", "fortnight", "1209600"),
      unit("time", "yearJulian", "Julian years", "a", "31557600", {
        system: "other",
      }),
      unit(
        "time",
        "yearTropical",
        "Tropical years",
        "tropical a",
        "31556925.216",
        { system: "other", approximate: true },
      ),
    ],
  }),
  quantity({
    id: "speed",
    name: "Speed",
    description: "Speed and velocity.",
    baseUnit: "m/s",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("speed", "m/s", "Meters per second", "m/s", "1"),
      unit(
        "speed",
        "km/h",
        "Kilometers per hour",
        "km/h",
        "0.2777777777777777777777777778",
      ),
      unit("speed", "km/s", "Kilometers per second", "km/s", "1000"),
      unit("speed", "mph", "Miles per hour", "mph", "0.44704", {
        system: "US customary",
      }),
      unit("speed", "kn", "Knots", "kn", "0.5144444444444444444444444444", {
        aliases: ["knot"],
      }),
      unit("speed", "ft/s", "Feet per second", "ft/s", "0.3048", {
        system: "imperial",
      }),
      unit("speed", "mi/min", "Miles per minute", "mi/min", "26.8224", {
        system: "US customary",
      }),
      unit("speed", "c", "Speed of light in vacuum", "c", "299792458", {
        system: "other",
        note: "Exact by definition.",
      }),
    ],
  }),
  quantity({
    id: "acceleration",
    name: "Acceleration",
    description: "Linear acceleration.",
    baseUnit: "m/s2",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("acceleration", "m/s2", "Meters per second squared", "m/s²", "1"),
      unit(
        "acceleration",
        "ft/s2",
        "Feet per second squared",
        "ft/s²",
        "0.3048",
        { system: "imperial" },
      ),
      unit("acceleration", "gal", "Gals", "Gal", "0.01", {
        aliases: ["galileo"],
      }),
      unit("acceleration", "g0", "Standard gravity", "g₀", "9.80665", {
        aliases: ["g-force", "g"],
      }),
    ],
  }),
  quantity({
    id: "angle",
    name: "Angle",
    description: "Plane angle.",
    baseUnit: "rad",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "Degree and gradian factors include π and are displayed to double precision.",
    ],
    units: [
      unit("angle", "rad", "Radians", "rad", "1"),
      unit("angle", "deg", "Degrees", "°", String(PI / 180), {
        aliases: ["degree"],
      }),
      unit("angle", "grad", "Gradians", "grad", String(PI / 200), {
        system: "metric",
      }),
      unit("angle", "turn", "Turns", "turn", String(TAU)),
      unit("angle", "arcmin", "Arcminutes", "′", String(PI / 10800)),
      unit("angle", "arcsec", "Arcseconds", "″", String(PI / 648000)),
      unit("angle", "mrad", "Milliradians", "mrad", "0.001"),
    ],
  }),
  quantity({
    id: "angular_velocity",
    name: "Angular velocity",
    description: "Rotational speed.",
    baseUnit: "rad/s",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("angular_velocity", "rad/s", "Radians per second", "rad/s", "1"),
      unit(
        "angular_velocity",
        "rpm",
        "Revolutions per minute",
        "rpm",
        String(TAU / 60),
      ),
      unit(
        "angular_velocity",
        "deg/s",
        "Degrees per second",
        "°/s",
        String(PI / 180),
      ),
      unit(
        "angular_velocity",
        "rev/s",
        "Revolutions per second",
        "rev/s",
        String(TAU),
      ),
      unit(
        "angular_velocity",
        "rad/min",
        "Radians per minute",
        "rad/min",
        "0.01666666666666666666666666667",
      ),
    ],
  }),
  quantity({
    id: "frequency",
    name: "Frequency",
    description: "Periodic frequency.",
    baseUnit: "Hz",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("frequency", "Hz", "Hertz", "Hz", "1", {
        aliases: ["cycles per second"],
      }),
      unit("frequency", "kHz", "Kilohertz", "kHz", "1000"),
      unit("frequency", "MHz", "Megahertz", "MHz", "1000000"),
      unit("frequency", "GHz", "Gigahertz", "GHz", "1000000000"),
      unit("frequency", "THz", "Terahertz", "THz", "1000000000000"),
      unit(
        "frequency",
        "rpm",
        "Revolutions per minute",
        "rpm",
        "0.01666666666666666666666666667",
      ),
      unit(
        "frequency",
        "1/min",
        "Cycles per minute",
        "1/min",
        "0.01666666666666666666666666667",
      ),
    ],
  }),
  quantity({
    id: "pressure",
    name: "Pressure and stress",
    description: "Pressure, stress and mechanical strength.",
    baseUnit: "Pa",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("pressure", "Pa", "Pascals", "Pa", "1"),
      unit("pressure", "kPa", "Kilopascals", "kPa", "1000"),
      unit("pressure", "MPa", "Megapascals", "MPa", "1000000"),
      unit("pressure", "GPa", "Gigapascals", "GPa", "1000000000"),
      unit("pressure", "bar", "Bar", "bar", "100000", { system: "metric" }),
      unit("pressure", "mbar", "Millibar", "mbar", "100", { system: "metric" }),
      unit("pressure", "atm", "Atmospheres", "atm", "101325"),
      unit(
        "pressure",
        "psi",
        "Pounds per square inch",
        "psi",
        "6894.757293168",
        { system: "US customary" },
      ),
      unit("pressure", "ksi", "Kip per square inch", "ksi", "6894757.293168", {
        system: "US customary",
      }),
      unit("pressure", "torr", "Torr", "Torr", "133.3223684210526315789473684"),
      unit(
        "pressure",
        "mmHg",
        "Millimeters of mercury",
        "mmHg",
        "133.322387415",
      ),
      unit("pressure", "inHg", "Inches of mercury", "inHg", "3386.389"),
      unit("pressure", "inH2O", "Inches of water (4 °C)", "inH₂O", "249.08891"),
      unit("pressure", "ftH2O", "Feet of water (4 °C)", "ftH₂O", "2989.06692"),
      unit(
        "pressure",
        "kgf/cm2",
        "Kilogram-force per square centimeter",
        "kgf/cm²",
        "98066.5",
        { system: "metric" },
      ),
    ],
  }),
  quantity({
    id: "density",
    name: "Density",
    description: "Mass density.",
    baseUnit: "kg/m3",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("density", "kg/m3", "Kilograms per cubic meter", "kg/m³", "1"),
      unit("density", "g/cm3", "Grams per cubic centimeter", "g/cm³", "1000"),
      unit("density", "g/mL", "Grams per milliliter", "g/mL", "1000"),
      unit("density", "kg/L", "Kilograms per liter", "kg/L", "1000"),
      unit("density", "t/m3", "Tonnes per cubic meter", "t/m³", "1000"),
      unit(
        "density",
        "lb/ft3",
        "Pounds per cubic foot",
        "lb/ft³",
        "16.01846337396",
        { system: "US customary" },
      ),
      unit(
        "density",
        "lb/in3",
        "Pounds per cubic inch",
        "lb/in³",
        "27679.904710203",
        { system: "US customary" },
      ),
      unit(
        "density",
        "lb/galUS",
        "Pounds per US gallon",
        "lb/US gal",
        "119.826427316",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "force",
    name: "Force",
    description: "Force and weight-force.",
    baseUnit: "N",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("force", "N", "Newtons", "N", "1"),
      unit("force", "kN", "Kilonewtons", "kN", "1000"),
      unit("force", "MN", "Meganewtons", "MN", "1000000"),
      unit("force", "kgf", "Kilogram-force", "kgf", "9.80665", {
        system: "metric",
      }),
      unit("force", "lbf", "Pounds-force", "lbf", "4.4482216152605", {
        system: "US customary",
      }),
      unit("force", "ozf", "Ounces-force", "ozf", "0.278013850953781", {
        system: "US customary",
      }),
      unit("force", "dyn", "Dynes", "dyn", "0.00001"),
      unit("force", "pdl", "Poundals", "pdl", "0.138254954376", {
        system: "imperial",
      }),
    ],
  }),
  quantity({
    id: "energy",
    name: "Energy",
    description: "Energy, work and heat.",
    baseUnit: "J",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "Calories are thermochemical (4.184 J); food Calories are kilocalories.",
    ],
    units: [
      unit("energy", "J", "Joules", "J", "1"),
      unit("energy", "kJ", "Kilojoules", "kJ", "1000"),
      unit("energy", "MJ", "Megajoules", "MJ", "1000000"),
      unit("energy", "cal", "Calories", "cal", "4.184"),
      unit("energy", "kcal", "Kilocalories", "kcal", "4184"),
      unit("energy", "Wh", "Watt-hours", "Wh", "3600"),
      unit("energy", "kWh", "Kilowatt-hours", "kWh", "3600000"),
      unit("energy", "MWh", "Megawatt-hours", "MWh", "3600000000"),
      unit(
        "energy",
        "BTU",
        "British thermal units (IT)",
        "BTU",
        "1055.05585262",
        { system: "imperial" },
      ),
      unit("energy", "therm", "Therms (US)", "therm", "105505585.262", {
        system: "US customary",
      }),
      unit("energy", "eV", "Electronvolts", "eV", "1.602176634e-19"),
      unit("energy", "keV", "Kiloelectronvolts", "keV", "1.602176634e-16"),
      unit("energy", "MeV", "Megaelectronvolts", "MeV", "1.602176634e-13"),
      unit("energy", "erg", "Ergs", "erg", "1e-7"),
      unit(
        "energy",
        "ftlbf",
        "Foot-pounds-force",
        "ft·lbf",
        "1.3558179483314004",
        { system: "US customary" },
      ),
      unit("energy", "hph", "Horsepower-hours", "hp·h", "2684519.53769617", {
        system: "US customary",
      }),
    ],
  }),
  quantity({
    id: "power",
    name: "Power",
    description: "Power and heat flow.",
    baseUnit: "W",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("power", "W", "Watts", "W", "1"),
      unit("power", "mW", "Milliwatts", "mW", "0.001"),
      unit("power", "uW", "Microwatts", "µW", "0.000001"),
      unit("power", "kW", "Kilowatts", "kW", "1000"),
      unit("power", "MW", "Megawatts", "MW", "1000000"),
      unit("power", "GW", "Gigawatts", "GW", "1000000000"),
      unit("power", "hp", "Mechanical horsepower", "hp", "745.6998715822702", {
        system: "US customary",
      }),
      unit("power", "hpMetric", "Metric horsepower", "PS", "735.49875", {
        system: "metric",
      }),
      unit("power", "BTU/h", "BTU per hour", "BTU/h", "0.2930710701722222", {
        system: "imperial",
      }),
      unit(
        "power",
        "tonRef",
        "Tons of refrigeration",
        "TR",
        "3516.8528420667",
        { system: "US customary" },
      ),
      unit("power", "cal/s", "Calories per second", "cal/s", "4.184"),
      unit(
        "power",
        "ftlbf/s",
        "Foot-pounds-force per second",
        "ft·lbf/s",
        "1.3558179483314004",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "torque",
    name: "Torque",
    description: "Torque and moment of force.",
    baseUnit: "N.m",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("torque", "N.m", "Newton-meters", "N·m", "1"),
      unit("torque", "kN.m", "Kilonewton-meters", "kN·m", "1000"),
      unit(
        "torque",
        "lbf.ft",
        "Pound-force feet",
        "lbf·ft",
        "1.3558179483314004",
        { system: "US customary" },
      ),
      unit(
        "torque",
        "lbf.in",
        "Pound-force inches",
        "lbf·in",
        "0.1129848290276167",
        { system: "US customary" },
      ),
      unit("torque", "kgf.m", "Kilogram-force meters", "kgf·m", "9.80665", {
        system: "metric",
      }),
      unit(
        "torque",
        "ozf.in",
        "Ounce-force inches",
        "ozf·in",
        "0.007061551833333333",
        { system: "US customary" },
      ),
      unit("torque", "dyn.cm", "Dyne-centimeters", "dyn·cm", "0.00001"),
    ],
  }),
  quantity({
    id: "momentum",
    name: "Momentum",
    description: "Linear momentum and impulse.",
    baseUnit: "kg.m/s",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("momentum", "kg.m/s", "Kilogram-meters per second", "kg·m/s", "1"),
      unit(
        "momentum",
        "g.cm/s",
        "Gram-centimeters per second",
        "g·cm/s",
        "0.00001",
      ),
      unit("momentum", "N.s", "Newton-seconds", "N·s", "1"),
      unit(
        "momentum",
        "lb.ft/s",
        "Pound-feet per second",
        "lb·ft/s",
        "0.138254954376",
        { system: "US customary" },
      ),
      unit(
        "momentum",
        "lbf.s",
        "Pound-force seconds",
        "lbf·s",
        "4.4482216152605",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "data_storage",
    name: "Digital storage",
    description:
      "Digital information, with decimal and binary prefixes kept distinct.",
    baseUnit: "B",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "1 kB = 1000 B and 1 KiB = 1024 B. They are not interchangeable.",
    ],
    units: [
      unit("data_storage", "B", "Bytes", "B", "1", { system: "digital" }),
      unit("data_storage", "bit", "Bits", "bit", "0.125", {
        system: "digital",
      }),
      unit("data_storage", "kB", "Kilobytes (decimal)", "kB", "1000", {
        system: "digital",
      }),
      unit("data_storage", "MB", "Megabytes (decimal)", "MB", "1000000", {
        system: "digital",
      }),
      unit("data_storage", "GB", "Gigabytes (decimal)", "GB", "1000000000", {
        system: "digital",
      }),
      unit("data_storage", "TB", "Terabytes (decimal)", "TB", "1000000000000", {
        system: "digital",
      }),
      unit(
        "data_storage",
        "PB",
        "Petabytes (decimal)",
        "PB",
        "1000000000000000",
        { system: "digital" },
      ),
      unit("data_storage", "KiB", "Kibibytes (binary)", "KiB", "1024", {
        system: "digital",
      }),
      unit("data_storage", "MiB", "Mebibytes (binary)", "MiB", "1048576", {
        system: "digital",
      }),
      unit("data_storage", "GiB", "Gibibytes (binary)", "GiB", "1073741824", {
        system: "digital",
      }),
      unit(
        "data_storage",
        "TiB",
        "Tebibytes (binary)",
        "TiB",
        "1099511627776",
        { system: "digital" },
      ),
      unit(
        "data_storage",
        "PiB",
        "Pebibytes (binary)",
        "PiB",
        "1125899906842624",
        { system: "digital" },
      ),
      unit("data_storage", "kbit", "Kilobits (decimal)", "kbit", "125", {
        system: "digital",
      }),
      unit("data_storage", "Mbit", "Megabits (decimal)", "Mbit", "125000", {
        system: "digital",
      }),
      unit("data_storage", "Gbit", "Gigabits (decimal)", "Gbit", "125000000", {
        system: "digital",
      }),
    ],
  }),
  quantity({
    id: "data_rate",
    name: "Data transfer rate",
    description: "Digital transfer rate and bandwidth.",
    baseUnit: "bit/s",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "Network rates usually use decimal prefixes; memory and storage often use binary prefixes.",
    ],
    units: [
      unit("data_rate", "bit/s", "Bits per second", "bit/s", "1", {
        system: "digital",
        aliases: ["bps"],
      }),
      unit("data_rate", "kbit/s", "Kilobits per second", "kbit/s", "1000", {
        system: "digital",
      }),
      unit("data_rate", "Mbit/s", "Megabits per second", "Mbit/s", "1000000", {
        system: "digital",
      }),
      unit(
        "data_rate",
        "Gbit/s",
        "Gigabits per second",
        "Gbit/s",
        "1000000000",
        { system: "digital" },
      ),
      unit(
        "data_rate",
        "Tbit/s",
        "Terabits per second",
        "Tbit/s",
        "1000000000000",
        { system: "digital" },
      ),
      unit("data_rate", "B/s", "Bytes per second", "B/s", "8", {
        system: "digital",
      }),
      unit("data_rate", "kB/s", "Kilobytes per second", "kB/s", "8000", {
        system: "digital",
      }),
      unit("data_rate", "MB/s", "Megabytes per second", "MB/s", "8000000", {
        system: "digital",
      }),
      unit("data_rate", "MiB/s", "Mebibytes per second", "MiB/s", "8388608", {
        system: "digital",
      }),
      unit("data_rate", "KiB/s", "Kibibytes per second", "KiB/s", "8192", {
        system: "digital",
      }),
    ],
  }),
  quantity({
    id: "magnetic_flux",
    name: "Magnetic flux",
    description: "Magnetic flux in webers and maxwells.",
    baseUnit: "Wb",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("magnetic_flux", "Wb", "Webers", "Wb", "1"),
      unit("magnetic_flux", "mWb", "Milliwebers", "mWb", "0.001"),
      unit("magnetic_flux", "uWb", "Microwebers", "µWb", "0.000001"),
      unit("magnetic_flux", "Mx", "Maxwells", "Mx", "1e-8", {
        system: "other",
      }),
      unit("magnetic_flux", "T.m2", "Tesla square meters", "T·m²", "1"),
    ],
  }),
  quantity({
    id: "magnetic_flux_density",
    name: "Magnetic flux density",
    description: "Magnetic flux density (B field).",
    baseUnit: "T",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("magnetic_flux_density", "T", "Teslas", "T", "1"),
      unit("magnetic_flux_density", "mT", "Milliteslas", "mT", "0.001"),
      unit("magnetic_flux_density", "uT", "Microteslas", "µT", "0.000001"),
      unit("magnetic_flux_density", "nT", "Nanoteslas", "nT", "1e-9"),
      unit("magnetic_flux_density", "G", "Gauss", "G", "0.0001", {
        system: "other",
      }),
      unit("magnetic_flux_density", "kG", "Kilogauss", "kG", "0.1", {
        system: "other",
      }),
    ],
  }),
  quantity({
    id: "magnetic_field_strength",
    name: "Magnetic field strength",
    description: "Magnetic field strength (H field).",
    baseUnit: "A/m",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("magnetic_field_strength", "A/m", "Amperes per meter", "A/m", "1"),
      unit(
        "magnetic_field_strength",
        "kA/m",
        "Kiloamperes per meter",
        "kA/m",
        "1000",
      ),
      unit(
        "magnetic_field_strength",
        "A/cm",
        "Amperes per centimeter",
        "A/cm",
        "100",
      ),
      unit(
        "magnetic_field_strength",
        "Oe",
        "Oersteds",
        "Oe",
        String(1000 / (4 * PI)),
        { system: "other", approximate: true },
      ),
    ],
  }),
  quantity({
    id: "radioactivity",
    name: "Radioactivity",
    description: "Activity of a radionuclide.",
    baseUnit: "Bq",
    formula: "target = value × source factor ÷ target factor",
    assumptions: ["The curie is exactly 3.7 × 10¹⁰ becquerel by definition."],
    units: [
      unit("radioactivity", "Bq", "Becquerels", "Bq", "1"),
      unit("radioactivity", "kBq", "Kilobecquerels", "kBq", "1000"),
      unit("radioactivity", "MBq", "Megabecquerels", "MBq", "1000000"),
      unit("radioactivity", "GBq", "Gigabecquerels", "GBq", "1000000000"),
      unit("radioactivity", "Ci", "Curies", "Ci", "37000000000", {
        system: "US customary",
      }),
      unit("radioactivity", "mCi", "Millicuries", "mCi", "37000000", {
        system: "US customary",
      }),
      unit("radioactivity", "uCi", "Microcuries", "µCi", "37000", {
        system: "US customary",
      }),
      unit("radioactivity", "Rd", "Rutherfords", "Rd", "1000000", {
        system: "other",
      }),
    ],
  }),
  quantity({
    id: "absorbed_dose",
    name: "Absorbed radiation dose",
    description: "Energy deposited per unit mass.",
    baseUnit: "Gy",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("absorbed_dose", "Gy", "Grays", "Gy", "1"),
      unit("absorbed_dose", "mGy", "Milligrays", "mGy", "0.001"),
      unit("absorbed_dose", "uGy", "Micrograys", "µGy", "0.000001"),
      unit("absorbed_dose", "rad", "Rads", "rad", "0.01", {
        system: "US customary",
      }),
      unit("absorbed_dose", "mrad", "Millirads", "mrad", "0.00001", {
        system: "US customary",
      }),
    ],
  }),
  quantity({
    id: "equivalent_dose",
    name: "Equivalent radiation dose",
    description: "Dose weighted for biological effect.",
    baseUnit: "Sv",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "Sieverts and rem are converted one-to-one in magnitude; radiation weighting and tissue weighting are not applied here.",
    ],
    units: [
      unit("equivalent_dose", "Sv", "Sieverts", "Sv", "1"),
      unit("equivalent_dose", "mSv", "Millisieverts", "mSv", "0.001"),
      unit("equivalent_dose", "uSv", "Microsieverts", "µSv", "0.000001"),
      unit("equivalent_dose", "rem", "Rem", "rem", "0.01", {
        system: "US customary",
      }),
      unit("equivalent_dose", "mrem", "Millirem", "mrem", "0.00001", {
        system: "US customary",
      }),
    ],
  }),
  quantity({
    id: "dynamic_viscosity",
    name: "Dynamic viscosity",
    description: "Absolute viscosity.",
    baseUnit: "Pa.s",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("dynamic_viscosity", "Pa.s", "Pascal-seconds", "Pa·s", "1"),
      unit(
        "dynamic_viscosity",
        "mPa.s",
        "Millipascal-seconds",
        "mPa·s",
        "0.001",
      ),
      unit("dynamic_viscosity", "P", "Poise", "P", "0.1"),
      unit("dynamic_viscosity", "cP", "Centipoise", "cP", "0.001"),
      unit(
        "dynamic_viscosity",
        "lb/ft.s",
        "Pound per foot-second",
        "lb/(ft·s)",
        "1.48816394356955",
        { system: "US customary" },
      ),
      unit(
        "dynamic_viscosity",
        "lbf.s/ft2",
        "Pound-force second per square foot",
        "lbf·s/ft²",
        "47.8802589803358",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "kinematic_viscosity",
    name: "Kinematic viscosity",
    description: "Dynamic viscosity divided by density.",
    baseUnit: "m2/s",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "kinematic_viscosity",
        "m2/s",
        "Square meters per second",
        "m²/s",
        "1",
      ),
      unit(
        "kinematic_viscosity",
        "mm2/s",
        "Square millimeters per second",
        "mm²/s",
        "0.000001",
      ),
      unit(
        "kinematic_viscosity",
        "cm2/s",
        "Square centimeters per second",
        "cm²/s",
        "0.0001",
      ),
      unit("kinematic_viscosity", "St", "Stokes", "St", "0.0001"),
      unit("kinematic_viscosity", "cSt", "Centistokes", "cSt", "0.000001"),
      unit(
        "kinematic_viscosity",
        "ft2/s",
        "Square feet per second",
        "ft²/s",
        "0.09290304",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "surface_tension",
    name: "Surface tension",
    description: "Force per unit length at a surface.",
    baseUnit: "N/m",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("surface_tension", "N/m", "Newtons per meter", "N/m", "1"),
      unit(
        "surface_tension",
        "mN/m",
        "Millinewtons per meter",
        "mN/m",
        "0.001",
      ),
      unit(
        "surface_tension",
        "dyn/cm",
        "Dynes per centimeter",
        "dyn/cm",
        "0.001",
      ),
      unit(
        "surface_tension",
        "lbf/ft",
        "Pounds-force per foot",
        "lbf/ft",
        "14.5939029372064",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "moment_of_inertia",
    name: "Moment of inertia",
    description: "Rotational inertia.",
    baseUnit: "kg.m2",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "moment_of_inertia",
        "kg.m2",
        "Kilogram square meters",
        "kg·m²",
        "1",
      ),
      unit(
        "moment_of_inertia",
        "g.cm2",
        "Gram square centimeters",
        "g·cm²",
        "1e-7",
      ),
      unit(
        "moment_of_inertia",
        "lb.ft2",
        "Pound square feet",
        "lb·ft²",
        "0.0421401100938048",
        { system: "US customary" },
      ),
      unit(
        "moment_of_inertia",
        "lb.in2",
        "Pound square inches",
        "lb·in²",
        "0.0002926396534292",
        { system: "US customary" },
      ),
      unit(
        "moment_of_inertia",
        "slug.ft2",
        "Slug square feet",
        "slug·ft²",
        "1.3558179483314",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "angular_momentum",
    name: "Angular momentum",
    description: "Rotational momentum.",
    baseUnit: "kg.m2/s",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "angular_momentum",
        "kg.m2/s",
        "Kilogram square meters per second",
        "kg·m²/s",
        "1",
      ),
      unit("angular_momentum", "N.m.s", "Newton meter seconds", "N·m·s", "1"),
      unit(
        "angular_momentum",
        "g.cm2/s",
        "Gram square centimeters per second",
        "g·cm²/s",
        "1e-7",
      ),
      unit(
        "angular_momentum",
        "lb.ft2/s",
        "Pound square feet per second",
        "lb·ft²/s",
        "0.0421401100938048",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "wave_number",
    name: "Wave number",
    description: "Reciprocal wavelength.",
    baseUnit: "1/m",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "Spectroscopic wave number is 1/λ. Angular wave number is 2π/λ; rad/m is listed for convenience but radians are dimensionless.",
    ],
    units: [
      unit("wave_number", "1/m", "Reciprocal meters", "m⁻¹", "1"),
      unit("wave_number", "1/cm", "Reciprocal centimeters", "cm⁻¹", "100"),
      unit("wave_number", "1/mm", "Reciprocal millimeters", "mm⁻¹", "1000"),
      unit("wave_number", "1/um", "Reciprocal micrometers", "µm⁻¹", "1000000"),
      unit(
        "wave_number",
        "1/nm",
        "Reciprocal nanometers",
        "nm⁻¹",
        "1000000000",
      ),
      unit("wave_number", "rad/m", "Radians per meter", "rad/m", "1"),
    ],
  }),
  quantity({
    id: "electric_current",
    name: "Electric current",
    description: "Electric current.",
    baseUnit: "A",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("electric_current", "A", "Amperes", "A", "1"),
      unit("electric_current", "mA", "Milliamperes", "mA", "0.001"),
      unit("electric_current", "uA", "Microamperes", "µA", "0.000001"),
      unit("electric_current", "nA", "Nanoamperes", "nA", "1e-9"),
      unit("electric_current", "kA", "Kiloamperes", "kA", "1000"),
    ],
  }),
  quantity({
    id: "voltage",
    name: "Voltage",
    description: "Electric potential difference.",
    baseUnit: "V",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("voltage", "V", "Volts", "V", "1"),
      unit("voltage", "mV", "Millivolts", "mV", "0.001"),
      unit("voltage", "uV", "Microvolts", "µV", "0.000001"),
      unit("voltage", "kV", "Kilovolts", "kV", "1000"),
      unit("voltage", "MV", "Megavolts", "MV", "1000000"),
    ],
  }),
  quantity({
    id: "electrical_resistance",
    name: "Resistance and conductance",
    description: "Electrical resistance in ohms and conductance in siemens.",
    baseUnit: "ohm",
    formula: "resistance = voltage ÷ current; conductance = 1 ÷ resistance",
    assumptions: [
      "The ohm and siemens are reciprocal units. Converting between them inverts the value.",
    ],
    units: [
      unit("electrical_resistance", "ohm", "Ohms", "Ω", "1"),
      unit("electrical_resistance", "mohm", "Milliohms", "mΩ", "0.001"),
      unit("electrical_resistance", "kohm", "Kiloohms", "kΩ", "1000"),
      unit("electrical_resistance", "Mohm", "Megaohms", "MΩ", "1000000"),
      unit("electrical_resistance", "Gohm", "Gigaohms", "GΩ", "1000000000"),
      unit("electrical_resistance", "S", "Siemens", "S", "1", {
        toBase: (v) => 1 / v,
        fromBase: (v) => 1 / v,
      }),
      unit("electrical_resistance", "mS", "Millisiemens", "mS", "1", {
        toBase: (v) => 1000 / v,
        fromBase: (v) => 1000 / v,
      }),
      unit("electrical_resistance", "uS", "Microsiemens", "µS", "1", {
        toBase: (v) => 1000000 / v,
        fromBase: (v) => 1000000 / v,
      }),
    ],
  }),
  quantity({
    id: "electric_charge",
    name: "Electric charge",
    description: "Electric charge, including ampere-hours.",
    baseUnit: "C",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("electric_charge", "C", "Coulombs", "C", "1"),
      unit("electric_charge", "mC", "Millicoulombs", "mC", "0.001"),
      unit("electric_charge", "uC", "Microcoulombs", "µC", "0.000001"),
      unit("electric_charge", "nC", "Nanocoulombs", "nC", "1e-9"),
      unit("electric_charge", "Ah", "Ampere-hours", "Ah", "3600"),
      unit("electric_charge", "mAh", "Milliampere-hours", "mAh", "3.6"),
      unit("electric_charge", "A.s", "Ampere-seconds", "A·s", "1"),
    ],
  }),
  quantity({
    id: "capacitance",
    name: "Capacitance",
    description: "Electric capacitance.",
    baseUnit: "F",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("capacitance", "F", "Farads", "F", "1"),
      unit("capacitance", "mF", "Millifarads", "mF", "0.001"),
      unit("capacitance", "uF", "Microfarads", "µF", "0.000001"),
      unit("capacitance", "nF", "Nanofarads", "nF", "1e-9"),
      unit("capacitance", "pF", "Picofarads", "pF", "1e-12"),
    ],
  }),
  quantity({
    id: "inductance",
    name: "Inductance",
    description: "Electric inductance.",
    baseUnit: "H",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("inductance", "H", "Henries", "H", "1"),
      unit("inductance", "mH", "Millihenries", "mH", "0.001"),
      unit("inductance", "uH", "Microhenries", "µH", "0.000001"),
      unit("inductance", "nH", "Nanohenries", "nH", "1e-9"),
    ],
  }),
  quantity({
    id: "resistivity",
    name: "Resistivity and conductivity",
    description: "Electrical resistivity and its reciprocal, conductivity.",
    baseUnit: "ohm.m",
    formula:
      "resistivity = resistance × area ÷ length; conductivity = 1 ÷ resistivity",
    assumptions: [
      "The siemens per meter is the reciprocal of the ohm meter. Converting between them inverts the value.",
    ],
    units: [
      unit("resistivity", "ohm.m", "Ohm meters", "Ω·m", "1"),
      unit("resistivity", "ohm.cm", "Ohm centimeters", "Ω·cm", "0.01"),
      unit(
        "resistivity",
        "mohm.cm",
        "Milliohm centimeters",
        "mΩ·cm",
        "0.00001",
      ),
      unit("resistivity", "S/m", "Siemens per meter", "S/m", "1", {
        toBase: (v) => 1 / v,
        fromBase: (v) => 1 / v,
      }),
      unit(
        "resistivity",
        "mS/cm",
        "Millisiemens per centimeter",
        "mS/cm",
        "1",
        { toBase: (v) => 10 / v, fromBase: (v) => 10 / v },
      ),
    ],
  }),
  quantity({
    id: "electric_field",
    name: "Electric field strength",
    description: "Electric field strength and potential gradient.",
    baseUnit: "V/m",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("electric_field", "V/m", "Volts per meter", "V/m", "1"),
      unit("electric_field", "kV/m", "Kilovolts per meter", "kV/m", "1000"),
      unit("electric_field", "MV/m", "Megavolts per meter", "MV/m", "1000000"),
      unit("electric_field", "V/cm", "Volts per centimeter", "V/cm", "100"),
      unit("electric_field", "V/mm", "Volts per millimeter", "V/mm", "1000"),
      unit(
        "electric_field",
        "V/in",
        "Volts per inch",
        "V/in",
        "39.3700787401575",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "current_density",
    name: "Current density",
    description: "Electric current per unit area.",
    baseUnit: "A/m2",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("current_density", "A/m2", "Amperes per square meter", "A/m²", "1"),
      unit(
        "current_density",
        "A/cm2",
        "Amperes per square centimeter",
        "A/cm²",
        "10000",
      ),
      unit(
        "current_density",
        "A/mm2",
        "Amperes per square millimeter",
        "A/mm²",
        "1000000",
      ),
      unit(
        "current_density",
        "mA/m2",
        "Milliamperes per square meter",
        "mA/m²",
        "0.001",
      ),
    ],
  }),

  quantity({
    id: "volumetric_flow",
    name: "Volumetric flow",
    description: "Volume moved per unit time.",
    baseUnit: "m3/s",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("volumetric_flow", "m3/s", "Cubic meters per second", "m³/s", "1"),
      unit(
        "volumetric_flow",
        "m3/h",
        "Cubic meters per hour",
        "m³/h",
        "0.0002777777777777777777777777778",
      ),
      unit("volumetric_flow", "L/s", "Liters per second", "L/s", "0.001"),
      unit(
        "volumetric_flow",
        "L/min",
        "Liters per minute",
        "L/min",
        "0.00001666666666666666666666666667",
      ),
      unit(
        "volumetric_flow",
        "L/h",
        "Liters per hour",
        "L/h",
        "0.0000002777777777777777777777777778",
      ),
      unit(
        "volumetric_flow",
        "ft3/s",
        "Cubic feet per second",
        "ft³/s",
        "0.028316846592",
        { system: "US customary" },
      ),
      unit(
        "volumetric_flow",
        "ft3/min",
        "Cubic feet per minute",
        "ft³/min",
        "0.0004719474432",
        { system: "US customary" },
      ),
      unit(
        "volumetric_flow",
        "galUS/min",
        "US gallons per minute",
        "US gal/min",
        "0.0000630901964",
        { system: "US customary" },
      ),
      unit(
        "volumetric_flow",
        "galUK/min",
        "Imperial gallons per minute",
        "imp gal/min",
        "0.0000757681666666667",
        { system: "imperial" },
      ),
    ],
  }),
  quantity({
    id: "mass_flow",
    name: "Mass flow",
    description: "Mass moved per unit time.",
    baseUnit: "kg/s",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("mass_flow", "kg/s", "Kilograms per second", "kg/s", "1"),
      unit(
        "mass_flow",
        "kg/h",
        "Kilograms per hour",
        "kg/h",
        "0.0002777777777777777777777777778",
      ),
      unit("mass_flow", "g/s", "Grams per second", "g/s", "0.001"),
      unit(
        "mass_flow",
        "t/h",
        "Tonnes per hour",
        "t/h",
        "0.2777777777777777777777777778",
      ),
      unit("mass_flow", "lb/s", "Pounds per second", "lb/s", "0.45359237", {
        system: "US customary",
      }),
      unit(
        "mass_flow",
        "lb/h",
        "Pounds per hour",
        "lb/h",
        "0.0001259978805555555555555555556",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "thermal_conductivity",
    name: "Thermal conductivity",
    description: "Heat conducted per unit length and temperature difference.",
    baseUnit: "W/(m.K)",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "thermal_conductivity",
        "W/(m.K)",
        "Watts per meter-kelvin",
        "W/(m·K)",
        "1",
      ),
      unit(
        "thermal_conductivity",
        "mW/(m.K)",
        "Milliwatts per meter-kelvin",
        "mW/(m·K)",
        "0.001",
      ),
      unit(
        "thermal_conductivity",
        "BTU/(h.ft.F)",
        "BTU per hour-foot-Fahrenheit",
        "BTU/(h·ft·°F)",
        "1.73073466637139",
        { system: "US customary" },
      ),
      unit(
        "thermal_conductivity",
        "cal/(s.cm.C)",
        "Calories per second-centimeter-Celsius",
        "cal/(s·cm·°C)",
        "418.4",
      ),
    ],
  }),
  quantity({
    id: "thermal_resistance",
    name: "Thermal resistance",
    description: "Temperature difference per unit heat flow.",
    baseUnit: "K/W",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("thermal_resistance", "K/W", "Kelvin per watt", "K/W", "1"),
      unit("thermal_resistance", "C/W", "Celsius per watt", "°C/W", "1"),
      unit(
        "thermal_resistance",
        "F.h/BTU",
        "Fahrenheit-hour per BTU",
        "°F·h/BTU",
        "1.89563424",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "thermal_resistivity",
    name: "Thermal resistivity",
    description: "Reciprocal of thermal conductivity.",
    baseUnit: "m.K/W",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "thermal_resistivity",
        "m.K/W",
        "Meter-kelvin per watt",
        "m·K/W",
        "1",
      ),
      unit(
        "thermal_resistivity",
        "cm.K/W",
        "Centimeter-kelvin per watt",
        "cm·K/W",
        "0.01",
      ),
      unit(
        "thermal_resistivity",
        "ft.h.F/BTU",
        "Foot-hour-Fahrenheit per BTU",
        "ft·h·°F/BTU",
        "0.577789",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "heat_transfer_coefficient",
    name: "Heat transfer coefficient",
    description: "Heat flux per unit temperature difference.",
    baseUnit: "W/(m2.K)",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "heat_transfer_coefficient",
        "W/(m2.K)",
        "Watts per square meter-kelvin",
        "W/(m²·K)",
        "1",
      ),
      unit(
        "heat_transfer_coefficient",
        "kW/(m2.K)",
        "Kilowatts per square meter-kelvin",
        "kW/(m²·K)",
        "1000",
      ),
      unit(
        "heat_transfer_coefficient",
        "BTU/(h.ft2.F)",
        "BTU per hour-square foot-Fahrenheit",
        "BTU/(h·ft²·°F)",
        "5.678263341",
        { system: "US customary" },
      ),
      unit(
        "heat_transfer_coefficient",
        "kcal/(h.m2.C)",
        "Kilocalories per hour-square meter-Celsius",
        "kcal/(h·m²·°C)",
        "1.163",
      ),
    ],
  }),
  quantity({
    id: "specific_heat_capacity",
    name: "Specific heat capacity",
    description: "Heat capacity per unit mass.",
    baseUnit: "J/(kg.K)",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "specific_heat_capacity",
        "J/(kg.K)",
        "Joules per kilogram-kelvin",
        "J/(kg·K)",
        "1",
      ),
      unit(
        "specific_heat_capacity",
        "kJ/(kg.K)",
        "Kilojoules per kilogram-kelvin",
        "kJ/(kg·K)",
        "1000",
      ),
      unit(
        "specific_heat_capacity",
        "cal/(g.C)",
        "Calories per gram-Celsius",
        "cal/(g·°C)",
        "4184",
      ),
      unit(
        "specific_heat_capacity",
        "BTU/(lb.F)",
        "BTU per pound-Fahrenheit",
        "BTU/(lb·°F)",
        "4186.8",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "heat_capacity",
    name: "Heat capacity",
    description: "Heat required per unit temperature change.",
    baseUnit: "J/K",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("heat_capacity", "J/K", "Joules per kelvin", "J/K", "1"),
      unit("heat_capacity", "kJ/K", "Kilojoules per kelvin", "kJ/K", "1000"),
      unit(
        "heat_capacity",
        "BTU/F",
        "BTU per Fahrenheit",
        "BTU/°F",
        "1899.100534716",
      ),
    ],
  }),
  quantity({
    id: "heat_flux",
    name: "Heat flux",
    description: "Heat flow per unit area.",
    baseUnit: "W/m2",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("heat_flux", "W/m2", "Watts per square meter", "W/m²", "1"),
      unit("heat_flux", "kW/m2", "Kilowatts per square meter", "kW/m²", "1000"),
      unit(
        "heat_flux",
        "BTU/(h.ft2)",
        "BTU per hour-square foot",
        "BTU/(h·ft²)",
        "3.154590745",
      ),
    ],
  }),
  quantity({
    id: "specific_energy",
    name: "Specific energy",
    description: "Energy per unit mass.",
    baseUnit: "J/kg",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("specific_energy", "J/kg", "Joules per kilogram", "J/kg", "1"),
      unit(
        "specific_energy",
        "kJ/kg",
        "Kilojoules per kilogram",
        "kJ/kg",
        "1000",
      ),
      unit(
        "specific_energy",
        "MJ/kg",
        "Megajoules per kilogram",
        "MJ/kg",
        "1000000",
      ),
      unit(
        "specific_energy",
        "kWh/kg",
        "Kilowatt-hours per kilogram",
        "kWh/kg",
        "3600000",
      ),
      unit("specific_energy", "cal/g", "Calories per gram", "cal/g", "4184"),
      unit("specific_energy", "BTU/lb", "BTU per pound", "BTU/lb", "2326.0", {
        system: "US customary",
      }),
    ],
  }),
  quantity({
    id: "specific_volume",
    name: "Specific volume",
    description: "Volume per unit mass.",
    baseUnit: "m3/kg",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "specific_volume",
        "m3/kg",
        "Cubic meters per kilogram",
        "m³/kg",
        "1",
      ),
      unit("specific_volume", "L/kg", "Liters per kilogram", "L/kg", "0.001"),
      unit(
        "specific_volume",
        "cm3/g",
        "Cubic centimeters per gram",
        "cm³/g",
        "0.001",
      ),
      unit(
        "specific_volume",
        "ft3/lb",
        "Cubic feet per pound",
        "ft³/lb",
        "0.0624279605761",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "thermal_diffusivity",
    name: "Thermal diffusivity",
    description: "Thermal conductivity divided by density and specific heat.",
    baseUnit: "m2/s",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "thermal_diffusivity",
        "m2/s",
        "Square meters per second",
        "m²/s",
        "1",
      ),
      unit(
        "thermal_diffusivity",
        "mm2/s",
        "Square millimeters per second",
        "mm²/s",
        "0.000001",
      ),
      unit(
        "thermal_diffusivity",
        "cm2/s",
        "Square centimeters per second",
        "cm²/s",
        "0.0001",
      ),
      unit(
        "thermal_diffusivity",
        "ft2/s",
        "Square feet per second",
        "ft²/s",
        "0.09290304",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "permeability",
    name: "Permeability",
    description:
      "Magnetic permeability and Darcy flow permeability contexts are kept separate by unit id.",
    baseUnit: "H/m",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("permeability", "H/m", "Henries per meter", "H/m", "1"),
      unit(
        "permeability",
        "uH/m",
        "Microhenries per meter",
        "µH/m",
        "0.000001",
      ),
      unit("permeability", "N/A2", "Newtons per square ampere", "N/A²", "1"),
      unit("permeability", "darcy", "Darcies (flow)", "D", "9.869233e-13", {
        system: "other",
      }),
      unit("permeability", "mD", "Millidarcies (flow)", "mD", "9.869233e-16", {
        system: "other",
      }),
    ],
  }),
  quantity({
    id: "fuel_economy",
    name: "Fuel economy",
    description: "Fuel consumption and distance per fuel volume.",
    baseUnit: "L/100km",
    formula:
      "L/100 km = 100 ÷ (km/L) = 235.214583 ÷ (mpg US) = 282.480936 ÷ (mpg UK)",
    assumptions: [
      "Mileage figures are reciprocals: higher mpg means lower L/100 km.",
    ],
    units: [
      unit(
        "fuel_economy",
        "L/100km",
        "Liters per 100 kilometers",
        "L/100 km",
        "1",
      ),
      unit("fuel_economy", "km/L", "Kilometers per liter", "km/L", "1", {
        toBase: (v) => 100 / v,
        fromBase: (v) => 100 / v,
      }),
      unit("fuel_economy", "mpgUS", "Miles per US gallon", "mpg US", "1", {
        toBase: (v) => 235.214583 / v,
        fromBase: (v) => 235.214583 / v,
        system: "US customary",
      }),
      unit(
        "fuel_economy",
        "mpgUK",
        "Miles per imperial gallon",
        "mpg UK",
        "1",
        {
          toBase: (v) => 282.480936 / v,
          fromBase: (v) => 282.480936 / v,
          system: "imperial",
        },
      ),
      unit(
        "fuel_economy",
        "mi/galUS",
        "Miles per US gallon (alias)",
        "mi/US gal",
        "1",
        {
          toBase: (v) => 235.214583 / v,
          fromBase: (v) => 235.214583 / v,
          system: "US customary",
        },
      ),
    ],
  }),
  quantity({
    id: "section_modulus",
    name: "Section modulus",
    description: "Elastic section modulus.",
    baseUnit: "m3",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("section_modulus", "m3", "Cubic meters", "m³", "1"),
      unit("section_modulus", "cm3", "Cubic centimeters", "cm³", "0.000001"),
      unit("section_modulus", "mm3", "Cubic millimeters", "mm³", "1e-9"),
      unit("section_modulus", "in3", "Cubic inches", "in³", "0.000016387064", {
        system: "US customary",
      }),
      unit("section_modulus", "ft3", "Cubic feet", "ft³", "0.028316846592", {
        system: "US customary",
      }),
    ],
  }),
  quantity({
    id: "second_moment_of_area",
    name: "Second moment of area",
    description: "Area moment of inertia.",
    baseUnit: "m4",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("second_moment_of_area", "m4", "Meters to the fourth", "m⁴", "1"),
      unit(
        "second_moment_of_area",
        "cm4",
        "Centimeters to the fourth",
        "cm⁴",
        "1e-8",
      ),
      unit(
        "second_moment_of_area",
        "mm4",
        "Millimeters to the fourth",
        "mm⁴",
        "1e-12",
      ),
      unit(
        "second_moment_of_area",
        "in4",
        "Inches to the fourth",
        "in⁴",
        "0.0000004162314256",
        { system: "US customary" },
      ),
      unit(
        "second_moment_of_area",
        "ft4",
        "Feet to the fourth",
        "ft⁴",
        "0.0086309748412416",
        { system: "US customary" },
      ),
    ],
  }),
  quantity({
    id: "yield_per_area",
    name: "Yield and application rate",
    description:
      "Mass per unit area for crop yield, seed and fertiliser application.",
    baseUnit: "kg/m2",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "yield_per_area",
        "kg/m2",
        "Kilograms per square meter",
        "kg/m²",
        "1",
      ),
      unit(
        "yield_per_area",
        "kg/ha",
        "Kilograms per hectare",
        "kg/ha",
        "0.0001",
      ),
      unit("yield_per_area", "t/ha", "Tonnes per hectare", "t/ha", "0.1"),
      unit(
        "yield_per_area",
        "lb/acre",
        "Pounds per acre",
        "lb/ac",
        "0.000112085",
        { system: "US customary" },
      ),
      unit(
        "yield_per_area",
        "bu/acre",
        "Bushels per acre (mass basis)",
        "bu/ac",
        "0.0000673",
        {
          system: "US customary",
          approximate: true,
          note: "Uses 60 lb per bushel as a reference; actual bushel weight depends on the crop.",
        },
      ),
    ],
  }),
  quantity({
    id: "molar_concentration",
    name: "Molar concentration",
    description: "Amount of substance per unit volume.",
    baseUnit: "mol/m3",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "molar_concentration",
        "mol/m3",
        "Moles per cubic meter",
        "mol/m³",
        "1",
      ),
      unit("molar_concentration", "mol/L", "Moles per liter", "mol/L", "1000", {
        aliases: ["M"],
      }),
      unit(
        "molar_concentration",
        "mmol/L",
        "Millimoles per liter",
        "mmol/L",
        "1",
        { aliases: ["mM"] },
      ),
      unit(
        "molar_concentration",
        "umol/L",
        "Micromoles per liter",
        "µmol/L",
        "0.001",
        { aliases: ["µM"] },
      ),
      unit("molar_concentration", "M", "Molar", "M", "1000"),
      unit("molar_concentration", "mM", "Millimolar", "mM", "1"),
    ],
  }),
  quantity({
    id: "mass_concentration",
    name: "Mass concentration",
    description: "Mass of solute per unit volume.",
    baseUnit: "kg/m3",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit(
        "mass_concentration",
        "kg/m3",
        "Kilograms per cubic meter",
        "kg/m³",
        "1",
      ),
      unit("mass_concentration", "g/L", "Grams per liter", "g/L", "1"),
      unit(
        "mass_concentration",
        "mg/L",
        "Milligrams per liter",
        "mg/L",
        "0.001",
      ),
      unit(
        "mass_concentration",
        "ug/mL",
        "Micrograms per milliliter",
        "µg/mL",
        "0.001",
      ),
      unit(
        "mass_concentration",
        "g/mL",
        "Grams per milliliter",
        "g/mL",
        "1000",
      ),
    ],
  }),
  quantity({
    id: "molality",
    name: "Molality",
    description: "Amount of solute per unit mass of solvent.",
    baseUnit: "mol/kg",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("molality", "mol/kg", "Moles per kilogram", "mol/kg", "1"),
      unit(
        "molality",
        "mmol/kg",
        "Millimoles per kilogram",
        "mmol/kg",
        "0.001",
      ),
      unit(
        "molality",
        "umol/kg",
        "Micromoles per kilogram",
        "µmol/kg",
        "0.000001",
      ),
    ],
  }),
  quantity({
    id: "concentration_ratio",
    name: "Concentration ratio",
    description: "Dimensionless concentration fractions.",
    baseUnit: "1",
    formula: "target = value × source factor ÷ target factor",
    assumptions: [
      "1 ppm = 10⁻⁶, 1 ppb = 10⁻⁹, 1 ppt = 10⁻¹² and 1 ppq = 10⁻¹⁵ in this converter.",
    ],
    units: [
      unit("concentration_ratio", "1", "Fraction", "1", "1"),
      unit("concentration_ratio", "percent", "Percent", "%", "0.01"),
      unit("concentration_ratio", "perMille", "Per mille", "‰", "0.001"),
      unit(
        "concentration_ratio",
        "ppm",
        "Parts per million",
        "ppm",
        "0.000001",
      ),
      unit("concentration_ratio", "ppb", "Parts per billion", "ppb", "1e-9"),
      unit("concentration_ratio", "ppt", "Parts per trillion", "ppt", "1e-12"),
      unit(
        "concentration_ratio",
        "ppq",
        "Parts per quadrillion",
        "ppq",
        "1e-15",
      ),
    ],
  }),
  quantity({
    id: "mole_fraction",
    name: "Mole fraction",
    description: "Dimensionless mole fraction.",
    baseUnit: "1",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("mole_fraction", "1", "Mole fraction", "1", "1"),
      unit("mole_fraction", "percent", "Mole percent", "%", "0.01"),
      unit("mole_fraction", "ppm", "Parts per million", "ppm", "0.000001"),
    ],
  }),
  quantity({
    id: "amount_of_substance",
    name: "Amount of substance",
    description: "Chemical amount in moles.",
    baseUnit: "mol",
    formula: "target = value × source factor ÷ target factor",
    units: [
      unit("amount_of_substance", "mol", "Moles", "mol", "1"),
      unit("amount_of_substance", "mmol", "Millimoles", "mmol", "0.001"),
      unit("amount_of_substance", "umol", "Micromoles", "µmol", "0.000001"),
      unit("amount_of_substance", "kmol", "Kilomoles", "kmol", "1000"),
    ],
  }),
  quantity({
    id: "typography",
    name: "Typography",
    description:
      "Print and CSS typography lengths at the CSS reference of 96 px per inch.",
    baseUnit: "px",
    formula: "target = value × source factor ÷ target factor",
    assumptions: ["CSS defines 1 in = 96 px, 1 pt = 1/72 in and 1 pc = 12 pt."],
    units: [
      unit("typography", "px", "Pixels (CSS)", "px", "1", {
        system: "digital",
      }),
      unit("typography", "pt", "Points", "pt", "1.333333333333333333333333333"),
      unit("typography", "pc", "Picas", "pc", "16"),
      unit("typography", "in", "Inches", "in", "96", { system: "imperial" }),
      unit(
        "typography",
        "mm",
        "Millimeters",
        "mm",
        "3.779527559055118110236220472",
      ),
      unit(
        "typography",
        "cm",
        "Centimeters",
        "cm",
        "37.79527559055118110236220472",
      ),
    ],
  }),
] as const;

export const QUANTITY_BY_ID: ReadonlyMap<string, QuantityDefinition> = new Map(
  QUANTITIES.map((item) => [item.id, item]),
);

export function getQuantity(id: string): QuantityDefinition {
  const found = QUANTITY_BY_ID.get(id);
  if (!found) throw new Error(`Unknown quantity “${id}”.`);
  return found;
}

export function getUnit(quantityId: string, unitId: string): UnitDefinition {
  const found = getQuantity(quantityId).units.find(
    (item) => item.id === unitId,
  );
  if (!found)
    throw new Error(
      `“${unitId}” is not a ${getQuantity(quantityId).name.toLowerCase()} unit.`,
    );
  return found;
}

export function findUnitByAlias(
  text: string,
): { quantity: QuantityDefinition; unit: UnitDefinition } | null {
  const needle = text.trim().toLowerCase();
  if (!needle) return null;
  for (const quantity of QUANTITIES) {
    for (const item of quantity.units) {
      if (
        item.id.toLowerCase() === needle ||
        item.symbol.toLowerCase() === needle ||
        item.label.toLowerCase() === needle ||
        item.aliases.some((alias) => alias.toLowerCase() === needle)
      )
        return { quantity, unit: item };
    }
  }
  return null;
}

/** Serialisable unit metadata for browser selectors. */
export type UnitChoice = {
  id: string;
  label: string;
  symbol: string;
  system: UnitSystem;
  approximate: boolean;
  note?: string;
};

export function unitChoices(quantityId: string): UnitChoice[] {
  return getQuantity(quantityId).units.map((item) => ({
    id: item.id,
    label: item.label,
    symbol: item.symbol,
    system: item.system,
    approximate: item.approximate ?? false,
    ...(item.note ? { note: item.note } : {}),
  }));
}

export function unitFactorText(unitDefinition: UnitDefinition): string {
  return Rational.from(unitDefinition.factor).toExactString(20);
}
