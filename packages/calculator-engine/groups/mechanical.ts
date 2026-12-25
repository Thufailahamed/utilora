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
import { gcd } from "../core/math.ts";
import { PHYSICAL_CONSTANTS, STANDARD_GRAVITY } from "../constants.ts";

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

function finite(value: number, label = "Result"): number {
  if (!Number.isFinite(value))
    throw new Error(`${label} is outside the representable range.`);
  return value;
}

function kelvin(celsius: number, label: string): number {
  const value = celsius + 273.15;
  if (value < 0) throw new Error(`${label} is below absolute zero.`);
  return value;
}

/** Swamee–Jain explicit approximation of the Colebrook friction factor. */
function swameeJainFriction(
  reynolds: number,
  relativeRoughness: number,
): number {
  const term = relativeRoughness / 3.7 + 5.74 / reynolds ** 0.9;
  const logarithm = Math.log10(term);
  if (!Number.isFinite(logarithm) || logarithm === 0)
    throw new Error("The friction factor is undefined for these inputs.");
  return 0.25 / logarithm ** 2;
}

const LINEAR_EXPANSION_COEFFICIENTS: Record<string, number> = {
  steel: 12e-6,
  aluminum: 23e-6,
  copper: 17e-6,
  concrete: 10e-6,
  glass: 9e-6,
};

export const mechanicalSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "gear_ratio_calculator",
    name: "Gear Ratio Calculator",
    slug: "gear-ratio",
    topic: "engineering",
    description:
      "Find the gear ratio, torque multiplication and speed reduction between a driving and a driven gear.",
    keywords: ["gear ratio", "teeth ratio", "torque multiplier"],
    formula: {
      id: "mechanical.gear_ratio",
      expression: "gear ratio = driven teeth ÷ driver teeth",
      variables: "driverTeeth, drivenTeeth = tooth counts",
      assumptions: [
        "Ideal gears with no losses.",
        "Torque and speed multipliers ignore friction.",
      ],
      source: "Standard gear transmission relations",
    },
    fields: [
      {
        key: "driverTeeth",
        label: "Driver gear teeth",
        kind: "number",
        default: 20,
        min: 1,
        step: 1,
      },
      {
        key: "drivenTeeth",
        label: "Driven gear teeth",
        kind: "number",
        default: 40,
        min: 1,
        step: 1,
      },
    ],
    outputs: [
      {
        key: "gearRatio",
        label: "Gear ratio (driven : driver)",
        kind: "number",
      },
      { key: "torqueMultiplier", label: "Torque multiplier", kind: "number" },
      { key: "speedMultiplier", label: "Speed multiplier", kind: "number" },
      { key: "ratioText", label: "Ratio in lowest terms", kind: "text" },
    ],
    example: { driverTeeth: 20, drivenTeeth: 40 },
    compute: (input) => {
      const driver = assertPositive(
        assertInteger(n(input, "driverTeeth"), "Driver teeth"),
        "Driver teeth",
      );
      const driven = assertPositive(
        assertInteger(n(input, "drivenTeeth"), "Driven teeth"),
        "Driven teeth",
      );
      const ratio = driven / driver;
      const divisor = gcd(driven, driver) || 1;
      return {
        gearRatio: ratio,
        torqueMultiplier: ratio,
        speedMultiplier: 1 / ratio,
        ratioText: `${driven / divisor} : ${driver / divisor}`,
      };
    },
  }),

  defineCalculator({
    id: "gear_speed_calculator",
    name: "Gear Speed Calculator",
    slug: "gear-speed",
    topic: "engineering",
    description:
      "Find the output shaft speed of a gear pair from the input speed and both tooth counts.",
    keywords: ["gear rpm", "output speed", "speed reduction"],
    formula: {
      id: "mechanical.gear_speed",
      expression: "output speed = input speed × driver teeth ÷ driven teeth",
      variables: "inputSpeed in rpm",
      assumptions: ["Ideal meshing gears with no slip."],
      source: "Standard gear transmission relations",
    },
    fields: [
      {
        key: "inputSpeed",
        label: "Input speed (rpm)",
        kind: "number",
        default: 1000,
        min: 0,
      },
      {
        key: "driverTeeth",
        label: "Driver gear teeth",
        kind: "number",
        default: 20,
        min: 1,
        step: 1,
      },
      {
        key: "drivenTeeth",
        label: "Driven gear teeth",
        kind: "number",
        default: 40,
        min: 1,
        step: 1,
      },
    ],
    outputs: [
      {
        key: "outputSpeed",
        label: "Output speed",
        kind: "number",
        unit: "rpm",
      },
      {
        key: "gearRatio",
        label: "Gear ratio (driven : driver)",
        kind: "number",
      },
      {
        key: "speedChangePercent",
        label: "Speed change",
        kind: "number",
        unit: "%",
      },
    ],
    example: { inputSpeed: 1000, driverTeeth: 20, drivenTeeth: 40 },
    compute: (input) => {
      const inputSpeed = assertNonNegative(
        n(input, "inputSpeed"),
        "Input speed",
      );
      const driver = assertPositive(
        assertInteger(n(input, "driverTeeth"), "Driver teeth"),
        "Driver teeth",
      );
      const driven = assertPositive(
        assertInteger(n(input, "drivenTeeth"), "Driven teeth"),
        "Driven teeth",
      );
      const ratio = driven / driver;
      const outputSpeed = inputSpeed / ratio;
      return {
        outputSpeed,
        gearRatio: ratio,
        speedChangePercent:
          inputSpeed === 0 ? 0 : (outputSpeed / inputSpeed - 1) * 100,
      };
    },
  }),

  defineCalculator({
    id: "pulley_ratio_calculator",
    name: "Pulley Ratio Calculator",
    slug: "pulley-ratio",
    topic: "engineering",
    description:
      "Compare two pulley diameters to find the drive ratio and the driven pulley speed factor.",
    keywords: ["pulley ratio", "belt drive", "diameter ratio"],
    formula: {
      id: "mechanical.pulley_ratio",
      expression: "pulley ratio = driven diameter ÷ driver diameter",
      variables: "driverDiameter, drivenDiameter in the same unit",
      assumptions: [
        "No belt slip.",
        "Diameters are measured at the belt pitch line.",
      ],
      source: "Standard belt-drive kinematics",
    },
    fields: [
      {
        key: "driverDiameter",
        label: "Driver pulley diameter (mm)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "drivenDiameter",
        label: "Driven pulley diameter (mm)",
        kind: "number",
        default: 250,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "pulleyRatio",
        label: "Pulley ratio (driven : driver)",
        kind: "number",
      },
      {
        key: "speedMultiplier",
        label: "Driven speed multiplier",
        kind: "number",
      },
      { key: "summary", label: "Summary", kind: "text" },
    ],
    example: { driverDiameter: 100, drivenDiameter: 250 },
    compute: (input) => {
      const driver = assertPositive(
        n(input, "driverDiameter"),
        "Driver pulley diameter",
      );
      const driven = assertPositive(
        n(input, "drivenDiameter"),
        "Driven pulley diameter",
      );
      const ratio = driven / driver;
      return {
        pulleyRatio: ratio,
        speedMultiplier: driver / driven,
        summary: `The driven pulley turns at ${(100 / ratio).toFixed(2)}% of the driver speed.`,
      };
    },
  }),

  defineCalculator({
    id: "belt_length_calculator",
    name: "Belt Length Calculator",
    slug: "belt-length",
    topic: "engineering",
    description:
      "Estimate the open-belt length for two pulleys from their diameters and center distance.",
    keywords: ["belt length", "v-belt", "pulley belt"],
    formula: {
      id: "mechanical.belt_length",
      expression: "L = 2C + π(D + d)/2 + (D − d)²/(4C)",
      variables:
        "d = driver diameter, D = driven diameter, C = center distance",
      assumptions: [
        "Open (non-crossed) belt with negligible stretch and thickness.",
        "This is the standard approximate belt-length geometry.",
      ],
      source: "Two-pulley open-belt geometry",
    },
    fields: [
      {
        key: "driverDiameter",
        label: "Driver pulley diameter (mm)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "drivenDiameter",
        label: "Driven pulley diameter (mm)",
        kind: "number",
        default: 250,
        min: 0,
      },
      {
        key: "centerDistance",
        label: "Center distance (mm)",
        kind: "number",
        default: 400,
        min: 0,
      },
    ],
    outputs: [
      { key: "beltLength", label: "Belt length", kind: "number", unit: "mm" },
      {
        key: "beltLengthMeters",
        label: "Belt length",
        kind: "number",
        unit: "m",
      },
    ],
    example: { driverDiameter: 100, drivenDiameter: 250, centerDistance: 400 },
    compute: (input) => {
      const d = assertPositive(
        n(input, "driverDiameter"),
        "Driver pulley diameter",
      );
      const bigD = assertPositive(
        n(input, "drivenDiameter"),
        "Driven pulley diameter",
      );
      const center = assertPositive(
        n(input, "centerDistance"),
        "Center distance",
      );
      const belt =
        2 * center +
        (Math.PI * (bigD + d)) / 2 +
        (bigD - d) ** 2 / (4 * center);
      return { beltLength: belt, beltLengthMeters: belt / 1000 };
    },
  }),

  defineCalculator({
    id: "shaft_power_calculator",
    name: "Shaft Power Calculator",
    slug: "shaft-power",
    topic: "engineering",
    description:
      "Convert shaft torque and rotational speed into mechanical power.",
    keywords: ["shaft power", "torque rpm", "power from torque"],
    formula: {
      id: "mechanical.shaft_power",
      expression: "P = 2π N T / 60",
      variables: "N = speed in rpm, T = torque in N·m",
      assumptions: ["Steady rotation.", "Torque and power are magnitudes."],
      source: "Newtonian rotational mechanics",
    },
    fields: [
      {
        key: "torque",
        label: "Shaft torque (N·m)",
        kind: "number",
        default: 50,
        min: 0,
      },
      {
        key: "speed",
        label: "Rotational speed (rpm)",
        kind: "number",
        default: 1500,
        min: 0,
      },
    ],
    outputs: [
      { key: "power", label: "Shaft power", kind: "number", unit: "W" },
      { key: "powerKw", label: "Shaft power", kind: "number", unit: "kW" },
      {
        key: "angularVelocity",
        label: "Angular velocity",
        kind: "number",
        unit: "rad/s",
      },
    ],
    example: { torque: 50, speed: 1500 },
    compute: (input) => {
      const torque = assertNonNegative(n(input, "torque"), "Torque");
      const speed = assertNonNegative(n(input, "speed"), "Speed");
      const angularVelocity = (2 * Math.PI * speed) / 60;
      const power = finite(angularVelocity * torque, "Shaft power");
      return { power, powerKw: power / 1000, angularVelocity };
    },
  }),

  defineCalculator({
    id: "mechanical_advantage_calculator",
    name: "Mechanical Advantage Calculator",
    slug: "mechanical-advantage",
    topic: "engineering",
    description:
      "Find the ideal mechanical advantage of a lever and the load it can lift for a given effort.",
    keywords: ["mechanical advantage", "lever", "effort arm"],
    formula: {
      id: "mechanical.mechanical_advantage",
      expression: "MA = effort arm ÷ load arm; load force = effort force × MA",
      variables: "arms in the same unit, effort force in N",
      assumptions: [
        "Ideal (frictionless) lever.",
        "Distances are measured from the fulcrum.",
      ],
      source: "Classical lever mechanics (Archimedes)",
    },
    fields: [
      {
        key: "effortArm",
        label: "Effort arm (m)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "loadArm",
        label: "Load arm (m)",
        kind: "number",
        default: 0.5,
        min: 0,
      },
      {
        key: "effortForce",
        label: "Effort force (N)",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "mechanicalAdvantage",
        label: "Mechanical advantage",
        kind: "number",
      },
      { key: "loadForce", label: "Load force", kind: "number", unit: "N" },
      {
        key: "effortDistancePerMeter",
        label: "Effort distance per 1 m load lift",
        kind: "number",
        unit: "m",
      },
    ],
    example: { effortArm: 2, loadArm: 0.5, effortForce: 100 },
    compute: (input) => {
      const effortArm = assertPositive(n(input, "effortArm"), "Effort arm");
      const loadArm = assertPositive(n(input, "loadArm"), "Load arm");
      const effortForce = assertNonNegative(
        n(input, "effortForce"),
        "Effort force",
      );
      const advantage = effortArm / loadArm;
      return {
        mechanicalAdvantage: advantage,
        loadForce: finite(effortForce * advantage, "Load force"),
        effortDistancePerMeter: advantage,
      };
    },
  }),

  defineCalculator({
    id: "hydraulic_force_calculator",
    name: "Hydraulic Force Calculator",
    slug: "hydraulic-force",
    topic: "engineering",
    description:
      "Find the force a hydraulic piston produces from pressure and piston area.",
    keywords: ["hydraulic force", "piston force", "pascal principle"],
    formula: {
      id: "mechanical.hydraulic_force",
      expression: "F = p × A",
      variables: "p = pressure in Pa, A = piston area in m²",
      assumptions: ["Static pressure acting uniformly on the piston area."],
      source: "Pascal's principle",
    },
    fields: [
      {
        key: "pressure",
        label: "Hydraulic pressure (Pa)",
        kind: "number",
        default: 5000000,
        min: 0,
      },
      {
        key: "pistonArea",
        label: "Piston area (m²)",
        kind: "number",
        default: 0.01,
        min: 0,
      },
    ],
    outputs: [
      { key: "force", label: "Hydraulic force", kind: "number", unit: "N" },
      { key: "forceKn", label: "Hydraulic force", kind: "number", unit: "kN" },
    ],
    example: { pressure: 5000000, pistonArea: 0.01 },
    compute: (input) => {
      const pressure = assertNonNegative(n(input, "pressure"), "Pressure");
      const area = assertNonNegative(n(input, "pistonArea"), "Piston area");
      const force = finite(pressure * area, "Hydraulic force");
      return { force, forceKn: force / 1000 };
    },
  }),

  defineCalculator({
    id: "hydraulic_power_calculator",
    name: "Hydraulic Power Calculator",
    slug: "hydraulic-power",
    topic: "engineering",
    description: "Compute hydraulic power from pressure and flow rate.",
    keywords: ["hydraulic power", "pressure flow power", "pump output"],
    formula: {
      id: "mechanical.hydraulic_power",
      expression: "P = p × Q",
      variables: "p = pressure in Pa, Q = volumetric flow in m³/s",
      assumptions: ["Steady, incompressible flow with no losses."],
      source: "Fluid power definition",
    },
    fields: [
      {
        key: "pressure",
        label: "Hydraulic pressure (Pa)",
        kind: "number",
        default: 10000000,
        min: 0,
      },
      {
        key: "flowRate",
        label: "Flow rate (m³/s)",
        kind: "number",
        default: 0.001,
        min: 0,
      },
    ],
    outputs: [
      { key: "power", label: "Hydraulic power", kind: "number", unit: "W" },
      { key: "powerKw", label: "Hydraulic power", kind: "number", unit: "kW" },
      {
        key: "flowLitersPerMinute",
        label: "Flow rate",
        kind: "number",
        unit: "L/min",
      },
    ],
    example: { pressure: 10000000, flowRate: 0.001 },
    compute: (input) => {
      const pressure = assertNonNegative(n(input, "pressure"), "Pressure");
      const flow = assertNonNegative(n(input, "flowRate"), "Flow rate");
      const power = finite(pressure * flow, "Hydraulic power");
      return {
        power,
        powerKw: power / 1000,
        flowLitersPerMinute: flow * 60000,
      };
    },
  }),

  defineCalculator({
    id: "pump_power_calculator",
    name: "Pump Power Calculator",
    slug: "pump-power",
    topic: "engineering",
    description:
      "Find the hydraulic power and required shaft power of a pump from flow, head and efficiency.",
    keywords: ["pump power", "shaft power", "pump efficiency"],
    formula: {
      id: "mechanical.pump_power",
      expression: "P_shaft = ρ g Q H / η",
      variables: "ρ = fluid density, Q = flow, H = head, η = efficiency",
      assumptions: [
        "Steady flow through a pump with the given total head.",
        "Efficiency is the overall pump efficiency.",
      ],
      source: "Pump power equation",
    },
    fields: [
      {
        key: "density",
        label: "Fluid density (kg/m³)",
        kind: "number",
        default: 1000,
        min: 0,
      },
      {
        key: "flowRate",
        label: "Flow rate (m³/s)",
        kind: "number",
        default: 0.01,
        min: 0,
      },
      {
        key: "head",
        label: "Pump head (m)",
        kind: "number",
        default: 20,
        min: 0,
      },
      {
        key: "efficiency",
        label: "Pump efficiency (%)",
        kind: "number",
        default: 70,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "hydraulicPower",
        label: "Hydraulic power",
        kind: "number",
        unit: "W",
      },
      {
        key: "shaftPower",
        label: "Required shaft power",
        kind: "number",
        unit: "W",
      },
      {
        key: "shaftPowerKw",
        label: "Required shaft power",
        kind: "number",
        unit: "kW",
      },
    ],
    example: { density: 1000, flowRate: 0.01, head: 20, efficiency: 70 },
    compute: (input) => {
      const density = assertPositive(n(input, "density"), "Fluid density");
      const flow = assertNonNegative(n(input, "flowRate"), "Flow rate");
      const head = assertNonNegative(n(input, "head"), "Pump head");
      const efficiency = n(input, "efficiency");
      if (!(efficiency > 0 && efficiency <= 100))
        throw new Error("Efficiency must be greater than 0 and at most 100%.");
      const hydraulicPower = finite(
        density * STANDARD_GRAVITY * flow * head,
        "Hydraulic power",
      );
      const shaftPower = hydraulicPower / (efficiency / 100);
      return {
        hydraulicPower,
        shaftPower,
        shaftPowerKw: shaftPower / 1000,
      };
    },
  }),

  defineCalculator({
    id: "pipe_flow_velocity_calculator",
    name: "Pipe Flow Velocity Calculator",
    slug: "pipe-flow-velocity",
    topic: "engineering",
    description:
      "Find the average flow velocity in a circular pipe from flow rate and inside diameter.",
    keywords: ["pipe velocity", "flow in pipe", "continuity equation"],
    formula: {
      id: "mechanical.pipe_velocity",
      expression: "v = Q / A, A = π D² / 4",
      variables: "Q = flow in m³/s, D = inside diameter in m",
      assumptions: [
        "Incompressible fluid.",
        "The velocity is the cross-section average, not a local profile value.",
      ],
      source: "Continuity equation",
    },
    fields: [
      {
        key: "flowRate",
        label: "Flow rate (L/s)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "diameter",
        label: "Pipe inside diameter (mm)",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "velocity",
        label: "Average velocity",
        kind: "number",
        unit: "m/s",
      },
      {
        key: "area",
        label: "Pipe cross-sectional area",
        kind: "number",
        unit: "m²",
      },
      {
        key: "flowCubicMetersPerSecond",
        label: "Flow rate",
        kind: "number",
        unit: "m³/s",
      },
    ],
    example: { flowRate: 10, diameter: 100 },
    compute: (input) => {
      const flowLiters = assertNonNegative(n(input, "flowRate"), "Flow rate");
      const diameterMm = assertPositive(n(input, "diameter"), "Pipe diameter");
      const flow = flowLiters / 1000;
      const area = (Math.PI * (diameterMm / 1000) ** 2) / 4;
      return {
        velocity: flow / area,
        area,
        flowCubicMetersPerSecond: flow,
      };
    },
  }),

  defineCalculator({
    id: "pipe_pressure_loss_calculator",
    name: "Pipe Pressure Loss Calculator",
    slug: "pipe-pressure-loss",
    topic: "engineering",
    description:
      "Estimate friction head loss and pressure drop in a water pipe with the Hazen–Williams equation.",
    keywords: ["pressure loss", "head loss", "hazen williams"],
    formula: {
      id: "mechanical.hazen_williams",
      expression: "h_f = 10.67 L Q^1.852 / (C^1.852 D^4.87)",
      variables:
        "L = length (m), Q = flow (m³/s), D = diameter (m), C = roughness coefficient",
      assumptions: [
        "Water at about 1000 kg/m³.",
        "Hazen–Williams is an empirical equation for turbulent water flow.",
        "Preliminary estimate only; a qualified engineer must verify design decisions.",
      ],
      source: "Hazen–Williams empirical pipe-friction equation (SI form)",
    },
    fields: [
      {
        key: "length",
        label: "Pipe length (m)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "flowRate",
        label: "Flow rate (L/s)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "diameter",
        label: "Pipe inside diameter (mm)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "coefficient",
        label: "Hazen–Williams C",
        kind: "number",
        default: 130,
        min: 0,
        hint: "About 130 for new steel, 100–120 for older pipes, 140–150 for plastic.",
      },
    ],
    outputs: [
      {
        key: "headLoss",
        label: "Friction head loss",
        kind: "number",
        unit: "m",
      },
      {
        key: "pressureLoss",
        label: "Pressure loss",
        kind: "number",
        unit: "kPa",
      },
      {
        key: "velocity",
        label: "Average velocity",
        kind: "number",
        unit: "m/s",
      },
    ],
    example: { length: 100, flowRate: 10, diameter: 100, coefficient: 130 },
    compute: (input) => {
      const length = assertNonNegative(n(input, "length"), "Pipe length");
      const flowLiters = assertNonNegative(n(input, "flowRate"), "Flow rate");
      const diameterMm = assertPositive(n(input, "diameter"), "Pipe diameter");
      const coefficient = assertPositive(
        n(input, "coefficient"),
        "Hazen–Williams coefficient",
      );
      const flow = flowLiters / 1000;
      const diameter = diameterMm / 1000;
      const headLoss = finite(
        (10.67 * length * flow ** 1.852) /
          (coefficient ** 1.852 * diameter ** 4.87),
        "Head loss",
      );
      const area = (Math.PI * diameter ** 2) / 4;
      return {
        headLoss,
        pressureLoss: (1000 * STANDARD_GRAVITY * headLoss) / 1000,
        velocity: flow / area,
      };
    },
  }),

  defineCalculator({
    id: "darcy_weisbach_equation_calculator",
    name: "Darcy-Weisbach Equation Calculator",
    slug: "darcy-weisbach",
    topic: "engineering",
    description:
      "Compute pipe friction factor, Reynolds number, head loss and pressure drop with the Darcy–Weisbach equation.",
    keywords: [
      "darcy weisbach",
      "friction factor",
      "reynolds number",
      "colebrook",
    ],
    formula: {
      id: "mechanical.darcy_weisbach",
      expression: "Δp = f (L/D) ρ v² / 2, h_f = f (L/D) v² / (2g)",
      variables:
        "f = friction factor, L = length, D = diameter, ρ = density, v = velocity",
      assumptions: [
        "Fully developed incompressible pipe flow.",
        "f = 64/Re for Re < 2300 and the Swamee–Jain approximation of Colebrook above it.",
        "The transition range Re ≈ 2300–4000 is approximate.",
        "Preliminary estimate only; a qualified engineer must verify design decisions.",
      ],
      source: "Darcy–Weisbach equation with the Swamee–Jain friction factor",
    },
    fields: [
      {
        key: "length",
        label: "Pipe length (m)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "diameter",
        label: "Pipe inside diameter (mm)",
        kind: "number",
        default: 50,
        min: 0,
      },
      {
        key: "flowRate",
        label: "Flow rate (L/s)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "roughness",
        label: "Absolute roughness (mm)",
        kind: "number",
        default: 0.045,
        min: 0,
      },
      {
        key: "density",
        label: "Fluid density (kg/m³)",
        kind: "number",
        default: 998,
        min: 0,
      },
      {
        key: "viscosity",
        label: "Dynamic viscosity (Pa·s)",
        kind: "number",
        default: 0.001,
        min: 0,
      },
    ],
    outputs: [
      { key: "frictionFactor", label: "Darcy friction factor", kind: "number" },
      { key: "reynoldsNumber", label: "Reynolds number", kind: "number" },
      {
        key: "velocity",
        label: "Average velocity",
        kind: "number",
        unit: "m/s",
      },
      {
        key: "headLoss",
        label: "Friction head loss",
        kind: "number",
        unit: "m",
      },
      {
        key: "pressureDrop",
        label: "Pressure drop",
        kind: "number",
        unit: "Pa",
      },
    ],
    example: {
      length: 10,
      diameter: 50,
      flowRate: 1,
      roughness: 0.045,
      density: 998,
      viscosity: 0.001,
    },
    compute: (input) => {
      const length = assertNonNegative(n(input, "length"), "Pipe length");
      const diameterMm = assertPositive(n(input, "diameter"), "Pipe diameter");
      const flowLiters = assertNonNegative(n(input, "flowRate"), "Flow rate");
      const roughnessMm = assertNonNegative(n(input, "roughness"), "Roughness");
      const density = assertPositive(n(input, "density"), "Fluid density");
      const viscosity = assertPositive(
        n(input, "viscosity"),
        "Dynamic viscosity",
      );
      const diameter = diameterMm / 1000;
      const flow = flowLiters / 1000;
      const area = (Math.PI * diameter ** 2) / 4;
      const velocity = flow / area;
      const reynolds = finite(
        (density * velocity * diameter) / viscosity,
        "Reynolds number",
      );
      const relativeRoughness = roughnessMm / diameterMm;
      const frictionFactor =
        reynolds === 0
          ? 0
          : reynolds < 2300
            ? 64 / reynolds
            : swameeJainFriction(reynolds, relativeRoughness);
      const headLoss = finite(
        (frictionFactor * (length / diameter) * velocity ** 2) /
          (2 * STANDARD_GRAVITY),
        "Head loss",
      );
      return {
        frictionFactor,
        reynoldsNumber: reynolds,
        velocity,
        headLoss,
        pressureDrop: finite(
          density * STANDARD_GRAVITY * headLoss,
          "Pressure drop",
        ),
      };
    },
  }),

  defineCalculator({
    id: "thermal_expansion_calculator",
    name: "Thermal Expansion Calculator",
    slug: "thermal-expansion",
    topic: "engineering",
    description:
      "Estimate how much a part grows or shrinks when heated, using a material expansion coefficient.",
    keywords: [
      "thermal expansion",
      "coefficient of expansion",
      "heated length",
    ],
    formula: {
      id: "mechanical.thermal_expansion",
      expression: "ΔL = α L ΔT; ε = α ΔT",
      variables:
        "α = linear expansion coefficient (1/K), L = length (m), ΔT = temperature change (K)",
      assumptions: [
        "Unconstrained, isotropic material.",
        "Material coefficients are typical values; use the manufacturer's data for design.",
        "Preliminary estimate only; a qualified engineer must verify design decisions.",
      ],
      source: "Linear thermal expansion",
    },
    fields: [
      {
        key: "material",
        label: "Material",
        kind: "select",
        default: "steel",
        options: ["steel", "aluminum", "copper", "concrete", "glass", "custom"],
      },
      {
        key: "customAlpha",
        label: "Custom coefficient (1/K)",
        kind: "number",
        default: 0.000012,
        hint: "Used only when the material is custom.",
      },
      {
        key: "length",
        label: "Original length (m)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "temperatureChange",
        label: "Temperature change (K or °C)",
        kind: "number",
        default: 50,
      },
    ],
    outputs: [
      {
        key: "expansionMm",
        label: "Length change",
        kind: "number",
        unit: "mm",
      },
      { key: "newLength", label: "New length", kind: "number", unit: "m" },
      { key: "thermalStrain", label: "Thermal strain", kind: "number" },
    ],
    example: {
      material: "steel",
      customAlpha: 0.000012,
      length: 10,
      temperatureChange: 50,
    },
    compute: (input) => {
      const material = s(input, "material");
      const length = assertNonNegative(n(input, "length"), "Original length");
      const deltaT = n(input, "temperatureChange");
      const alpha =
        material === "custom"
          ? assertPositive(
              n(input, "customAlpha"),
              "Custom expansion coefficient",
            )
          : LINEAR_EXPANSION_COEFFICIENTS[material];
      if (alpha === undefined)
        throw new Error(`Unknown material “${material}”.`);
      const expansion = alpha * length * deltaT;
      const newLength = length + expansion;
      if (!(newLength > 0))
        throw new Error(
          "The temperature change would shrink the part below zero length.",
        );
      return {
        expansionMm: expansion * 1000,
        newLength,
        thermalStrain: alpha * deltaT,
      };
    },
  }),

  defineCalculator({
    id: "linear_expansion_calculator",
    name: "Linear Expansion Calculator",
    slug: "linear-expansion",
    topic: "engineering",
    description:
      "Measure the expansion of a bar between two lengths and find the temperature change that explains it.",
    keywords: ["linear expansion", "bar expansion", "temperature change"],
    formula: {
      id: "mechanical.linear_expansion",
      expression: "ΔL = L₂ − L₁; ΔT = ΔL / (α L₁)",
      variables:
        "α = expansion coefficient (1/K), L₁ = initial length, L₂ = final length",
      assumptions: [
        "Uniform temperature through the bar.",
        "A negative result means contraction (cooling).",
      ],
      source: "Linear thermal expansion solved for temperature change",
    },
    fields: [
      {
        key: "alpha",
        label: "Expansion coefficient (1/K)",
        kind: "number",
        default: 0.000012,
        min: 0,
      },
      {
        key: "initialLength",
        label: "Initial length (m)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "finalLength",
        label: "Final length (m)",
        kind: "number",
        default: 10.006,
        min: 0,
      },
    ],
    outputs: [
      { key: "expansionM", label: "Length change", kind: "number", unit: "m" },
      {
        key: "expansionMm",
        label: "Length change",
        kind: "number",
        unit: "mm",
      },
      {
        key: "temperatureChange",
        label: "Temperature change",
        kind: "number",
        unit: "K",
      },
      { key: "strain", label: "Thermal strain", kind: "number" },
    ],
    example: { alpha: 0.000012, initialLength: 10, finalLength: 10.006 },
    compute: (input) => {
      const alpha = assertPositive(n(input, "alpha"), "Expansion coefficient");
      const initial = assertPositive(
        n(input, "initialLength"),
        "Initial length",
      );
      const final = assertPositive(n(input, "finalLength"), "Final length");
      const expansion = final - initial;
      return {
        expansionM: expansion,
        expansionMm: expansion * 1000,
        temperatureChange: expansion / (alpha * initial),
        strain: expansion / initial,
      };
    },
  }),

  defineCalculator({
    id: "volumetric_expansion_calculator",
    name: "Volumetric Expansion Calculator",
    slug: "volumetric-expansion",
    topic: "engineering",
    description:
      "Find the volume change of a liquid or solid from its volumetric expansion coefficient.",
    keywords: ["volumetric expansion", "volume expansion", "beta coefficient"],
    formula: {
      id: "mechanical.volumetric_expansion",
      expression: "ΔV = β V ΔT",
      variables:
        "β = volumetric expansion coefficient (1/K), V = initial volume, ΔT = temperature change",
      assumptions: [
        "For solids β ≈ 3α when the material is isotropic.",
        "A negative result means contraction.",
      ],
      source: "Volumetric thermal expansion",
    },
    fields: [
      {
        key: "beta",
        label: "Volumetric coefficient (1/K)",
        kind: "number",
        default: 0.00021,
        min: 0,
      },
      {
        key: "initialVolume",
        label: "Initial volume (L)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "temperatureChange",
        label: "Temperature change (K or °C)",
        kind: "number",
        default: 20,
      },
    ],
    outputs: [
      {
        key: "expansionLiters",
        label: "Volume change",
        kind: "number",
        unit: "L",
      },
      {
        key: "newVolumeLiters",
        label: "New volume",
        kind: "number",
        unit: "L",
      },
      { key: "volumetricStrain", label: "Volumetric strain", kind: "number" },
    ],
    example: { beta: 0.00021, initialVolume: 100, temperatureChange: 20 },
    compute: (input) => {
      const beta = assertPositive(n(input, "beta"), "Volumetric coefficient");
      const volume = assertPositive(
        n(input, "initialVolume"),
        "Initial volume",
      );
      const deltaT = n(input, "temperatureChange");
      const expansion = beta * volume * deltaT;
      const newVolume = volume + expansion;
      if (!(newVolume > 0))
        throw new Error(
          "The temperature change would shrink the volume below zero.",
        );
      return {
        expansionLiters: expansion,
        newVolumeLiters: newVolume,
        volumetricStrain: beta * deltaT,
      };
    },
  }),

  defineCalculator({
    id: "specific_heat_calculator",
    name: "Specific Heat Calculator",
    slug: "specific-heat",
    topic: "engineering",
    description:
      "Find the heat needed to change a mass by a temperature difference using its specific heat.",
    keywords: ["specific heat", "q = mc delta t", "heat capacity"],
    formula: {
      id: "mechanical.specific_heat",
      expression: "q = m c ΔT",
      variables:
        "m = mass (kg), c = specific heat (J/(kg·K)), ΔT = temperature change (K)",
      assumptions: [
        "No phase change during the temperature change.",
        "Positive q means heat absorbed; negative q means heat released.",
      ],
      source: "Calorimetry definition of specific heat",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 1, min: 0 },
      {
        key: "specificHeat",
        label: "Specific heat (J/(kg·K))",
        kind: "number",
        default: 4184,
        min: 0,
      },
      {
        key: "temperatureChange",
        label: "Temperature change (K or °C)",
        kind: "number",
        default: 10,
      },
    ],
    outputs: [
      { key: "heat", label: "Heat", kind: "number", unit: "J" },
      { key: "heatKj", label: "Heat", kind: "number", unit: "kJ" },
      { key: "heatKcal", label: "Heat", kind: "number", unit: "kcal" },
    ],
    example: { mass: 1, specificHeat: 4184, temperatureChange: 10 },
    compute: (input) => {
      const mass = assertNonNegative(n(input, "mass"), "Mass");
      const specificHeat = assertPositive(
        n(input, "specificHeat"),
        "Specific heat",
      );
      const deltaT = n(input, "temperatureChange");
      const heat = finite(mass * specificHeat * deltaT, "Heat");
      return { heat, heatKj: heat / 1000, heatKcal: heat / 4184 };
    },
  }),

  defineCalculator({
    id: "heat_transfer_calculator",
    name: "Heat Transfer Calculator",
    slug: "heat-transfer",
    topic: "engineering",
    description:
      "Compute heat transfer rate and energy from an overall heat transfer coefficient, area and temperature difference.",
    keywords: ["heat transfer", "u value", "overall coefficient"],
    formula: {
      id: "mechanical.overall_heat_transfer",
      expression: "Q̇ = U A ΔT; E = Q̇ t",
      variables:
        "U = overall coefficient (W/(m²·K)), A = area (m²), ΔT = temperature difference (K)",
      assumptions: [
        "Steady state with a constant overall coefficient.",
        "The sign follows ΔT: positive means heat flows from side 1 to side 2.",
      ],
      source: "Overall heat transfer coefficient relation",
    },
    fields: [
      {
        key: "overallCoefficient",
        label: "Overall heat transfer coefficient (W/(m²·K))",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "area",
        label: "Heat transfer area (m²)",
        kind: "number",
        default: 20,
        min: 0,
      },
      {
        key: "temperatureDifference",
        label: "Temperature difference (K)",
        kind: "number",
        default: 15,
      },
      {
        key: "duration",
        label: "Duration (h)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "heatRate",
        label: "Heat transfer rate",
        kind: "number",
        unit: "W",
      },
      {
        key: "heatRateKw",
        label: "Heat transfer rate",
        kind: "number",
        unit: "kW",
      },
      { key: "heatFlux", label: "Heat flux", kind: "number", unit: "W/m²" },
      {
        key: "energyKwh",
        label: "Energy transferred",
        kind: "number",
        unit: "kWh",
      },
    ],
    example: {
      overallCoefficient: 10,
      area: 20,
      temperatureDifference: 15,
      duration: 1,
    },
    compute: (input) => {
      const coefficient = assertPositive(
        n(input, "overallCoefficient"),
        "Overall coefficient",
      );
      const area = assertPositive(n(input, "area"), "Area");
      const deltaT = n(input, "temperatureDifference");
      const duration = assertNonNegative(n(input, "duration"), "Duration");
      const heatRate = finite(
        coefficient * area * deltaT,
        "Heat transfer rate",
      );
      return {
        heatRate,
        heatRateKw: heatRate / 1000,
        heatFlux: heatRate / area,
        energyKwh: (heatRate * duration) / 1000,
      };
    },
  }),

  defineCalculator({
    id: "thermal_resistance_calculator",
    name: "Thermal Resistance Calculator",
    slug: "thermal-resistance",
    topic: "engineering",
    description:
      "Find the conductive thermal resistance and R-value of a layer from thickness, conductivity and area.",
    keywords: ["thermal resistance", "r value", "insulation"],
    formula: {
      id: "mechanical.thermal_resistance",
      expression: "R = L / (k A); R-value = L / k",
      variables: "L = thickness (m), k = conductivity (W/(m·K)), A = area (m²)",
      assumptions: [
        "One-dimensional steady conduction through a homogeneous layer.",
        "Surface resistances are not included.",
      ],
      source: "Fourier's law resistance form",
    },
    fields: [
      {
        key: "thickness",
        label: "Layer thickness (m)",
        kind: "number",
        default: 0.1,
        min: 0,
      },
      {
        key: "conductivity",
        label: "Thermal conductivity (W/(m·K))",
        kind: "number",
        default: 0.6,
        min: 0,
      },
      { key: "area", label: "Area (m²)", kind: "number", default: 10, min: 0 },
    ],
    outputs: [
      {
        key: "thermalResistance",
        label: "Thermal resistance",
        kind: "number",
        unit: "K/W",
      },
      { key: "rValue", label: "R-value", kind: "number", unit: "m²·K/W" },
      {
        key: "conductance",
        label: "Thermal conductance",
        kind: "number",
        unit: "W/K",
      },
    ],
    example: { thickness: 0.1, conductivity: 0.6, area: 10 },
    compute: (input) => {
      const thickness = assertPositive(n(input, "thickness"), "Thickness");
      const conductivity = assertPositive(
        n(input, "conductivity"),
        "Conductivity",
      );
      const area = assertPositive(n(input, "area"), "Area");
      const resistance = thickness / (conductivity * area);
      return {
        thermalResistance: resistance,
        rValue: thickness / conductivity,
        conductance: 1 / resistance,
      };
    },
  }),

  defineCalculator({
    id: "heat_conduction_calculator",
    name: "Heat Conduction Calculator",
    slug: "heat-conduction",
    topic: "engineering",
    description:
      "Find the steady heat flow through a plane wall with Fourier's law.",
    keywords: ["heat conduction", "fourier law", "wall heat flow"],
    formula: {
      id: "mechanical.heat_conduction",
      expression: "Q̇ = k A ΔT / L",
      variables:
        "k = conductivity, A = area, ΔT = temperature difference, L = thickness",
      assumptions: [
        "Steady one-dimensional conduction.",
        "Constant conductivity and no internal heat generation.",
      ],
      source: "Fourier's law of heat conduction",
    },
    fields: [
      {
        key: "conductivity",
        label: "Thermal conductivity (W/(m·K))",
        kind: "number",
        default: 0.6,
        min: 0,
      },
      { key: "area", label: "Area (m²)", kind: "number", default: 10, min: 0 },
      {
        key: "temperatureDifference",
        label: "Temperature difference (K)",
        kind: "number",
        default: 20,
      },
      {
        key: "thickness",
        label: "Wall thickness (m)",
        kind: "number",
        default: 0.1,
        min: 0,
      },
    ],
    outputs: [
      { key: "heatRate", label: "Heat flow", kind: "number", unit: "W" },
      { key: "heatFlux", label: "Heat flux", kind: "number", unit: "W/m²" },
      {
        key: "thermalResistance",
        label: "Thermal resistance",
        kind: "number",
        unit: "K/W",
      },
    ],
    example: {
      conductivity: 0.6,
      area: 10,
      temperatureDifference: 20,
      thickness: 0.1,
    },
    compute: (input) => {
      const conductivity = assertPositive(
        n(input, "conductivity"),
        "Conductivity",
      );
      const area = assertPositive(n(input, "area"), "Area");
      const deltaT = n(input, "temperatureDifference");
      const thickness = assertPositive(n(input, "thickness"), "Thickness");
      const heatRate = finite(
        (conductivity * area * deltaT) / thickness,
        "Heat flow",
      );
      return {
        heatRate,
        heatFlux: heatRate / area,
        thermalResistance: thickness / (conductivity * area),
      };
    },
  }),

  defineCalculator({
    id: "convection_heat_transfer_calculator",
    name: "Convection Heat Transfer Calculator",
    slug: "convection-heat-transfer",
    topic: "engineering",
    description:
      "Compute convective heat transfer from a coefficient, surface area and temperature difference.",
    keywords: ["convection", "newton cooling", "film coefficient"],
    formula: {
      id: "mechanical.convection",
      expression: "Q̇ = h A ΔT",
      variables:
        "h = convection coefficient (W/(m²·K)), A = area, ΔT = surface-to-fluid difference",
      assumptions: [
        "Newton's law of cooling with a constant film coefficient.",
        "The coefficient must be supplied; it is not predicted here.",
      ],
      source: "Newton's law of cooling",
    },
    fields: [
      {
        key: "coefficient",
        label: "Convection coefficient (W/(m²·K))",
        kind: "number",
        default: 25,
        min: 0,
      },
      {
        key: "area",
        label: "Surface area (m²)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "temperatureDifference",
        label: "Surface-to-fluid temperature difference (K)",
        kind: "number",
        default: 30,
      },
    ],
    outputs: [
      {
        key: "heatRate",
        label: "Heat transfer rate",
        kind: "number",
        unit: "W",
      },
      {
        key: "heatRateKw",
        label: "Heat transfer rate",
        kind: "number",
        unit: "kW",
      },
      { key: "heatFlux", label: "Heat flux", kind: "number", unit: "W/m²" },
    ],
    example: { coefficient: 25, area: 2, temperatureDifference: 30 },
    compute: (input) => {
      const coefficient = assertPositive(
        n(input, "coefficient"),
        "Convection coefficient",
      );
      const area = assertPositive(n(input, "area"), "Surface area");
      const deltaT = n(input, "temperatureDifference");
      const heatRate = finite(
        coefficient * area * deltaT,
        "Heat transfer rate",
      );
      return {
        heatRate,
        heatRateKw: heatRate / 1000,
        heatFlux: heatRate / area,
      };
    },
  }),

  defineCalculator({
    id: "radiation_heat_transfer_calculator",
    name: "Radiation Heat Transfer Calculator",
    slug: "radiation-heat-transfer",
    topic: "engineering",
    description:
      "Find the net radiative heat exchange between a surface and its surroundings with the Stefan–Boltzmann law.",
    keywords: ["radiation", "stefan boltzmann", "emissivity"],
    formula: {
      id: "mechanical.radiation",
      expression: "Q̇ = ε σ A (T₁⁴ − T₂⁴)",
      variables: "ε = emissivity, σ = Stefan–Boltzmann constant, T in kelvin",
      assumptions: [
        "Small grey surface in a large enclosure.",
        "Temperatures are converted from °C to kelvin.",
        "Constant surface properties and no participating medium.",
      ],
      source: "Stefan–Boltzmann law",
    },
    fields: [
      {
        key: "emissivity",
        label: "Emissivity (0–1)",
        kind: "number",
        default: 0.9,
        min: 0,
        max: 1,
      },
      {
        key: "area",
        label: "Surface area (m²)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "surfaceTemperature",
        label: "Surface temperature (°C)",
        kind: "number",
        default: 100,
      },
      {
        key: "surroundingsTemperature",
        label: "Surroundings temperature (°C)",
        kind: "number",
        default: 25,
      },
    ],
    outputs: [
      {
        key: "heatRate",
        label: "Net heat transfer rate",
        kind: "number",
        unit: "W",
      },
      { key: "netFlux", label: "Net heat flux", kind: "number", unit: "W/m²" },
    ],
    example: {
      emissivity: 0.9,
      area: 1,
      surfaceTemperature: 100,
      surroundingsTemperature: 25,
    },
    compute: (input) => {
      const emissivity = assertRange(
        n(input, "emissivity"),
        0,
        1,
        "Emissivity",
      );
      const area = assertPositive(n(input, "area"), "Surface area");
      const t1 = kelvin(n(input, "surfaceTemperature"), "Surface temperature");
      const t2 = kelvin(
        n(input, "surroundingsTemperature"),
        "Surroundings temperature",
      );
      const heatRate = finite(
        emissivity *
          PHYSICAL_CONSTANTS.stefanBoltzmann *
          area *
          (t1 ** 4 - t2 ** 4),
        "Net heat transfer rate",
      );
      return { heatRate, netFlux: heatRate / area };
    },
  }),

  defineCalculator({
    id: "heat_exchanger_lmtd_calculator",
    name: "Heat Exchanger LMTD Calculator",
    slug: "heat-exchanger-lmtd",
    topic: "engineering",
    description:
      "Find the log-mean temperature difference of a heat exchanger for counter-flow or parallel-flow arrangements.",
    keywords: ["lmtd", "heat exchanger", "log mean temperature difference"],
    formula: {
      id: "mechanical.lmtd",
      expression: "LMTD = (ΔT₁ − ΔT₂) / ln(ΔT₁ / ΔT₂)",
      variables: "ΔT₁, ΔT₂ = terminal temperature differences",
      assumptions: [
        "Counter-flow: ΔT₁ = hot in − cold out, ΔT₂ = hot out − cold in.",
        "Parallel-flow: ΔT₁ = hot in − cold in, ΔT₂ = hot out − cold out.",
        "Equal terminal differences return that common value as the limit.",
      ],
      source: "Log-mean temperature difference method",
    },
    fields: [
      { key: "hotInlet", label: "Hot inlet (°C)", kind: "number", default: 90 },
      {
        key: "hotOutlet",
        label: "Hot outlet (°C)",
        kind: "number",
        default: 60,
      },
      {
        key: "coldInlet",
        label: "Cold inlet (°C)",
        kind: "number",
        default: 20,
      },
      {
        key: "coldOutlet",
        label: "Cold outlet (°C)",
        kind: "number",
        default: 40,
      },
      {
        key: "flowArrangement",
        label: "Flow arrangement",
        kind: "select",
        default: "counter-flow",
        options: ["counter-flow", "parallel-flow"],
      },
    ],
    outputs: [
      { key: "lmtd", label: "LMTD", kind: "number", unit: "K" },
      {
        key: "deltaT1",
        label: "Terminal difference ΔT₁",
        kind: "number",
        unit: "K",
      },
      {
        key: "deltaT2",
        label: "Terminal difference ΔT₂",
        kind: "number",
        unit: "K",
      },
    ],
    example: {
      hotInlet: 90,
      hotOutlet: 60,
      coldInlet: 20,
      coldOutlet: 40,
      flowArrangement: "counter-flow",
    },
    compute: (input) => {
      const hotIn = n(input, "hotInlet");
      const hotOut = n(input, "hotOutlet");
      const coldIn = n(input, "coldInlet");
      const coldOut = n(input, "coldOutlet");
      const parallel = s(input, "flowArrangement") === "parallel-flow";
      const deltaT1 = parallel ? hotIn - coldIn : hotIn - coldOut;
      const deltaT2 = parallel ? hotOut - coldOut : hotOut - coldIn;
      if (!(deltaT1 > 0) || !(deltaT2 > 0))
        throw new Error(
          "Both terminal temperature differences must be positive; check the temperatures and flow arrangement.",
        );
      const lmtd =
        Math.abs(deltaT1 - deltaT2) <
        1e-9 * Math.max(Math.abs(deltaT1), Math.abs(deltaT2))
          ? (deltaT1 + deltaT2) / 2
          : (deltaT1 - deltaT2) / Math.log(deltaT1 / deltaT2);
      return { lmtd, deltaT1, deltaT2 };
    },
  }),

  defineCalculator({
    id: "carnot_efficiency_calculator",
    name: "Carnot Efficiency Calculator",
    slug: "carnot-efficiency",
    topic: "engineering",
    description:
      "Find the maximum possible efficiency of a heat engine between two reservoir temperatures.",
    keywords: ["carnot efficiency", "heat engine", "cop"],
    formula: {
      id: "mechanical.carnot_efficiency",
      expression: "η = 1 − T_c / T_h",
      variables: "T_h = hot reservoir, T_c = cold reservoir, both in kelvin",
      assumptions: [
        "Reversible Carnot cycle.",
        "Temperatures must be absolute (kelvin).",
      ],
      source: "Carnot's theorem",
    },
    fields: [
      {
        key: "hotTemperature",
        label: "Hot reservoir temperature (K)",
        kind: "number",
        default: 500,
        min: 0,
      },
      {
        key: "coldTemperature",
        label: "Cold reservoir temperature (K)",
        kind: "number",
        default: 300,
        min: 0,
      },
    ],
    outputs: [
      { key: "efficiency", label: "Carnot efficiency", kind: "number" },
      {
        key: "efficiencyPercent",
        label: "Carnot efficiency",
        kind: "number",
        unit: "%",
      },
      { key: "copRefrigeration", label: "COP (refrigeration)", kind: "number" },
      { key: "copHeatPump", label: "COP (heat pump)", kind: "number" },
    ],
    example: { hotTemperature: 500, coldTemperature: 300 },
    compute: (input) => {
      const hot = assertPositive(
        n(input, "hotTemperature"),
        "Hot reservoir temperature",
      );
      const cold = assertPositive(
        n(input, "coldTemperature"),
        "Cold reservoir temperature",
      );
      if (!(hot > cold))
        throw new Error(
          "The hot reservoir temperature must be greater than the cold reservoir temperature.",
        );
      const efficiency = 1 - cold / hot;
      const difference = hot - cold;
      return {
        efficiency,
        efficiencyPercent: efficiency * 100,
        copRefrigeration: finite(cold / difference, "Refrigeration COP"),
        copHeatPump: finite(hot / difference, "Heat pump COP"),
      };
    },
  }),

  defineCalculator({
    id: "stress_strain_calculator",
    name: "Stress-Strain Calculator",
    slug: "stress-strain",
    topic: "engineering",
    description:
      "Compute engineering stress, strain and strain percentage from force and deformation.",
    keywords: ["stress", "strain", "hooke law"],
    formula: {
      id: "mechanical.stress_strain",
      expression: "σ = F / A; ε = ΔL / L",
      variables:
        "F = axial force (N), A = area (mm²), ΔL = length change (mm), L = original length (mm)",
      assumptions: [
        "Uniform axial loading over the cross-section.",
        "Tension is positive; compression is negative.",
        "Preliminary estimate only; a qualified engineer must verify design decisions.",
      ],
      source: "Engineering stress and strain definitions",
    },
    fields: [
      {
        key: "force",
        label: "Axial force (N)",
        kind: "number",
        default: 10000,
      },
      {
        key: "area",
        label: "Cross-sectional area (mm²)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "changeInLength",
        label: "Length change (mm)",
        kind: "number",
        default: 0.5,
      },
      {
        key: "originalLength",
        label: "Original length (mm)",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "stress",
        label: "Engineering stress",
        kind: "number",
        unit: "MPa",
      },
      { key: "strain", label: "Engineering strain", kind: "number" },
      {
        key: "strainPercent",
        label: "Engineering strain",
        kind: "number",
        unit: "%",
      },
    ],
    example: {
      force: 10000,
      area: 100,
      changeInLength: 0.5,
      originalLength: 100,
    },
    compute: (input) => {
      const force = n(input, "force");
      const area = assertPositive(n(input, "area"), "Cross-sectional area");
      const change = n(input, "changeInLength");
      const original = assertPositive(
        n(input, "originalLength"),
        "Original length",
      );
      const stress = force / area;
      const strain = change / original;
      return { stress, strain, strainPercent: strain * 100 };
    },
  }),

  defineCalculator({
    id: "youngs_modulus_calculator",
    name: "Young's Modulus Calculator",
    slug: "youngs-modulus",
    topic: "engineering",
    description:
      "Find Young's modulus from a stress and the elastic strain it produces.",
    keywords: ["youngs modulus", "elastic modulus", "hooke law"],
    formula: {
      id: "mechanical.youngs_modulus",
      expression: "E = |σ| / |ε|",
      variables: "σ = stress (MPa), ε = strain (dimensionless)",
      assumptions: [
        "Linear elastic, isotropic material.",
        "Magnitudes are used so tension or compression give a positive modulus.",
      ],
      source: "Hooke's law in one dimension",
    },
    fields: [
      { key: "stress", label: "Stress (MPa)", kind: "number", default: 200 },
      {
        key: "strain",
        label: "Strain (dimensionless)",
        kind: "number",
        default: 0.001,
      },
    ],
    outputs: [
      {
        key: "youngsModulus",
        label: "Young's modulus",
        kind: "number",
        unit: "MPa",
      },
      {
        key: "youngsModulusGpa",
        label: "Young's modulus",
        kind: "number",
        unit: "GPa",
      },
    ],
    example: { stress: 200, strain: 0.001 },
    compute: (input) => {
      const stress = n(input, "stress");
      const strain = n(input, "strain");
      if (strain === 0) throw new Error("Strain must not be zero.");
      const modulus = Math.abs(stress) / Math.abs(strain);
      return { youngsModulus: modulus, youngsModulusGpa: modulus / 1000 };
    },
  }),
];
