/**
 * Automotive calculators: fuel economy and cost, travel time, braking
 * estimates, tire geometry, engine size and electric-vehicle charging.
 *
 * Fuel economy accepts L/100 km (metric, common in Europe and Canada),
 * km/L (Japan, Latin America), US mpg (US gallon) and UK mpg (imperial
 * gallon). Every result states its unit and region.
 */

import { STANDARD_GRAVITY } from "../constants.ts";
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

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

const KM_PER_MILE = 1.609344;
const LITERS_PER_US_GALLON = 3.785411784;
const LITERS_PER_UK_GALLON = 4.54609;
const MM_PER_INCH = 25.4;
const KW_PER_HP = 0.7456998715822702;
const KG_PER_LB = 0.45359237;

const FUEL_UNITS = ["L/100 km", "km/L", "mpg (US)", "mpg (UK)"];

/** Convert any supported economy unit into L/100 km. */
function toLitersPer100Km(value: number, unit: string): number {
  assertPositive(value, "Fuel consumption");
  if (unit === "L/100 km") return value;
  if (unit === "km/L") return 100 / value;
  if (unit === "mpg (US)")
    return ((100 / KM_PER_MILE) * LITERS_PER_US_GALLON) / value;
  if (unit === "mpg (UK)")
    return ((100 / KM_PER_MILE) * LITERS_PER_UK_GALLON) / value;
  throw new Error(`Unknown fuel consumption unit “${unit}”.`);
}

function consumptionOutputs(litersPer100Km: number) {
  return {
    kmPerLiter: 100 / litersPer100Km,
    mpgUS: ((100 / KM_PER_MILE) * LITERS_PER_US_GALLON) / litersPer100Km,
    mpgUK: ((100 / KM_PER_MILE) * LITERS_PER_UK_GALLON) / litersPer100Km,
  };
}

/* --------------------------------- tires ---------------------------------- */

type TireSize = { width: number; aspect: number; rim: number };

function parseTireSize(raw: string): TireSize {
  const match = /^(\d{2,3})\s*\/\s*(\d{2})\s*[A-Z]*\s*(\d{2}(?:\.\d)?)$/i.exec(
    raw.trim(),
  );
  if (!match)
    throw new Error("Use the format width/aspectRrim, for example 205/55R16.");
  const width = Number(match[1]);
  const aspect = Number(match[2]);
  const rim = Number(match[3]);
  assertRange(width, 50, 400, "Tire width");
  assertRange(aspect, 10, 100, "Aspect ratio");
  assertRange(rim, 8, 30, "Rim diameter");
  return { width, aspect, rim };
}

function tireGeometry(size: TireSize) {
  const sidewallMm = (size.width * size.aspect) / 100;
  const diameterMm = size.rim * MM_PER_INCH + 2 * sidewallMm;
  const circumferenceMm = Math.PI * diameterMm;
  return {
    sidewallMm,
    diameterMm,
    diameterIn: diameterMm / MM_PER_INCH,
    circumferenceMm,
    circumferenceIn: circumferenceMm / MM_PER_INCH,
  };
}

function readTireSize(input: CalculatorInput): TireSize {
  const text = s(input, "tireSize").trim();
  if (text) return parseTireSize(text);
  return {
    width: n(input, "width"),
    aspect: n(input, "aspect"),
    rim: n(input, "rim"),
  };
}

/* ------------------------------- road friction ------------------------------ */

const ROAD_CONDITIONS: Record<string, number> = {
  "dry asphalt": 0.7,
  "wet asphalt": 0.4,
  "packed snow": 0.2,
  ice: 0.1,
};

/* ---------------------------------- specs ---------------------------------- */

export const automotiveSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "fuel_consumption_calculator",
    name: "Fuel Consumption Calculator",
    slug: "fuel-consumption",
    topic: "everyday",
    description:
      "Convert distance and fuel used into L/100 km, km/L and US or UK mpg.",
    keywords: ["fuel consumption", "mpg", "L/100 km", "km per litre"],
    formula: {
      id: "automotive.fuel_consumption",
      expression:
        "L/100 km = fuel used ÷ distance × 100; km/L = distance ÷ fuel; mpg = 235.214583 ÷ (L/100 km) (US)",
      variables: "distance in km, fuel in litres",
      assumptions: [
        "US mpg uses the US gallon (3.785411784 L); UK mpg uses the imperial gallon (4.54609 L).",
        "Lower L/100 km is better; higher km/L or mpg is better.",
      ],
      source: "Fuel economy definitions",
    },
    fields: [
      {
        key: "distanceKm",
        label: "Distance travelled (km)",
        kind: "number",
        default: 500,
        min: 0,
      },
      {
        key: "fuelUsedL",
        label: "Fuel used (L)",
        kind: "number",
        default: 35,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "lPer100Km",
        label: "Consumption (metric, Europe/Canada)",
        kind: "number",
        unit: "L/100 km",
      },
      {
        key: "kmPerLiter",
        label: "Consumption (metric, Japan/LatAm)",
        kind: "number",
        unit: "km/L",
      },
      {
        key: "mpgUS",
        label: "Consumption (US)",
        kind: "number",
        unit: "mpg (US)",
      },
      {
        key: "mpgUK",
        label: "Consumption (UK)",
        kind: "number",
        unit: "mpg (UK)",
      },
    ],
    example: { distanceKm: 500, fuelUsedL: 35 },
    compute: (input) => {
      const distance = assertPositive(n(input, "distanceKm"), "Distance");
      const fuel = assertPositive(n(input, "fuelUsedL"), "Fuel used");
      const litersPer100Km = (fuel / distance) * 100;
      if (!Number.isFinite(litersPer100Km))
        throw new Error("The consumption is out of range.");
      return {
        lPer100Km: litersPer100Km,
        ...consumptionOutputs(litersPer100Km),
      };
    },
  }),

  defineCalculator({
    id: "fuel_cost_calculator",
    name: "Fuel Cost Calculator",
    slug: "fuel-cost",
    topic: "everyday",
    description:
      "Estimate the fuel used and the total cost of a trip from distance, consumption and fuel price.",
    keywords: ["fuel cost", "trip cost", "petrol price", "diesel price"],
    formula: {
      id: "automotive.fuel_cost",
      expression:
        "litres = distance × (L/100 km) ÷ 100; cost = litres × price per litre",
      variables:
        "distance in km, consumption in the selected unit, price per litre",
      assumptions: [
        "Consumption is converted to L/100 km before use; US and UK mpg differ by gallon size.",
        "Price is per litre; for per-gallon prices divide the price by 3.785 (US) or 4.546 (UK) first.",
      ],
      source: "Fuel economy definitions",
    },
    fields: [
      {
        key: "distanceKm",
        label: "Distance (km)",
        kind: "number",
        default: 500,
        min: 0,
      },
      {
        key: "consumption",
        label: "Fuel consumption",
        kind: "number",
        default: 7,
        min: 0,
      },
      {
        key: "consumptionUnit",
        label: "Consumption unit",
        kind: "select",
        default: "L/100 km",
        options: FUEL_UNITS,
      },
      {
        key: "pricePerLiter",
        label: "Fuel price per litre (your currency)",
        kind: "number",
        default: 1.5,
        min: 0,
      },
    ],
    outputs: [
      { key: "fuelUsedL", label: "Fuel used", kind: "number", unit: "L" },
      { key: "totalCost", label: "Total fuel cost", kind: "number" },
      { key: "costPer100Km", label: "Cost per 100 km", kind: "number" },
      { key: "costPerKm", label: "Cost per km", kind: "number" },
    ],
    example: {
      distanceKm: 500,
      consumption: 7,
      consumptionUnit: "L/100 km",
      pricePerLiter: 1.5,
    },
    compute: (input) => {
      const distance = assertPositive(n(input, "distanceKm"), "Distance");
      const litersPer100Km = toLitersPer100Km(
        n(input, "consumption"),
        s(input, "consumptionUnit"),
      );
      const price = assertNonNegative(n(input, "pricePerLiter"), "Fuel price");
      const fuelUsedL = (distance * litersPer100Km) / 100;
      const totalCost = fuelUsedL * price;
      if (![fuelUsedL, totalCost].every(Number.isFinite))
        throw new Error("The fuel cost is out of range.");
      return {
        fuelUsedL,
        totalCost,
        costPer100Km: litersPer100Km * price,
        costPerKm: totalCost / distance,
      };
    },
  }),

  defineCalculator({
    id: "trip_fuel_calculator",
    name: "Trip Fuel Calculator",
    slug: "trip-fuel",
    topic: "everyday",
    description: "Estimate the fuel a trip needs, including a reserve margin.",
    keywords: ["trip fuel", "fuel needed", "reserve", "road trip"],
    formula: {
      id: "automotive.trip_fuel",
      expression:
        "litres = distance × (L/100 km) ÷ 100; with reserve = litres × (1 + reserve % ÷ 100)",
      variables: "distance in km, consumption in the selected unit",
      assumptions: [
        "The reserve margin covers detours, traffic and refuelling gaps.",
      ],
      source: "Fuel economy definitions",
    },
    fields: [
      {
        key: "distanceKm",
        label: "Trip distance (km)",
        kind: "number",
        default: 450,
        min: 0,
      },
      {
        key: "consumption",
        label: "Fuel consumption",
        kind: "number",
        default: 7.5,
        min: 0,
      },
      {
        key: "consumptionUnit",
        label: "Consumption unit",
        kind: "select",
        default: "L/100 km",
        options: FUEL_UNITS,
      },
      {
        key: "reservePercent",
        label: "Reserve (%)",
        kind: "number",
        default: 10,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "lPer100Km",
        label: "Consumption in L/100 km",
        kind: "number",
        unit: "L/100 km",
      },
      { key: "fuelNeededL", label: "Fuel needed", kind: "number", unit: "L" },
      {
        key: "fuelWithReserveL",
        label: "Fuel with reserve",
        kind: "number",
        unit: "L",
      },
    ],
    example: {
      distanceKm: 450,
      consumption: 7.5,
      consumptionUnit: "L/100 km",
      reservePercent: 10,
    },
    compute: (input) => {
      const distance = assertPositive(n(input, "distanceKm"), "Distance");
      const litersPer100Km = toLitersPer100Km(
        n(input, "consumption"),
        s(input, "consumptionUnit"),
      );
      const reserve = assertNonNegative(n(input, "reservePercent"), "Reserve");
      const fuelNeededL = (distance * litersPer100Km) / 100;
      const fuelWithReserveL = fuelNeededL * (1 + reserve / 100);
      if (!Number.isFinite(fuelWithReserveL))
        throw new Error("The fuel requirement is out of range.");
      return { lPer100Km: litersPer100Km, fuelNeededL, fuelWithReserveL };
    },
  }),

  defineCalculator({
    id: "travel_time_calculator",
    name: "Travel Time Calculator",
    slug: "travel-time",
    topic: "everyday",
    description:
      "Estimate how long a trip takes from distance and average speed.",
    keywords: ["travel time", "drive time", "ETA", "hours and minutes"],
    formula: {
      id: "automotive.travel_time",
      expression: "time = distance ÷ average speed",
      variables: "distance in km, speed in km/h, time in hours",
      assumptions: [
        "The average speed already includes stops; it is not the speed limit.",
        "Traffic, weather and breaks are not modelled separately.",
      ],
      source: "Uniform motion definition",
    },
    fields: [
      {
        key: "distanceKm",
        label: "Distance (km)",
        kind: "number",
        default: 240,
        min: 0,
      },
      {
        key: "averageSpeedKmh",
        label: "Average speed (km/h)",
        kind: "number",
        default: 80,
        min: 0,
      },
    ],
    outputs: [
      { key: "hours", label: "Time", kind: "number", unit: "h" },
      { key: "minutes", label: "Time", kind: "number", unit: "min" },
      { key: "formatted", label: "Formatted", kind: "text" },
    ],
    example: { distanceKm: 240, averageSpeedKmh: 80 },
    compute: (input) => {
      const distance = assertNonNegative(n(input, "distanceKm"), "Distance");
      const speed = assertPositive(
        n(input, "averageSpeedKmh"),
        "Average speed",
      );
      const hours = distance / speed;
      const roundedMinutes = Math.round(hours * 60);
      const wholeHours = Math.floor(roundedMinutes / 60);
      const minutesPart = roundedMinutes % 60;
      const formatted =
        wholeHours > 0
          ? `${wholeHours} h${minutesPart ? ` ${minutesPart} min` : ""}`
          : `${minutesPart} min`;
      return { hours, minutes: hours * 60, formatted };
    },
  }),

  defineCalculator({
    id: "average_travel_speed_calculator",
    name: "Average Travel Speed Calculator",
    slug: "average-travel-speed",
    topic: "everyday",
    description:
      "Find the average speed of a trip from distance and elapsed time.",
    keywords: ["average speed", "km/h", "mph", "trip speed"],
    formula: {
      id: "automotive.average_speed",
      expression: "speed = distance ÷ time",
      variables: "distance in km, time in hours",
      assumptions: ["Average speed over the whole trip, including any stops."],
      source: "Uniform motion definition",
    },
    fields: [
      {
        key: "distanceKm",
        label: "Distance (km)",
        kind: "number",
        default: 240,
        min: 0,
      },
      {
        key: "timeHours",
        label: "Time (h)",
        kind: "number",
        default: 3,
        min: 0,
      },
    ],
    outputs: [
      { key: "kmh", label: "Average speed", kind: "number", unit: "km/h" },
      { key: "mph", label: "Average speed", kind: "number", unit: "mph" },
      { key: "ms", label: "Average speed", kind: "number", unit: "m/s" },
    ],
    example: { distanceKm: 240, timeHours: 3 },
    compute: (input) => {
      const distance = assertNonNegative(n(input, "distanceKm"), "Distance");
      const time = assertPositive(n(input, "timeHours"), "Time");
      const kmh = distance / time;
      return { kmh, mph: kmh / KM_PER_MILE, ms: kmh / 3.6 };
    },
  }),

  defineCalculator({
    id: "vehicle_stopping_distance_estimator",
    name: "Vehicle Stopping Distance Estimator",
    slug: "vehicle-stopping-distance",
    topic: "everyday",
    description:
      "Estimate reaction plus braking distance for a speed, reaction time and road condition.",
    keywords: [
      "stopping distance",
      "reaction distance",
      "braking distance",
      "wet road",
    ],
    formula: {
      id: "automotive.stopping_distance",
      expression: "stopping distance = v × t_reaction + v² ÷ (2 × μ × g)",
      variables:
        "v = speed in m/s, t = reaction time in s, μ = tire–road friction, g = 9.80665 m/s²",
      assumptions: [
        "Estimate only: depends on tires, road surface, vehicle load and the driver's reaction time.",
        "Typical friction: dry asphalt ≈ 0.7, wet asphalt ≈ 0.4, packed snow ≈ 0.2, ice ≈ 0.1.",
        "Braking is assumed at the limit of grip with no grade and no ABS-specific effects.",
      ],
      source: "Newtonian mechanics; standard road-friction ranges",
    },
    fields: [
      {
        key: "speedKmh",
        label: "Speed (km/h)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "reactionTime",
        label: "Reaction time (s)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "roadCondition",
        label: "Road condition",
        kind: "select",
        default: "dry asphalt",
        options: ["dry asphalt", "wet asphalt", "packed snow", "ice"],
      },
    ],
    outputs: [
      {
        key: "reactionDistanceM",
        label: "Reaction distance",
        kind: "number",
        unit: "m",
      },
      {
        key: "brakingDistanceM",
        label: "Braking distance",
        kind: "number",
        unit: "m",
      },
      {
        key: "stoppingDistanceM",
        label: "Total stopping distance",
        kind: "number",
        unit: "m",
      },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { speedKmh: 100, reactionTime: 1, roadCondition: "dry asphalt" },
    compute: (input) => {
      const speedKmh = assertNonNegative(n(input, "speedKmh"), "Speed");
      const reactionTime = assertNonNegative(
        n(input, "reactionTime"),
        "Reaction time",
      );
      if (reactionTime > 10)
        throw new Error("Reaction time must be at most 10 s.");
      const condition = s(input, "roadCondition");
      const friction = ROAD_CONDITIONS[condition];
      if (friction === undefined)
        throw new Error(`Unknown road condition “${condition}”.`);
      const speedMs = speedKmh / 3.6;
      const reactionDistanceM = speedMs * reactionTime;
      const brakingDistanceM =
        (speedMs * speedMs) / (2 * friction * STANDARD_GRAVITY);
      const stoppingDistanceM = reactionDistanceM + brakingDistanceM;
      if (!Number.isFinite(stoppingDistanceM))
        throw new Error("The stopping distance is out of range.");
      return {
        reactionDistanceM,
        brakingDistanceM,
        stoppingDistanceM,
        note: `Estimate only, using μ = ${friction} for ${condition}. Real distance depends on tires, road surface, load and reaction time.`,
      };
    },
  }),

  defineCalculator({
    id: "vehicle_braking_distance_estimator",
    name: "Vehicle Braking Distance Estimator",
    slug: "vehicle-braking-distance",
    topic: "everyday",
    description:
      "Estimate braking distance from speed and a tire–road friction coefficient.",
    keywords: ["braking distance", "friction coefficient", "v²/(2µg)"],
    formula: {
      id: "automotive.braking_distance",
      expression: "braking distance = v² ÷ (2 × μ × g)",
      variables: "v = speed in m/s, μ = tire–road friction, g = 9.80665 m/s²",
      assumptions: [
        "Estimate only, assuming braking at the limit of grip with no reaction time.",
        "μ is typically 0.7 on dry asphalt, 0.4 on wet asphalt and 0.1 on ice.",
      ],
      source: "Newtonian mechanics; standard road-friction ranges",
    },
    fields: [
      {
        key: "speedKmh",
        label: "Speed (km/h)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "frictionCoefficient",
        label: "Friction coefficient μ",
        kind: "number",
        default: 0.7,
        min: 0.05,
        max: 1.5,
      },
    ],
    outputs: [
      {
        key: "brakingDistanceM",
        label: "Braking distance",
        kind: "number",
        unit: "m",
      },
      { key: "speedMs", label: "Speed", kind: "number", unit: "m/s" },
      {
        key: "deceleration",
        label: "Maximum deceleration",
        kind: "number",
        unit: "m/s²",
      },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { speedKmh: 100, frictionCoefficient: 0.7 },
    compute: (input) => {
      const speedKmh = assertNonNegative(n(input, "speedKmh"), "Speed");
      const friction = assertRange(
        n(input, "frictionCoefficient"),
        0.05,
        1.5,
        "Friction coefficient",
      );
      const speedMs = speedKmh / 3.6;
      const deceleration = friction * STANDARD_GRAVITY;
      return {
        brakingDistanceM: (speedMs * speedMs) / (2 * deceleration),
        speedMs,
        deceleration,
        note: "Estimate only, with no reaction time and braking at the limit of grip.",
      };
    },
  }),

  defineCalculator({
    id: "tire_size_calculator",
    name: "Tire Size Calculator",
    slug: "tire-size",
    topic: "everyday",
    description:
      "Decode a tire size such as 205/55R16 into sidewall height, overall diameter and circumference.",
    keywords: ["tire size", "205/55R16", "sidewall", "overall diameter"],
    formula: {
      id: "automotive.tire_size",
      expression:
        "diameter = rim × 25.4 + 2 × (width × aspect ÷ 100); circumference = π × diameter",
      variables:
        "width and sidewall in mm, rim diameter in inches, diameter in mm",
      assumptions: [
        "Nominal tire dimensions; actual mounted dimensions vary by manufacturer, load and inflation.",
        "The rim diameter is in inches, as marked on the tire.",
      ],
      source: "Tire size designation (width/aspectRrim)",
    },
    fields: [
      {
        key: "tireSize",
        label: "Tire size",
        kind: "text",
        default: "205/55R16",
        hint: "Text format wins when filled; clear it to use the fields below.",
      },
      {
        key: "width",
        label: "Width (mm)",
        kind: "number",
        default: 205,
        min: 50,
        max: 400,
      },
      {
        key: "aspect",
        label: "Aspect ratio (%)",
        kind: "number",
        default: 55,
        min: 10,
        max: 100,
      },
      {
        key: "rim",
        label: "Rim diameter (in)",
        kind: "number",
        default: 16,
        min: 8,
        max: 30,
      },
    ],
    outputs: [
      {
        key: "diameterIn",
        label: "Overall diameter",
        kind: "number",
        unit: "in",
      },
      {
        key: "diameterMm",
        label: "Overall diameter",
        kind: "number",
        unit: "mm",
      },
      {
        key: "sidewallMm",
        label: "Sidewall height",
        kind: "number",
        unit: "mm",
      },
      {
        key: "circumferenceIn",
        label: "Circumference",
        kind: "number",
        unit: "in",
      },
      { key: "revolutionsPerKm", label: "Revolutions per km", kind: "number" },
    ],
    example: { tireSize: "205/55R16", width: 205, aspect: 55, rim: 16 },
    compute: (input) => {
      const geometry = tireGeometry(readTireSize(input));
      return {
        diameterIn: geometry.diameterIn,
        diameterMm: geometry.diameterMm,
        sidewallMm: geometry.sidewallMm,
        circumferenceIn: geometry.circumferenceIn,
        revolutionsPerKm: 1_000_000 / geometry.circumferenceMm,
      };
    },
  }),

  defineCalculator({
    id: "tire_circumference_calculator",
    name: "Tire Circumference Calculator",
    slug: "tire-circumference",
    topic: "everyday",
    description:
      "Find tire circumference and revolutions per kilometre or mile from width, aspect ratio and rim.",
    keywords: ["tire circumference", "rolling circumference", "revs per mile"],
    formula: {
      id: "automotive.tire_circumference",
      expression: "circumference = π × (rim × 25.4 + 2 × width × aspect ÷ 100)",
      variables: "width and diameter in mm, rim in inches",
      assumptions: [
        "Nominal geometry; rolling circumference is slightly smaller under load.",
        "Used for speedometer and gearing estimates.",
      ],
      source: "Tire size designation (width/aspectRrim)",
    },
    fields: [
      {
        key: "width",
        label: "Width (mm)",
        kind: "number",
        default: 205,
        min: 50,
        max: 400,
      },
      {
        key: "aspect",
        label: "Aspect ratio (%)",
        kind: "number",
        default: 55,
        min: 10,
        max: 100,
      },
      {
        key: "rim",
        label: "Rim diameter (in)",
        kind: "number",
        default: 16,
        min: 8,
        max: 30,
      },
    ],
    outputs: [
      {
        key: "circumferenceMm",
        label: "Circumference",
        kind: "number",
        unit: "mm",
      },
      {
        key: "circumferenceIn",
        label: "Circumference",
        kind: "number",
        unit: "in",
      },
      {
        key: "diameterIn",
        label: "Overall diameter",
        kind: "number",
        unit: "in",
      },
      { key: "revolutionsPerKm", label: "Revolutions per km", kind: "number" },
      {
        key: "revolutionsPerMile",
        label: "Revolutions per mile",
        kind: "number",
      },
    ],
    example: { width: 205, aspect: 55, rim: 16 },
    compute: (input) => {
      const geometry = tireGeometry({
        width: n(input, "width"),
        aspect: n(input, "aspect"),
        rim: n(input, "rim"),
      });
      if (
        !Number.isFinite(geometry.circumferenceMm) ||
        geometry.circumferenceMm <= 0
      )
        throw new Error("The tire dimensions are out of range.");
      return {
        circumferenceMm: geometry.circumferenceMm,
        circumferenceIn: geometry.circumferenceIn,
        diameterIn: geometry.diameterIn,
        revolutionsPerKm: 1_000_000 / geometry.circumferenceMm,
        revolutionsPerMile: 1_609_344 / geometry.circumferenceMm,
      };
    },
  }),

  defineCalculator({
    id: "speedometer_error_calculator",
    name: "Speedometer Error Calculator",
    slug: "speedometer-error",
    topic: "everyday",
    description:
      "Compare original and new tire diameters to see the true speed and speedometer error.",
    keywords: [
      "speedometer error",
      "tire diameter",
      "actual speed",
      "odometer",
    ],
    formula: {
      id: "automotive.speedometer_error",
      expression:
        "actual speed = indicated speed × (new tire diameter ÷ original tire diameter)",
      variables: "diameters from width × aspect ÷ 100 and rim × 25.4",
      assumptions: [
        "The speedometer is calibrated for the original tire size.",
        "Nominal tire dimensions; actual mounted diameters vary.",
        "A larger new tire makes the actual speed higher than indicated.",
      ],
      source: "Tire size designation and speedometer gearing",
    },
    fields: [
      {
        key: "indicatedSpeedKmh",
        label: "Indicated speed (km/h)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "originalTire",
        label: "Original tire size",
        kind: "text",
        default: "205/55R16",
      },
      {
        key: "newTire",
        label: "New tire size",
        kind: "text",
        default: "215/60R16",
      },
    ],
    outputs: [
      {
        key: "actualSpeedKmh",
        label: "Actual speed",
        kind: "number",
        unit: "km/h",
      },
      {
        key: "errorPercent",
        label: "Speedometer error",
        kind: "number",
        unit: "%",
      },
      {
        key: "differenceKmh",
        label: "Difference",
        kind: "number",
        unit: "km/h",
      },
      {
        key: "originalDiameterIn",
        label: "Original diameter",
        kind: "number",
        unit: "in",
      },
      {
        key: "newDiameterIn",
        label: "New diameter",
        kind: "number",
        unit: "in",
      },
    ],
    example: {
      indicatedSpeedKmh: 100,
      originalTire: "205/55R16",
      newTire: "215/60R16",
    },
    compute: (input) => {
      const indicated = assertNonNegative(
        n(input, "indicatedSpeedKmh"),
        "Indicated speed",
      );
      const original = tireGeometry(parseTireSize(s(input, "originalTire")));
      const replacement = tireGeometry(parseTireSize(s(input, "newTire")));
      const ratio = replacement.diameterMm / original.diameterMm;
      const actualSpeedKmh = indicated * ratio;
      return {
        actualSpeedKmh,
        errorPercent: (ratio - 1) * 100,
        differenceKmh: actualSpeedKmh - indicated,
        originalDiameterIn: original.diameterIn,
        newDiameterIn: replacement.diameterIn,
      };
    },
  }),

  defineCalculator({
    id: "engine_displacement_calculator",
    name: "Engine Displacement Calculator",
    slug: "engine-displacement",
    topic: "everyday",
    description:
      "Compute engine displacement in cc, litres and cubic inches from bore, stroke and cylinders.",
    keywords: ["engine displacement", "bore", "stroke", "cc", "cubic inches"],
    formula: {
      id: "automotive.engine_displacement",
      expression: "displacement = (π ÷ 4) × bore² × stroke × cylinders",
      variables:
        "bore and stroke in mm, result in mm³ then converted to cc, L and in³",
      assumptions: [
        "Nominal dimensions; real displacement uses the measured bore and stroke.",
        "1 cc = 1 cm³ = 1000 mm³; 1 in³ = 16.387064 cm³.",
      ],
      source: "Cylinder volume geometry",
    },
    fields: [
      {
        key: "boreMm",
        label: "Bore (mm)",
        kind: "number",
        default: 86,
        min: 0,
      },
      {
        key: "strokeMm",
        label: "Stroke (mm)",
        kind: "number",
        default: 86,
        min: 0,
      },
      {
        key: "cylinders",
        label: "Cylinders",
        kind: "number",
        default: 4,
        min: 1,
        max: 16,
        step: 1,
      },
    ],
    outputs: [
      {
        key: "displacementCc",
        label: "Displacement",
        kind: "number",
        unit: "cc",
      },
      {
        key: "displacementL",
        label: "Displacement",
        kind: "number",
        unit: "L",
      },
      {
        key: "displacementCuIn",
        label: "Displacement",
        kind: "number",
        unit: "in³",
      },
      {
        key: "perCylinderCc",
        label: "Per cylinder",
        kind: "number",
        unit: "cc",
      },
    ],
    example: { boreMm: 86, strokeMm: 86, cylinders: 4 },
    compute: (input) => {
      const bore = assertPositive(n(input, "boreMm"), "Bore");
      const stroke = assertPositive(n(input, "strokeMm"), "Stroke");
      const cylinders = assertRange(
        assertInteger(n(input, "cylinders"), "Cylinders"),
        1,
        16,
        "Cylinders",
      );
      const perCylinderCc = ((Math.PI / 4) * bore * bore * stroke) / 1000;
      const displacementCc = perCylinderCc * cylinders;
      if (!Number.isFinite(displacementCc))
        throw new Error("The displacement is out of range.");
      return {
        displacementCc,
        displacementL: displacementCc / 1000,
        displacementCuIn: displacementCc / 16.387064,
        perCylinderCc,
      };
    },
  }),

  defineCalculator({
    id: "engine_compression_ratio_calculator",
    name: "Engine Compression Ratio Calculator",
    slug: "engine-compression-ratio",
    topic: "everyday",
    description:
      "Find the static compression ratio from swept cylinder volume and clearance volume.",
    keywords: ["compression ratio", "clearance volume", "swept volume", "CR"],
    formula: {
      id: "automotive.compression_ratio",
      expression: "CR = (swept volume + clearance volume) ÷ clearance volume",
      variables:
        "swept volume from bore and stroke in cc; clearance volume in cc",
      assumptions: [
        "Static geometric ratio; it ignores valve timing and dynamic effects.",
        "Clearance volume is the combustion chamber plus gasket plus piston-top volume at TDC.",
        "Requires the real measured clearance volume for an accurate result.",
      ],
      source: "Definition of compression ratio",
    },
    fields: [
      {
        key: "boreMm",
        label: "Bore (mm)",
        kind: "number",
        default: 86,
        min: 0,
      },
      {
        key: "strokeMm",
        label: "Stroke (mm)",
        kind: "number",
        default: 86,
        min: 0,
      },
      {
        key: "clearanceVolumeCc",
        label: "Clearance volume (cc)",
        kind: "number",
        default: 55,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "compressionRatio",
        label: "Compression ratio",
        kind: "number",
        unit: ":1",
      },
      {
        key: "sweptVolumeCc",
        label: "Swept volume (one cylinder)",
        kind: "number",
        unit: "cc",
      },
      {
        key: "clearanceVolumeCc",
        label: "Clearance volume",
        kind: "number",
        unit: "cc",
      },
      {
        key: "totalVolumeCc",
        label: "Total volume at BDC",
        kind: "number",
        unit: "cc",
      },
    ],
    example: { boreMm: 86, strokeMm: 86, clearanceVolumeCc: 55 },
    compute: (input) => {
      const bore = assertPositive(n(input, "boreMm"), "Bore");
      const stroke = assertPositive(n(input, "strokeMm"), "Stroke");
      const clearance = assertPositive(
        n(input, "clearanceVolumeCc"),
        "Clearance volume",
      );
      const swept = ((Math.PI / 4) * bore * bore * stroke) / 1000;
      const compressionRatio = (swept + clearance) / clearance;
      if (!Number.isFinite(compressionRatio))
        throw new Error("The compression ratio is out of range.");
      return {
        compressionRatio,
        sweptVolumeCc: swept,
        clearanceVolumeCc: clearance,
        totalVolumeCc: swept + clearance,
      };
    },
  }),

  defineCalculator({
    id: "power_to_weight_ratio_calculator",
    name: "Power-to-Weight Ratio Calculator",
    slug: "power-to-weight-ratio",
    topic: "everyday",
    description:
      "Compute power-to-weight in W/kg, kW/kg and hp/lb for a vehicle.",
    keywords: ["power to weight", "W/kg", "hp/lb", "performance ratio"],
    formula: {
      id: "automotive.power_to_weight",
      expression: "W/kg = power (W) ÷ mass (kg); hp/lb = hp ÷ lb",
      variables:
        "power in kW, mass in kg; 1 hp = 0.745699872 kW, 1 lb = 0.45359237 kg",
      assumptions: [
        "Higher is generally quicker; it is not a lap time and ignores gearing, traction and aerodynamics.",
      ],
      source: "Mechanical power and mass units",
    },
    fields: [
      {
        key: "powerKw",
        label: "Power (kW)",
        kind: "number",
        default: 150,
        min: 0,
      },
      {
        key: "massKg",
        label: "Mass (kg)",
        kind: "number",
        default: 1500,
        min: 0,
      },
    ],
    outputs: [
      { key: "wPerKg", label: "Power-to-weight", kind: "number", unit: "W/kg" },
      {
        key: "kwPerKg",
        label: "Power-to-weight",
        kind: "number",
        unit: "kW/kg",
      },
      {
        key: "hpPerLb",
        label: "Power-to-weight",
        kind: "number",
        unit: "hp/lb",
      },
    ],
    example: { powerKw: 150, massKg: 1500 },
    compute: (input) => {
      const powerKw = assertNonNegative(n(input, "powerKw"), "Power");
      const massKg = assertPositive(n(input, "massKg"), "Mass");
      const wPerKg = (powerKw * 1000) / massKg;
      return {
        wPerKg,
        kwPerKg: powerKw / massKg,
        hpPerLb: powerKw / KW_PER_HP / (massKg / KG_PER_LB),
      };
    },
  }),

  defineCalculator({
    id: "ev_charging_time_calculator",
    name: "EV Charging Time Calculator",
    slug: "ev-charging-time",
    topic: "everyday",
    description:
      "Estimate EV charging time from battery size, charge window, charger power and efficiency.",
    keywords: [
      "EV charging time",
      "battery kWh",
      "charger kW",
      "state of charge",
    ],
    formula: {
      id: "automotive.ev_charging_time",
      expression:
        "energy = battery kWh × (target − start) ÷ 100; time = energy ÷ (charger kW × efficiency)",
      variables:
        "state of charge in %, charger power in kW, efficiency as a fraction",
      assumptions: [
        "Charging is not perfectly flat: real cars taper above roughly 80% state of charge.",
        "Efficiency accounts for AC-to-battery losses; 90% is typical for AC charging.",
        "The estimate ignores temperature, battery limits and charger sharing.",
      ],
      source: "Energy = power × time; battery capacity definition",
    },
    fields: [
      {
        key: "batteryKwh",
        label: "Battery capacity (kWh)",
        kind: "number",
        default: 60,
        min: 0,
      },
      {
        key: "startPercent",
        label: "Starting charge (%)",
        kind: "number",
        default: 20,
        min: 0,
        max: 100,
      },
      {
        key: "targetPercent",
        label: "Target charge (%)",
        kind: "number",
        default: 80,
        min: 0,
        max: 100,
      },
      {
        key: "chargerKw",
        label: "Charger power (kW)",
        kind: "number",
        default: 11,
        min: 0,
      },
      {
        key: "efficiencyPercent",
        label: "Charging efficiency (%)",
        kind: "number",
        default: 90,
        min: 1,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "energyNeededKwh",
        label: "Energy to add",
        kind: "number",
        unit: "kWh",
      },
      { key: "timeHours", label: "Charging time", kind: "number", unit: "h" },
      {
        key: "timeMinutes",
        label: "Charging time",
        kind: "number",
        unit: "min",
      },
      {
        key: "effectivePowerKw",
        label: "Effective charger power",
        kind: "number",
        unit: "kW",
      },
    ],
    example: {
      batteryKwh: 60,
      startPercent: 20,
      targetPercent: 80,
      chargerKw: 11,
      efficiencyPercent: 90,
    },
    compute: (input) => {
      const battery = assertPositive(
        n(input, "batteryKwh"),
        "Battery capacity",
      );
      const start = assertRange(
        n(input, "startPercent"),
        0,
        100,
        "Starting charge",
      );
      const target = assertRange(
        n(input, "targetPercent"),
        0,
        100,
        "Target charge",
      );
      if (target <= start)
        throw new Error(
          "The target charge must be greater than the starting charge.",
        );
      const charger = assertPositive(n(input, "chargerKw"), "Charger power");
      const efficiency = assertRange(
        n(input, "efficiencyPercent"),
        1,
        100,
        "Charging efficiency",
      );
      const energyNeededKwh = (battery * (target - start)) / 100;
      const effectivePowerKw = charger * (efficiency / 100);
      const timeHours = energyNeededKwh / effectivePowerKw;
      if (!Number.isFinite(timeHours))
        throw new Error("The charging time is out of range.");
      return {
        energyNeededKwh,
        timeHours,
        timeMinutes: timeHours * 60,
        effectivePowerKw,
      };
    },
  }),

  defineCalculator({
    id: "ev_energy_consumption_calculator",
    name: "EV Energy Consumption Calculator",
    slug: "ev-energy-consumption",
    topic: "everyday",
    description:
      "Convert distance and energy used into kWh/100 km, Wh/km, km/kWh and mi/kWh.",
    keywords: ["EV consumption", "kWh/100 km", "mi/kWh", "efficiency"],
    formula: {
      id: "automotive.ev_consumption",
      expression:
        "kWh/100 km = energy ÷ distance × 100; mi/kWh = (distance ÷ 1.609344) ÷ energy",
      variables: "distance in km, energy in kWh",
      assumptions: [
        "Measured at the battery, not the wall; wall-to-battery losses are not included.",
        "Lower kWh/100 km is better; higher mi/kWh is better.",
      ],
      source: "Energy consumption definitions",
    },
    fields: [
      {
        key: "distanceKm",
        label: "Distance (km)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "energyKwh",
        label: "Energy used (kWh)",
        kind: "number",
        default: 15,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "kwhPer100Km",
        label: "Consumption",
        kind: "number",
        unit: "kWh/100 km",
      },
      { key: "whPerKm", label: "Consumption", kind: "number", unit: "Wh/km" },
      { key: "kmPerKwh", label: "Efficiency", kind: "number", unit: "km/kWh" },
      {
        key: "miPerKwh",
        label: "Efficiency (US/UK)",
        kind: "number",
        unit: "mi/kWh",
      },
    ],
    example: { distanceKm: 100, energyKwh: 15 },
    compute: (input) => {
      const distance = assertPositive(n(input, "distanceKm"), "Distance");
      const energy = assertPositive(n(input, "energyKwh"), "Energy used");
      const kwhPer100Km = (energy / distance) * 100;
      return {
        kwhPer100Km,
        whPerKm: (energy * 1000) / distance,
        kmPerKwh: distance / energy,
        miPerKwh: distance / KM_PER_MILE / energy,
      };
    },
  }),
];
