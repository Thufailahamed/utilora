/**
 * Physics and mechanics calculators.
 *
 * Every input is in SI units unless its label says otherwise: metres (m),
 * seconds (s), kilograms (kg), newtons (N), joules (J), watts (W), pascals
 * (Pa) and kilograms per cubic metre (kg/m³).
 */

import {
  MATERIAL_CONSTANTS,
  PHYSICAL_CONSTANTS,
  STANDARD_GRAVITY,
} from "../constants.ts";
import { degToRad } from "../core/math.ts";
import {
  assertNonNegative,
  assertPositive,
  assertRange,
  defineCalculator,
  inputNumber,
  inputString,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";

const g = STANDARD_GRAVITY;
const G = PHYSICAL_CONSTANTS.gravitationalConstant;

/** Defined unit conversions (exact under standard gravity and the international pound). */
const NEWTONS_PER_KILOGRAM_FORCE = STANDARD_GRAVITY;
const NEWTONS_PER_POUND_FORCE = 4.4482216152605;
const METERS_PER_SECOND_TO_MPH = 2.2369362920544;

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

/** Reject overflow so every reported value stays a real, finite number. */
function finite(value: number, label: string): number {
  if (!Number.isFinite(value))
    throw new Error(`${label} is not finite for these inputs.`);
  return value;
}

/**
 * Flight of a projectile over level or elevated ground, ignoring air
 * resistance. Shared by the projectile calculator.
 */
function projectileFlight(
  initialSpeed: number,
  angleDegrees: number,
  initialHeight: number,
) {
  const angle = degToRad(angleDegrees);
  const horizontal = initialSpeed * Math.cos(angle);
  const vertical = initialSpeed * Math.sin(angle);
  const flightTime =
    (vertical + Math.sqrt(vertical * vertical + 2 * g * initialHeight)) / g;
  if (!(flightTime > 0))
    throw new Error(
      "The projectile never leaves the ground: use a positive launch angle or an initial height.",
    );
  return {
    flightTime,
    range: horizontal * flightTime,
    maxHeight:
      initialHeight + (vertical > 0 ? (vertical * vertical) / (2 * g) : 0),
    finalSpeed: Math.hypot(horizontal, vertical - g * flightTime),
  };
}

/** Circular-orbit speed and period around a central mass. */
function circularOrbit(centralMass: number, radius: number) {
  const velocity = Math.sqrt((G * centralMass) / radius);
  return { velocity, period: (2 * Math.PI * radius) / velocity };
}

const MOMENT_SHAPES: Record<string, { coefficient: number; model: string }> = {
  "solid sphere": { coefficient: 2 / 5, model: "I = 2/5 m r²" },
  "hollow sphere": { coefficient: 2 / 3, model: "I = 2/3 m r²" },
  "solid cylinder": { coefficient: 1 / 2, model: "I = 1/2 m r²" },
  hoop: { coefficient: 1, model: "I = m r²" },
  "rod about center": { coefficient: 1 / 12, model: "I = 1/12 m L²" },
  "rod about end": { coefficient: 1 / 3, model: "I = 1/3 m L²" },
  disk: { coefficient: 1 / 2, model: "I = 1/2 m r²" },
};

const MOMENT_OPTIONS = [
  "solid sphere",
  "hollow sphere",
  "solid cylinder",
  "hoop",
  "rod about center",
  "rod about end",
  "disk",
];

/** Dynamic viscosities near 20 °C (Pa·s). Densities come from MATERIAL_CONSTANTS. */
const FLUIDS: Record<string, { density: number; viscosity: number }> = {
  water: { density: MATERIAL_CONSTANTS.waterDensity, viscosity: 1.002e-3 },
  air: { density: MATERIAL_CONSTANTS.airDensity, viscosity: 1.81e-5 },
};

const FLUID_OPTIONS = ["water", "air", "custom"];

export const physicsSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "speed_calculator",
    name: "Speed Calculator",
    slug: "speed",
    topic: "science",
    description:
      "Find average speed from distance and time, with kilometres per hour and miles per hour.",
    keywords: ["speed", "average speed", "distance over time", "m/s to km/h"],
    formula: {
      id: "physics.speed",
      expression: "v = d / t",
      variables: "d = distance travelled (m), t = elapsed time (s)",
      assumptions: [
        "Time must be greater than zero.",
        "Average speed is reported, not instantaneous speed.",
      ],
      source: "Kinematics definition of average speed",
    },
    fields: [
      {
        key: "distance",
        label: "Distance (m)",
        kind: "number",
        default: 100,
        min: 0,
      },
      { key: "time", label: "Time (s)", kind: "number", default: 10, min: 0 },
    ],
    outputs: [
      { key: "speed", label: "Speed", kind: "number", unit: "m/s" },
      {
        key: "kilometersPerHour",
        label: "Speed",
        kind: "number",
        unit: "km/h",
      },
      { key: "milesPerHour", label: "Speed", kind: "number", unit: "mph" },
    ],
    example: { distance: 100, time: 10 },
    compute: (input) => {
      const distance = assertNonNegative(n(input, "distance"), "Distance");
      const time = assertPositive(n(input, "time"), "Time");
      const speed = finite(distance / time, "Speed");
      return {
        speed,
        kilometersPerHour: speed * 3.6,
        milesPerHour: speed * METERS_PER_SECOND_TO_MPH,
      };
    },
  }),

  defineCalculator({
    id: "velocity_calculator",
    name: "Velocity Calculator",
    slug: "velocity",
    topic: "science",
    description:
      "Find average velocity from initial and final position over time, including its direction sign.",
    keywords: ["velocity", "displacement over time", "average velocity"],
    formula: {
      id: "physics.velocity",
      expression: "v = (x₂ − x₁) / t",
      variables:
        "x₁ = initial position (m), x₂ = final position (m), t = elapsed time (s)",
      assumptions: [
        "Motion is along one straight axis; a negative result means motion in the negative direction.",
        "Time must be greater than zero.",
      ],
      source: "Kinematics definition of average velocity",
    },
    fields: [
      {
        key: "initialPosition",
        label: "Initial position (m)",
        kind: "number",
        default: 0,
      },
      {
        key: "finalPosition",
        label: "Final position (m)",
        kind: "number",
        default: 120,
      },
      { key: "time", label: "Time (s)", kind: "number", default: 10, min: 0 },
    ],
    outputs: [
      { key: "displacement", label: "Displacement", kind: "number", unit: "m" },
      {
        key: "velocity",
        label: "Average velocity",
        kind: "number",
        unit: "m/s",
      },
      {
        key: "kilometersPerHour",
        label: "Average velocity",
        kind: "number",
        unit: "km/h",
      },
    ],
    example: { initialPosition: 0, finalPosition: 120, time: 10 },
    compute: (input) => {
      const time = assertPositive(n(input, "time"), "Time");
      const displacement =
        n(input, "finalPosition") - n(input, "initialPosition");
      const velocity = finite(displacement / time, "Velocity");
      return { displacement, velocity, kilometersPerHour: velocity * 3.6 };
    },
  }),

  defineCalculator({
    id: "acceleration_calculator",
    name: "Acceleration Calculator",
    slug: "acceleration",
    topic: "science",
    description:
      "Find constant acceleration from the change in velocity over a time interval.",
    keywords: ["acceleration", "m/s2", "change in velocity", "deceleration"],
    formula: {
      id: "physics.acceleration",
      expression: "a = (v − u) / t",
      variables:
        "u = initial velocity (m/s), v = final velocity (m/s), t = time (s)",
      assumptions: [
        "Acceleration is constant over the interval.",
        "Time must be greater than zero.",
      ],
      source: "Kinematics definition of average acceleration",
    },
    fields: [
      {
        key: "initialVelocity",
        label: "Initial velocity u (m/s)",
        kind: "number",
        default: 0,
      },
      {
        key: "finalVelocity",
        label: "Final velocity v (m/s)",
        kind: "number",
        default: 20,
      },
      { key: "time", label: "Time t (s)", kind: "number", default: 4, min: 0 },
    ],
    outputs: [
      {
        key: "acceleration",
        label: "Acceleration",
        kind: "number",
        unit: "m/s²",
      },
      {
        key: "velocityChange",
        label: "Change in velocity",
        kind: "number",
        unit: "m/s",
      },
      {
        key: "accelerationInG",
        label: "Acceleration in standard gravities",
        kind: "number",
        unit: "g",
      },
    ],
    example: { initialVelocity: 0, finalVelocity: 20, time: 4 },
    compute: (input) => {
      const initial = n(input, "initialVelocity");
      const final = n(input, "finalVelocity");
      const time = assertPositive(n(input, "time"), "Time");
      const acceleration = finite((final - initial) / time, "Acceleration");
      return {
        acceleration,
        velocityChange: final - initial,
        accelerationInG: acceleration / g,
      };
    },
  }),

  defineCalculator({
    id: "distance_time_calculator",
    name: "Distance-Time Calculator",
    slug: "distance-time",
    topic: "science",
    description:
      "Find travel time from a distance and a constant speed, in seconds, minutes and hours.",
    keywords: ["travel time", "time from distance", "how long to drive", "d/v"],
    formula: {
      id: "physics.distance_time",
      expression: "t = d / v",
      variables: "d = distance (m), v = constant speed (m/s)",
      assumptions: [
        "Speed is constant and greater than zero.",
        "Distance must not be negative.",
      ],
      source: "Kinematics definition of average speed",
    },
    fields: [
      {
        key: "distance",
        label: "Distance (m)",
        kind: "number",
        default: 1000,
        min: 0,
      },
      {
        key: "speed",
        label: "Speed (m/s)",
        kind: "number",
        default: 20,
        min: 0,
      },
    ],
    outputs: [
      { key: "timeSeconds", label: "Time", kind: "number", unit: "s" },
      { key: "timeMinutes", label: "Time", kind: "number", unit: "min" },
      { key: "timeHours", label: "Time", kind: "number", unit: "h" },
    ],
    example: { distance: 1000, speed: 20 },
    compute: (input) => {
      const distance = assertNonNegative(n(input, "distance"), "Distance");
      const speed = assertPositive(n(input, "speed"), "Speed");
      const seconds = finite(distance / speed, "Travel time");
      return {
        timeSeconds: seconds,
        timeMinutes: seconds / 60,
        timeHours: seconds / 3600,
      };
    },
  }),

  defineCalculator({
    id: "uniform_motion_calculator",
    name: "Uniform Motion Calculator",
    slug: "uniform-motion",
    topic: "science",
    description:
      "Find the final position and displacement of an object moving at constant velocity.",
    keywords: [
      "uniform motion",
      "constant velocity",
      "position",
      "x = x0 + vt",
    ],
    formula: {
      id: "physics.uniform_motion",
      expression: "x = x₀ + v t",
      variables:
        "x₀ = initial position (m), v = constant velocity (m/s), t = time (s)",
      assumptions: [
        "Velocity is constant (zero acceleration).",
        "Time and velocity may be negative to represent direction.",
      ],
      source: "Kinematics of uniform (constant-velocity) motion",
    },
    fields: [
      {
        key: "initialPosition",
        label: "Initial position x₀ (m)",
        kind: "number",
        default: 0,
      },
      {
        key: "velocity",
        label: "Velocity v (m/s)",
        kind: "number",
        default: 5,
      },
      { key: "time", label: "Time t (s)", kind: "number", default: 10, min: 0 },
    ],
    outputs: [
      {
        key: "finalPosition",
        label: "Final position",
        kind: "number",
        unit: "m",
      },
      { key: "displacement", label: "Displacement", kind: "number", unit: "m" },
    ],
    example: { initialPosition: 0, velocity: 5, time: 10 },
    compute: (input) => {
      const time = assertNonNegative(n(input, "time"), "Time");
      const displacement = n(input, "velocity") * time;
      return {
        finalPosition: finite(
          n(input, "initialPosition") + displacement,
          "Final position",
        ),
        displacement: finite(displacement, "Displacement"),
      };
    },
  }),

  defineCalculator({
    id: "uniformly_accelerated_motion_calculator",
    name: "Uniformly Accelerated Motion Calculator",
    slug: "uniformly-accelerated-motion",
    topic: "science",
    description:
      "Find final velocity, displacement and average velocity for constant acceleration.",
    keywords: [
      "uniform acceleration",
      "kinematic equations",
      "v = u + at",
      "s = ut + 1/2 at2",
    ],
    formula: {
      id: "physics.uniform_acceleration",
      expression: "v = u + a t;  s = u t + ½ a t²",
      variables:
        "u = initial velocity (m/s), a = acceleration (m/s²), t = time (s)",
      assumptions: [
        "Acceleration is constant.",
        "Motion is in a straight line.",
        "Time must be greater than zero.",
      ],
      source: "Kinematics of uniformly accelerated motion",
    },
    fields: [
      {
        key: "initialVelocity",
        label: "Initial velocity u (m/s)",
        kind: "number",
        default: 5,
      },
      {
        key: "acceleration",
        label: "Acceleration a (m/s²)",
        kind: "number",
        default: 2,
      },
      { key: "time", label: "Time t (s)", kind: "number", default: 4, min: 0 },
    ],
    outputs: [
      {
        key: "finalVelocity",
        label: "Final velocity",
        kind: "number",
        unit: "m/s",
      },
      { key: "displacement", label: "Displacement", kind: "number", unit: "m" },
      {
        key: "averageVelocity",
        label: "Average velocity",
        kind: "number",
        unit: "m/s",
      },
    ],
    example: { initialVelocity: 5, acceleration: 2, time: 4 },
    compute: (input) => {
      const u = n(input, "initialVelocity");
      const a = n(input, "acceleration");
      const t = assertPositive(n(input, "time"), "Time");
      const v = u + a * t;
      const displacement = u * t + 0.5 * a * t * t;
      return {
        finalVelocity: finite(v, "Final velocity"),
        displacement: finite(displacement, "Displacement"),
        averageVelocity: finite((u + v) / 2, "Average velocity"),
      };
    },
  }),

  defineCalculator({
    id: "free_fall_calculator",
    name: "Free Fall Calculator",
    slug: "free-fall",
    topic: "science",
    description:
      "Find fall time, drop height and impact speed from either height or time, ignoring air resistance.",
    keywords: ["free fall", "falling object", "impact speed", "drop time"],
    formula: {
      id: "physics.free_fall",
      expression: "h = ½ g t²;  v = g t",
      variables: "h = drop height (m), t = fall time (s), g = 9.80665 m/s²",
      assumptions: [
        "Vacuum conditions: air resistance and buoyancy are ignored.",
        "The object starts from rest.",
        "Initial height and time are measured from the release point.",
      ],
      source: "Newtonian mechanics with standard gravity",
    },
    fields: [
      {
        key: "mode",
        label: "Known quantity",
        kind: "select",
        default: "height",
        options: ["height", "time"],
      },
      {
        key: "height",
        label: "Drop height (m)",
        kind: "number",
        default: 20,
        min: 0,
        hint: "Used when the known quantity is height.",
      },
      {
        key: "time",
        label: "Fall time (s)",
        kind: "number",
        default: 2,
        min: 0,
        hint: "Used when the known quantity is time.",
      },
    ],
    outputs: [
      { key: "time", label: "Fall time", kind: "number", unit: "s" },
      { key: "height", label: "Drop height", kind: "number", unit: "m" },
      {
        key: "impactSpeed",
        label: "Impact speed",
        kind: "number",
        unit: "m/s",
      },
      {
        key: "impactSpeedKmh",
        label: "Impact speed",
        kind: "number",
        unit: "km/h",
      },
    ],
    example: { mode: "height", height: 20, time: 2 },
    compute: (input) => {
      if (s(input, "mode") === "height") {
        const height = assertPositive(n(input, "height"), "Drop height");
        const time = finite(Math.sqrt((2 * height) / g), "Fall time");
        const impactSpeed = finite(g * time, "Impact speed");
        return {
          time,
          height,
          impactSpeed,
          impactSpeedKmh: impactSpeed * 3.6,
        };
      }
      const time = assertPositive(n(input, "time"), "Fall time");
      const height = finite(0.5 * g * time * time, "Drop height");
      const impactSpeed = finite(g * time, "Impact speed");
      return {
        time,
        height,
        impactSpeed,
        impactSpeedKmh: impactSpeed * 3.6,
      };
    },
  }),

  defineCalculator({
    id: "projectile_motion_calculator",
    name: "Projectile Motion Calculator",
    slug: "projectile-motion",
    topic: "science",
    description:
      "Find range, maximum height, flight time and final speed for a projectile launched over level or elevated ground.",
    keywords: [
      "projectile",
      "trajectory",
      "range",
      "launch angle",
      "max height",
    ],
    formula: {
      id: "physics.projectile_motion",
      expression: "x = v₀ cos θ · t;  y = h₀ + v₀ sin θ · t − ½ g t²",
      variables:
        "v₀ = initial speed (m/s), θ = launch angle (°), h₀ = initial height (m), g = 9.80665 m/s²",
      assumptions: [
        "Air resistance is ignored.",
        "Gravity is constant and points downward.",
        "The ground is level at height zero and the projectile is launched from h₀ ≥ 0.",
      ],
      source: "Newtonian projectile motion",
    },
    fields: [
      {
        key: "initialSpeed",
        label: "Initial speed v₀ (m/s)",
        kind: "number",
        default: 20,
        min: 0,
      },
      {
        key: "launchAngle",
        label: "Launch angle θ (°)",
        kind: "number",
        default: 45,
        min: -90,
        max: 90,
      },
      {
        key: "initialHeight",
        label: "Initial height h₀ (m)",
        kind: "number",
        default: 0,
        min: 0,
      },
    ],
    outputs: [
      { key: "range", label: "Horizontal range", kind: "number", unit: "m" },
      { key: "maxHeight", label: "Maximum height", kind: "number", unit: "m" },
      { key: "flightTime", label: "Flight time", kind: "number", unit: "s" },
      { key: "finalSpeed", label: "Final speed", kind: "number", unit: "m/s" },
    ],
    example: { initialSpeed: 20, launchAngle: 45, initialHeight: 0 },
    compute: (input) => {
      const speed = assertNonNegative(
        n(input, "initialSpeed"),
        "Initial speed",
      );
      const angle = assertRange(
        n(input, "launchAngle"),
        -90,
        90,
        "Launch angle",
      );
      const height = assertNonNegative(
        n(input, "initialHeight"),
        "Initial height",
      );
      if (speed === 0 && height === 0)
        throw new Error("Enter an initial speed or an initial height.");
      const flight = projectileFlight(speed, angle, height);
      return {
        range: finite(flight.range, "Range"),
        maxHeight: finite(flight.maxHeight, "Maximum height"),
        flightTime: finite(flight.flightTime, "Flight time"),
        finalSpeed: finite(flight.finalSpeed, "Final speed"),
      };
    },
  }),

  defineCalculator({
    id: "force_calculator",
    name: "Force Calculator",
    slug: "force",
    topic: "science",
    description:
      "Find the net force on a mass from its acceleration, in newtons and standard gravities.",
    keywords: ["force", "F = ma", "newton", "mass times acceleration"],
    formula: {
      id: "physics.force",
      expression: "F = m a",
      variables: "m = mass (kg), a = acceleration (m/s²)",
      assumptions: [
        "Mass must be greater than zero.",
        "The result is the net force in the direction of acceleration.",
      ],
      source: "Newton's second law of motion",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 10, min: 0 },
      {
        key: "acceleration",
        label: "Acceleration (m/s²)",
        kind: "number",
        default: 2,
      },
    ],
    outputs: [
      { key: "force", label: "Net force", kind: "number", unit: "N" },
      {
        key: "accelerationInG",
        label: "Acceleration in standard gravities",
        kind: "number",
        unit: "g",
      },
    ],
    example: { mass: 10, acceleration: 2 },
    compute: (input) => {
      const mass = assertPositive(n(input, "mass"), "Mass");
      const acceleration = n(input, "acceleration");
      return {
        force: finite(mass * acceleration, "Force"),
        accelerationInG: acceleration / g,
      };
    },
  }),

  defineCalculator({
    id: "newtons_second_law_calculator",
    name: "Newton's Second Law Calculator",
    slug: "newtons-second-law",
    topic: "science",
    description:
      "Solve F = m a for force, mass or acceleration and show all three quantities.",
    keywords: [
      "Newton's second law",
      "solve for mass",
      "solve for acceleration",
      "F = ma",
    ],
    formula: {
      id: "physics.newtons_second_law",
      expression: "F = m a  ⇔  m = F / a  ⇔  a = F / m",
      variables: "F = net force (N), m = mass (kg), a = acceleration (m/s²)",
      assumptions: [
        "The equation applies to a constant mass.",
        "Solving for mass requires non-zero acceleration; solving for acceleration requires positive mass.",
      ],
      source: "Newton's second law of motion",
    },
    fields: [
      {
        key: "solveFor",
        label: "Solve for",
        kind: "select",
        default: "force",
        options: ["force", "mass", "acceleration"],
      },
      {
        key: "mass",
        label: "Mass m (kg)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "acceleration",
        label: "Acceleration a (m/s²)",
        kind: "number",
        default: 2,
      },
      { key: "force", label: "Net force F (N)", kind: "number", default: 20 },
    ],
    outputs: [
      { key: "force", label: "Net force", kind: "number", unit: "N" },
      { key: "mass", label: "Mass", kind: "number", unit: "kg" },
      {
        key: "acceleration",
        label: "Acceleration",
        kind: "number",
        unit: "m/s²",
      },
    ],
    example: { solveFor: "force", mass: 10, acceleration: 2, force: 20 },
    compute: (input) => {
      const solveFor = s(input, "solveFor");
      const massInput = n(input, "mass");
      const accelerationInput = n(input, "acceleration");
      const forceInput = n(input, "force");
      let mass = massInput;
      let acceleration = accelerationInput;
      let force = forceInput;
      if (solveFor === "mass") {
        if (accelerationInput === 0)
          throw new Error(
            "Acceleration must not be zero when solving for mass.",
          );
        mass = forceInput / accelerationInput;
        assertPositive(mass, "Computed mass");
      } else if (solveFor === "acceleration") {
        assertPositive(massInput, "Mass");
        acceleration = forceInput / massInput;
      } else {
        assertPositive(massInput, "Mass");
        force = massInput * accelerationInput;
      }
      return {
        force: finite(force, "Force"),
        mass: finite(mass, "Mass"),
        acceleration: finite(acceleration, "Acceleration"),
      };
    },
  }),

  defineCalculator({
    id: "weight_force_calculator",
    name: "Weight Force Calculator",
    slug: "weight-force",
    topic: "science",
    description:
      "Find the weight of a mass under standard gravity, in newtons, kilogram-force and pound-force.",
    keywords: ["weight", "W = mg", "newtons from kg", "kgf", "lbf"],
    formula: {
      id: "physics.weight",
      expression: "W = m g",
      variables: "m = mass (kg), g = 9.80665 m/s² (standard gravity)",
      assumptions: [
        "Standard Earth gravity at the surface is used.",
        "Weight differs on other bodies; mass does not.",
      ],
      source: "Newtonian mechanics with standard gravity",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 10, min: 0 },
    ],
    outputs: [
      { key: "weight", label: "Weight", kind: "number", unit: "N" },
      { key: "kilogramForce", label: "Weight", kind: "number", unit: "kgf" },
      { key: "poundForce", label: "Weight", kind: "number", unit: "lbf" },
    ],
    example: { mass: 10 },
    compute: (input) => {
      const mass = assertPositive(n(input, "mass"), "Mass");
      const weight = finite(mass * g, "Weight");
      return {
        weight,
        kilogramForce: weight / NEWTONS_PER_KILOGRAM_FORCE,
        poundForce: weight / NEWTONS_PER_POUND_FORCE,
      };
    },
  }),

  defineCalculator({
    id: "momentum_calculator",
    name: "Momentum Calculator",
    slug: "momentum",
    topic: "science",
    description:
      "Find linear momentum and kinetic energy from mass and velocity.",
    keywords: ["momentum", "p = mv", "linear momentum", "kg m/s"],
    formula: {
      id: "physics.momentum",
      expression: "p = m v;  Eₖ = ½ m v²",
      variables: "m = mass (kg), v = velocity (m/s)",
      assumptions: [
        "Mass must be greater than zero.",
        "Velocity is signed along one axis; kinetic energy is always non-negative.",
      ],
      source: "Newtonian mechanics",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 2, min: 0 },
      { key: "velocity", label: "Velocity (m/s)", kind: "number", default: 3 },
    ],
    outputs: [
      { key: "momentum", label: "Momentum", kind: "number", unit: "kg·m/s" },
      {
        key: "magnitude",
        label: "Momentum magnitude",
        kind: "number",
        unit: "kg·m/s",
      },
      {
        key: "kineticEnergy",
        label: "Kinetic energy",
        kind: "number",
        unit: "J",
      },
    ],
    example: { mass: 2, velocity: 3 },
    compute: (input) => {
      const mass = assertPositive(n(input, "mass"), "Mass");
      const velocity = n(input, "velocity");
      const momentum = finite(mass * velocity, "Momentum");
      return {
        momentum,
        magnitude: Math.abs(momentum),
        kineticEnergy: finite(
          0.5 * mass * velocity * velocity,
          "Kinetic energy",
        ),
      };
    },
  }),

  defineCalculator({
    id: "impulse_calculator",
    name: "Impulse Calculator",
    slug: "impulse",
    topic: "science",
    description:
      "Find impulse from force and contact time, plus the resulting momentum and velocity change.",
    keywords: ["impulse", "J = F dt", "momentum change", "impact force"],
    formula: {
      id: "physics.impulse",
      expression: "J = F Δt = Δp;  Δv = J / m",
      variables: "F = average force (N), Δt = contact time (s), m = mass (kg)",
      assumptions: [
        "Force is averaged over the contact interval.",
        "Mass must be greater than zero; contact time must be greater than zero.",
      ],
      source: "Impulse–momentum theorem",
    },
    fields: [
      { key: "force", label: "Average force (N)", kind: "number", default: 10 },
      {
        key: "contactTime",
        label: "Contact time (s)",
        kind: "number",
        default: 0.5,
        min: 0,
      },
      { key: "mass", label: "Mass (kg)", kind: "number", default: 2, min: 0 },
    ],
    outputs: [
      { key: "impulse", label: "Impulse", kind: "number", unit: "N·s" },
      {
        key: "momentumChange",
        label: "Momentum change",
        kind: "number",
        unit: "kg·m/s",
      },
      {
        key: "velocityChange",
        label: "Velocity change",
        kind: "number",
        unit: "m/s",
      },
    ],
    example: { force: 10, contactTime: 0.5, mass: 2 },
    compute: (input) => {
      const force = n(input, "force");
      const time = assertPositive(n(input, "contactTime"), "Contact time");
      const mass = assertPositive(n(input, "mass"), "Mass");
      const impulse = finite(force * time, "Impulse");
      return {
        impulse,
        momentumChange: impulse,
        velocityChange: finite(impulse / mass, "Velocity change"),
      };
    },
  }),

  defineCalculator({
    id: "kinetic_energy_calculator",
    name: "Kinetic Energy Calculator",
    slug: "kinetic-energy",
    topic: "science",
    description: "Find kinetic energy and momentum from mass and speed.",
    keywords: ["kinetic energy", "1/2 mv2", "energy of motion", "joules"],
    formula: {
      id: "physics.kinetic_energy",
      expression: "Eₖ = ½ m v²;  p = m v",
      variables: "m = mass (kg), v = speed (m/s)",
      assumptions: [
        "Mass must be greater than zero.",
        "Classical (non-relativistic) mechanics.",
      ],
      source: "Newtonian mechanics",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 2, min: 0 },
      { key: "speed", label: "Speed (m/s)", kind: "number", default: 3 },
    ],
    outputs: [
      {
        key: "kineticEnergy",
        label: "Kinetic energy",
        kind: "number",
        unit: "J",
      },
      { key: "momentum", label: "Momentum", kind: "number", unit: "kg·m/s" },
    ],
    example: { mass: 2, speed: 3 },
    compute: (input) => {
      const mass = assertPositive(n(input, "mass"), "Mass");
      const speed = n(input, "speed");
      return {
        kineticEnergy: finite(0.5 * mass * speed * speed, "Kinetic energy"),
        momentum: finite(mass * speed, "Momentum"),
      };
    },
  }),

  defineCalculator({
    id: "gravitational_potential_energy_calculator",
    name: "Gravitational Potential Energy Calculator",
    slug: "gravitational-potential-energy",
    topic: "science",
    description:
      "Find gravitational potential energy near Earth's surface from mass and height.",
    keywords: [
      "potential energy",
      "mgh",
      "gravitational energy",
      "height energy",
    ],
    formula: {
      id: "physics.gravitational_potential_energy",
      expression: "Eₚ = m g h",
      variables:
        "m = mass (kg), g = 9.80665 m/s², h = height above the reference level (m)",
      assumptions: [
        "Constant gravity near Earth's surface.",
        "Height is measured from an arbitrary reference level and may be negative.",
      ],
      source: "Newtonian mechanics with standard gravity",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 2, min: 0 },
      {
        key: "height",
        label: "Height above reference (m)",
        kind: "number",
        default: 5,
      },
    ],
    outputs: [
      {
        key: "potentialEnergy",
        label: "Potential energy",
        kind: "number",
        unit: "J",
      },
      { key: "weight", label: "Weight", kind: "number", unit: "N" },
    ],
    example: { mass: 2, height: 5 },
    compute: (input) => {
      const mass = assertPositive(n(input, "mass"), "Mass");
      const height = n(input, "height");
      return {
        potentialEnergy: finite(mass * g * height, "Potential energy"),
        weight: finite(mass * g, "Weight"),
      };
    },
  }),

  defineCalculator({
    id: "mechanical_work_calculator",
    name: "Mechanical Work Calculator",
    slug: "mechanical-work",
    topic: "science",
    description:
      "Find work done by a force over a distance at a given angle to the displacement.",
    keywords: ["work", "W = Fd cos theta", "joules", "force times distance"],
    formula: {
      id: "physics.mechanical_work",
      expression: "W = F d cos θ",
      variables:
        "F = force (N), d = displacement (m), θ = angle between force and displacement (°)",
      assumptions: [
        "Force is constant.",
        "Distance must not be negative.",
        "Work is negative when the force opposes the displacement.",
      ],
      source: "Newtonian mechanics",
    },
    fields: [
      { key: "force", label: "Force (N)", kind: "number", default: 10 },
      {
        key: "distance",
        label: "Displacement (m)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "angle",
        label: "Angle between force and displacement (°)",
        kind: "number",
        default: 60,
        min: -180,
        max: 180,
      },
    ],
    outputs: [
      { key: "work", label: "Work", kind: "number", unit: "J" },
      {
        key: "parallelForce",
        label: "Force along displacement",
        kind: "number",
        unit: "N",
      },
    ],
    example: { force: 10, distance: 2, angle: 60 },
    compute: (input) => {
      const force = n(input, "force");
      const distance = assertNonNegative(n(input, "distance"), "Displacement");
      const angle = assertRange(n(input, "angle"), -180, 180, "Angle");
      const parallelForce = force * Math.cos(degToRad(angle));
      return {
        work: finite(parallelForce * distance, "Work"),
        parallelForce,
      };
    },
  }),

  defineCalculator({
    id: "mechanical_power_calculator",
    name: "Mechanical Power Calculator",
    slug: "mechanical-power",
    topic: "science",
    description:
      "Find mechanical power from work done and the time it takes, in watts and kilowatts.",
    keywords: ["power", "P = W/t", "watts", "work per second"],
    formula: {
      id: "physics.mechanical_power",
      expression: "P = W / t",
      variables: "W = work or energy transferred (J), t = time (s)",
      assumptions: [
        "Work is averaged over the time interval.",
        "Time must be greater than zero.",
      ],
      source: "Definition of mechanical power",
    },
    fields: [
      { key: "work", label: "Work (J)", kind: "number", default: 100 },
      { key: "time", label: "Time (s)", kind: "number", default: 5, min: 0 },
    ],
    outputs: [
      { key: "power", label: "Power", kind: "number", unit: "W" },
      { key: "kilowatts", label: "Power", kind: "number", unit: "kW" },
    ],
    example: { work: 100, time: 5 },
    compute: (input) => {
      const work = n(input, "work");
      const time = assertPositive(n(input, "time"), "Time");
      const power = finite(work / time, "Power");
      return { power, kilowatts: power / 1000 };
    },
  }),

  defineCalculator({
    id: "mechanical_efficiency_calculator",
    name: "Mechanical Efficiency Calculator",
    slug: "mechanical-efficiency",
    topic: "science",
    description:
      "Find mechanical efficiency as useful output divided by total input, with energy losses.",
    keywords: [
      "efficiency",
      "useful output",
      "energy loss",
      "percent efficiency",
    ],
    formula: {
      id: "physics.mechanical_efficiency",
      expression: "η = (E_useful / E_input) × 100%",
      variables:
        "E_useful = useful work output (J), E_input = total energy input (J)",
      assumptions: [
        "Total input must be greater than zero.",
        "Efficiency above 100% is not physical and signals a measurement error.",
      ],
      source: "Conservation of energy and the definition of efficiency",
    },
    fields: [
      {
        key: "usefulOutput",
        label: "Useful output energy (J)",
        kind: "number",
        default: 80,
        min: 0,
      },
      {
        key: "totalInput",
        label: "Total input energy (J)",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      { key: "efficiency", label: "Efficiency", kind: "number", unit: "%" },
      { key: "losses", label: "Energy losses", kind: "number", unit: "J" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { usefulOutput: 80, totalInput: 100 },
    compute: (input) => {
      const useful = assertNonNegative(
        n(input, "usefulOutput"),
        "Useful output",
      );
      const total = assertPositive(n(input, "totalInput"), "Total input");
      const efficiency = finite((useful / total) * 100, "Efficiency");
      return {
        efficiency,
        losses: total - useful,
        note:
          efficiency > 100
            ? "Useful output exceeds input: check the measurements (efficiency above 100% is not physical)."
            : "Efficiency is at or below the physical limit of 100%.",
      };
    },
  }),

  defineCalculator({
    id: "friction_force_calculator",
    name: "Friction Force Calculator",
    slug: "friction-force",
    topic: "science",
    description:
      "Find the normal force and kinetic friction on an object resting on an incline.",
    keywords: [
      "friction",
      "mu N",
      "normal force",
      "incline",
      "coefficient of friction",
    ],
    formula: {
      id: "physics.friction",
      expression: "N = m g cos θ;  f = μ N",
      variables:
        "m = mass (kg), θ = incline angle (°), μ = coefficient of friction",
      assumptions: [
        "The object rests on a flat or inclined surface with no other normal forces.",
        "μ is the kinetic coefficient of friction between the two surfaces.",
        "Mass must be greater than zero and μ must not be negative.",
      ],
      source: "Coulomb friction model",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 10, min: 0 },
      {
        key: "coefficient",
        label: "Coefficient of friction μ",
        kind: "number",
        default: 0.3,
        min: 0,
      },
      {
        key: "inclineAngle",
        label: "Incline angle θ (°)",
        kind: "number",
        default: 0,
        min: 0,
        max: 90,
      },
    ],
    outputs: [
      { key: "normalForce", label: "Normal force", kind: "number", unit: "N" },
      {
        key: "frictionForce",
        label: "Friction force",
        kind: "number",
        unit: "N",
      },
      {
        key: "parallelWeight",
        label: "Weight component along incline",
        kind: "number",
        unit: "N",
      },
    ],
    example: { mass: 10, coefficient: 0.3, inclineAngle: 0 },
    compute: (input) => {
      const mass = assertPositive(n(input, "mass"), "Mass");
      const coefficient = assertNonNegative(
        n(input, "coefficient"),
        "Coefficient of friction",
      );
      const angle = assertRange(
        n(input, "inclineAngle"),
        0,
        90,
        "Incline angle",
      );
      const radians = degToRad(angle);
      const normalForce = finite(mass * g * Math.cos(radians), "Normal force");
      return {
        normalForce,
        frictionForce: finite(coefficient * normalForce, "Friction force"),
        parallelWeight: finite(mass * g * Math.sin(radians), "Parallel weight"),
      };
    },
  }),

  defineCalculator({
    id: "centripetal_force_calculator",
    name: "Centripetal Force Calculator",
    slug: "centripetal-force",
    topic: "science",
    description:
      "Find the centripetal force and acceleration needed to keep a mass on a circular path.",
    keywords: ["centripetal force", "mv2/r", "circular motion", "radial force"],
    formula: {
      id: "physics.centripetal_force",
      expression: "F = m v² / r;  a = v² / r",
      variables: "m = mass (kg), v = tangential speed (m/s), r = radius (m)",
      assumptions: [
        "Motion is uniform circular motion at constant speed.",
        "Radius must be greater than zero and mass must be greater than zero.",
      ],
      source: "Newtonian circular motion",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 2, min: 0 },
      {
        key: "speed",
        label: "Tangential speed (m/s)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "centripetalForce",
        label: "Centripetal force",
        kind: "number",
        unit: "N",
      },
      {
        key: "centripetalAcceleration",
        label: "Centripetal acceleration",
        kind: "number",
        unit: "m/s²",
      },
    ],
    example: { mass: 2, speed: 3, radius: 1 },
    compute: (input) => {
      const mass = assertPositive(n(input, "mass"), "Mass");
      const speed = assertNonNegative(n(input, "speed"), "Speed");
      const radius = assertPositive(n(input, "radius"), "Radius");
      const acceleration = finite(
        (speed * speed) / radius,
        "Centripetal acceleration",
      );
      return {
        centripetalForce: finite(mass * acceleration, "Centripetal force"),
        centripetalAcceleration: acceleration,
      };
    },
  }),

  defineCalculator({
    id: "centripetal_acceleration_calculator",
    name: "Centripetal Acceleration Calculator",
    slug: "centripetal-acceleration",
    topic: "science",
    description:
      "Find centripetal acceleration and angular velocity from tangential speed and radius.",
    keywords: [
      "centripetal acceleration",
      "v2/r",
      "angular velocity",
      "circular motion",
    ],
    formula: {
      id: "physics.centripetal_acceleration",
      expression: "a = v² / r;  ω = v / r",
      variables: "v = tangential speed (m/s), r = radius (m)",
      assumptions: [
        "Uniform circular motion at constant speed.",
        "Radius must be greater than zero.",
      ],
      source: "Newtonian circular motion",
    },
    fields: [
      {
        key: "speed",
        label: "Tangential speed (m/s)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "centripetalAcceleration",
        label: "Centripetal acceleration",
        kind: "number",
        unit: "m/s²",
      },
      {
        key: "angularVelocity",
        label: "Angular velocity",
        kind: "number",
        unit: "rad/s",
      },
    ],
    example: { speed: 3, radius: 1 },
    compute: (input) => {
      const speed = assertNonNegative(n(input, "speed"), "Speed");
      const radius = assertPositive(n(input, "radius"), "Radius");
      return {
        centripetalAcceleration: finite(
          (speed * speed) / radius,
          "Centripetal acceleration",
        ),
        angularVelocity: finite(speed / radius, "Angular velocity"),
      };
    },
  }),

  defineCalculator({
    id: "angular_velocity_calculator",
    name: "Angular Velocity Calculator",
    slug: "angular-velocity",
    topic: "science",
    description:
      "Find angular velocity, revolutions per minute and period from an angle turned in a time.",
    keywords: ["angular velocity", "omega", "rad/s", "rpm", "period"],
    formula: {
      id: "physics.angular_velocity",
      expression: "ω = Δθ / t;  rpm = ω × 60 / (2π);  T = 2π / ω",
      variables: "Δθ = angle turned (rad), t = time (s)",
      assumptions: [
        "Angular velocity is constant over the interval.",
        "Angle and time must be greater than zero.",
      ],
      source: "Rotational kinematics",
    },
    fields: [
      {
        key: "angle",
        label: "Angle turned (°)",
        kind: "number",
        default: 360,
        min: 0,
      },
      { key: "time", label: "Time (s)", kind: "number", default: 2, min: 0 },
    ],
    outputs: [
      {
        key: "angularVelocity",
        label: "Angular velocity",
        kind: "number",
        unit: "rad/s",
      },
      {
        key: "revolutionsPerMinute",
        label: "Rotational speed",
        kind: "number",
        unit: "rpm",
      },
      { key: "period", label: "Period", kind: "number", unit: "s" },
    ],
    example: { angle: 360, time: 2 },
    compute: (input) => {
      const angle = assertPositive(n(input, "angle"), "Angle");
      const time = assertPositive(n(input, "time"), "Time");
      const angularVelocity = finite(
        degToRad(angle) / time,
        "Angular velocity",
      );
      return {
        angularVelocity,
        revolutionsPerMinute: (angularVelocity * 60) / (2 * Math.PI),
        period: (2 * Math.PI) / angularVelocity,
      };
    },
  }),

  defineCalculator({
    id: "angular_acceleration_calculator",
    name: "Angular Acceleration Calculator",
    slug: "angular-acceleration",
    topic: "science",
    description:
      "Find angular acceleration and angular displacement from changing angular velocity.",
    keywords: [
      "angular acceleration",
      "alpha",
      "rad/s2",
      "rotational kinematics",
    ],
    formula: {
      id: "physics.angular_acceleration",
      expression: "α = (ω − ω₀) / t;  θ = ω₀ t + ½ α t²",
      variables:
        "ω₀ = initial angular velocity (rad/s), ω = final angular velocity (rad/s), t = time (s)",
      assumptions: [
        "Angular acceleration is constant.",
        "Time must be greater than zero.",
      ],
      source: "Rotational kinematics",
    },
    fields: [
      {
        key: "initialAngularVelocity",
        label: "Initial angular velocity ω₀ (rad/s)",
        kind: "number",
        default: 0,
      },
      {
        key: "finalAngularVelocity",
        label: "Final angular velocity ω (rad/s)",
        kind: "number",
        default: 10,
      },
      { key: "time", label: "Time (s)", kind: "number", default: 2, min: 0 },
    ],
    outputs: [
      {
        key: "angularAcceleration",
        label: "Angular acceleration",
        kind: "number",
        unit: "rad/s²",
      },
      {
        key: "angularDisplacement",
        label: "Angular displacement",
        kind: "number",
        unit: "rad",
      },
      {
        key: "revolutions",
        label: "Angular displacement",
        kind: "number",
        unit: "rev",
      },
    ],
    example: { initialAngularVelocity: 0, finalAngularVelocity: 10, time: 2 },
    compute: (input) => {
      const initial = n(input, "initialAngularVelocity");
      const final = n(input, "finalAngularVelocity");
      const time = assertPositive(n(input, "time"), "Time");
      const alpha = finite((final - initial) / time, "Angular acceleration");
      const displacement = initial * time + 0.5 * alpha * time * time;
      return {
        angularAcceleration: alpha,
        angularDisplacement: finite(displacement, "Angular displacement"),
        revolutions: displacement / (2 * Math.PI),
      };
    },
  }),

  defineCalculator({
    id: "torque_calculator",
    name: "Torque Calculator",
    slug: "torque",
    topic: "science",
    description:
      "Find torque from a force applied at a distance and an angle to the lever arm.",
    keywords: ["torque", "moment of force", "rF sin theta", "newton metre"],
    formula: {
      id: "physics.torque",
      expression: "τ = r F sin θ",
      variables:
        "r = lever arm (m), F = force (N), θ = angle between lever arm and force (°)",
      assumptions: [
        "The lever arm and force lie in one plane.",
        "Radius must be greater than zero and force must not be negative.",
      ],
      source: "Newtonian mechanics (definition of torque)",
    },
    fields: [
      {
        key: "radius",
        label: "Lever arm r (m)",
        kind: "number",
        default: 0.5,
        min: 0,
      },
      {
        key: "force",
        label: "Force F (N)",
        kind: "number",
        default: 20,
        min: 0,
      },
      {
        key: "angle",
        label: "Angle θ (°)",
        kind: "number",
        default: 90,
        min: 0,
        max: 180,
      },
    ],
    outputs: [
      { key: "torque", label: "Torque", kind: "number", unit: "N·m" },
      {
        key: "tangentialForce",
        label: "Tangential force component",
        kind: "number",
        unit: "N",
      },
    ],
    example: { radius: 0.5, force: 20, angle: 90 },
    compute: (input) => {
      const radius = assertPositive(n(input, "radius"), "Lever arm");
      const force = assertNonNegative(n(input, "force"), "Force");
      const angle = assertRange(n(input, "angle"), 0, 180, "Angle");
      const tangentialForce = force * Math.sin(degToRad(angle));
      return {
        torque: finite(radius * tangentialForce, "Torque"),
        tangentialForce,
      };
    },
  }),

  defineCalculator({
    id: "moment_of_inertia_calculator",
    name: "Moment of Inertia Calculator",
    slug: "moment-of-inertia",
    topic: "science",
    description:
      "Find the moment of inertia and radius of gyration for common shapes.",
    keywords: [
      "moment of inertia",
      "rotational inertia",
      "radius of gyration",
      "I = mr2",
    ],
    formula: {
      id: "physics.moment_of_inertia",
      expression: "I = k m r² (k depends on the shape)",
      variables:
        "m = mass (kg), r = radius or length (m), k = shape coefficient",
      assumptions: [
        "The body is uniform and rotates about the axis named by the selected shape.",
        "For rods, the second input is the rod length L, not a radius.",
        "Mass and radius must be greater than zero.",
      ],
      source: "Standard rigid-body inertia formulas",
    },
    fields: [
      {
        key: "shape",
        label: "Shape and axis",
        kind: "select",
        default: "solid sphere",
        options: MOMENT_OPTIONS,
      },
      { key: "mass", label: "Mass (kg)", kind: "number", default: 2, min: 0 },
      {
        key: "radius",
        label: "Radius or rod length (m)",
        kind: "number",
        default: 0.5,
        min: 0,
        hint: "Use the rod length for rod shapes.",
      },
    ],
    outputs: [
      {
        key: "momentOfInertia",
        label: "Moment of inertia",
        kind: "number",
        unit: "kg·m²",
      },
      { key: "coefficient", label: "Shape coefficient k", kind: "number" },
      {
        key: "radiusOfGyration",
        label: "Radius of gyration",
        kind: "number",
        unit: "m",
      },
      { key: "shapeFormula", label: "Shape formula", kind: "text" },
    ],
    example: { shape: "solid sphere", mass: 2, radius: 0.5 },
    compute: (input) => {
      const shape = MOMENT_SHAPES[s(input, "shape")];
      if (!shape) throw new Error("Choose a supported shape.");
      const mass = assertPositive(n(input, "mass"), "Mass");
      const radius = assertPositive(n(input, "radius"), "Radius or length");
      const inertia = finite(
        shape.coefficient * mass * radius * radius,
        "Moment of inertia",
      );
      return {
        momentOfInertia: inertia,
        coefficient: shape.coefficient,
        radiusOfGyration: Math.sqrt(inertia / mass),
        shapeFormula: shape.model,
      };
    },
  }),

  defineCalculator({
    id: "rotational_kinetic_energy_calculator",
    name: "Rotational Kinetic Energy Calculator",
    slug: "rotational-kinetic-energy",
    topic: "science",
    description:
      "Find rotational kinetic energy and angular momentum from moment of inertia and angular velocity.",
    keywords: [
      "rotational energy",
      "1/2 I omega2",
      "angular momentum",
      "flywheel",
    ],
    formula: {
      id: "physics.rotational_kinetic_energy",
      expression: "E_rot = ½ I ω²;  L = I ω",
      variables: "I = moment of inertia (kg·m²), ω = angular velocity (rad/s)",
      assumptions: [
        "Rotation is about a fixed axis.",
        "Moment of inertia must be greater than zero.",
      ],
      source: "Rotational mechanics",
    },
    fields: [
      {
        key: "momentOfInertia",
        label: "Moment of inertia (kg·m²)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "angularVelocity",
        label: "Angular velocity (rad/s)",
        kind: "number",
        default: 3,
      },
    ],
    outputs: [
      {
        key: "rotationalEnergy",
        label: "Rotational kinetic energy",
        kind: "number",
        unit: "J",
      },
      {
        key: "angularMomentum",
        label: "Angular momentum",
        kind: "number",
        unit: "kg·m²/s",
      },
    ],
    example: { momentOfInertia: 2, angularVelocity: 3 },
    compute: (input) => {
      const inertia = assertPositive(
        n(input, "momentOfInertia"),
        "Moment of inertia",
      );
      const omega = n(input, "angularVelocity");
      return {
        rotationalEnergy: finite(
          0.5 * inertia * omega * omega,
          "Rotational energy",
        ),
        angularMomentum: finite(inertia * omega, "Angular momentum"),
      };
    },
  }),

  defineCalculator({
    id: "hookes_law_calculator",
    name: "Hooke's Law Calculator",
    slug: "hookes-law",
    topic: "science",
    description:
      "Find the restoring force and stored energy of a spring at a given displacement.",
    keywords: ["Hooke's law", "spring force", "F = kx", "spring constant"],
    formula: {
      id: "physics.hookes_law",
      expression: "|F| = k |x|;  Eₚ = ½ k x²",
      variables:
        "k = spring constant (N/m), x = displacement from equilibrium (m)",
      assumptions: [
        "The spring is ideal and obeys Hooke's law within its elastic limit.",
        "Spring constant must be greater than zero.",
      ],
      source: "Hooke's law",
    },
    fields: [
      {
        key: "springConstant",
        label: "Spring constant k (N/m)",
        kind: "number",
        default: 200,
        min: 0,
      },
      {
        key: "displacement",
        label: "Displacement from equilibrium x (m)",
        kind: "number",
        default: 0.1,
      },
    ],
    outputs: [
      {
        key: "restoringForce",
        label: "Restoring force magnitude",
        kind: "number",
        unit: "N",
      },
      {
        key: "potentialEnergy",
        label: "Elastic potential energy",
        kind: "number",
        unit: "J",
      },
    ],
    example: { springConstant: 200, displacement: 0.1 },
    compute: (input) => {
      const k = assertPositive(n(input, "springConstant"), "Spring constant");
      const x = n(input, "displacement");
      return {
        restoringForce: finite(k * Math.abs(x), "Restoring force"),
        potentialEnergy: finite(0.5 * k * x * x, "Potential energy"),
      };
    },
  }),

  defineCalculator({
    id: "spring_potential_energy_calculator",
    name: "Spring Potential Energy Calculator",
    slug: "spring-potential-energy",
    topic: "science",
    description:
      "Find stored spring energy and the release speed of a mass attached to the spring.",
    keywords: ["spring energy", "1/2 kx2", "elastic energy", "release speed"],
    formula: {
      id: "physics.spring_potential_energy",
      expression: "Eₚ = ½ k x²;  v = |x| √(k / m)",
      variables:
        "k = spring constant (N/m), x = displacement from equilibrium (m), m = attached mass (kg)",
      assumptions: [
        "All stored energy converts to kinetic energy with no losses.",
        "The spring is ideal and massless.",
        "Spring constant and mass must be greater than zero.",
      ],
      source: "Hooke's law and conservation of energy",
    },
    fields: [
      {
        key: "springConstant",
        label: "Spring constant k (N/m)",
        kind: "number",
        default: 200,
        min: 0,
      },
      {
        key: "displacement",
        label: "Displacement from equilibrium x (m)",
        kind: "number",
        default: 0.1,
      },
      {
        key: "mass",
        label: "Attached mass (kg)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "potentialEnergy",
        label: "Spring potential energy",
        kind: "number",
        unit: "J",
      },
      {
        key: "releaseSpeed",
        label: "Release speed",
        kind: "number",
        unit: "m/s",
      },
    ],
    example: { springConstant: 200, displacement: 0.1, mass: 1 },
    compute: (input) => {
      const k = assertPositive(n(input, "springConstant"), "Spring constant");
      const x = n(input, "displacement");
      const mass = assertPositive(n(input, "mass"), "Mass");
      return {
        potentialEnergy: finite(0.5 * k * x * x, "Potential energy"),
        releaseSpeed: finite(
          Math.abs(x) * Math.sqrt(k / mass),
          "Release speed",
        ),
      };
    },
  }),

  defineCalculator({
    id: "simple_harmonic_motion_calculator",
    name: "Simple Harmonic Motion Calculator",
    slug: "simple-harmonic-motion",
    topic: "science",
    description:
      "Find the angular frequency, period, frequency and peak speed and acceleration of a mass-spring oscillator.",
    keywords: [
      "simple harmonic motion",
      "SHM",
      "mass spring",
      "oscillation period",
    ],
    formula: {
      id: "physics.simple_harmonic_motion",
      expression: "ω = √(k/m);  T = 2π/ω;  f = 1/T;  v_max = Aω;  a_max = Aω²",
      variables: "k = spring constant (N/m), m = mass (kg), A = amplitude (m)",
      assumptions: [
        "The spring is ideal and obeys Hooke's law.",
        "There is no damping.",
        "Mass and spring constant must be greater than zero.",
      ],
      source: "Simple harmonic oscillator theory",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 1, min: 0 },
      {
        key: "springConstant",
        label: "Spring constant k (N/m)",
        kind: "number",
        default: 4,
        min: 0,
      },
      {
        key: "amplitude",
        label: "Amplitude A (m)",
        kind: "number",
        default: 0.1,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "angularFrequency",
        label: "Angular frequency",
        kind: "number",
        unit: "rad/s",
      },
      { key: "period", label: "Period", kind: "number", unit: "s" },
      { key: "frequency", label: "Frequency", kind: "number", unit: "Hz" },
      { key: "maxSpeed", label: "Maximum speed", kind: "number", unit: "m/s" },
      {
        key: "maxAcceleration",
        label: "Maximum acceleration",
        kind: "number",
        unit: "m/s²",
      },
    ],
    example: { mass: 1, springConstant: 4, amplitude: 0.1 },
    compute: (input) => {
      const mass = assertPositive(n(input, "mass"), "Mass");
      const k = assertPositive(n(input, "springConstant"), "Spring constant");
      const amplitude = assertNonNegative(n(input, "amplitude"), "Amplitude");
      const omega = finite(Math.sqrt(k / mass), "Angular frequency");
      const period = (2 * Math.PI) / omega;
      return {
        angularFrequency: omega,
        period,
        frequency: 1 / period,
        maxSpeed: finite(amplitude * omega, "Maximum speed"),
        maxAcceleration: finite(
          amplitude * omega * omega,
          "Maximum acceleration",
        ),
      };
    },
  }),

  defineCalculator({
    id: "pendulum_period_calculator",
    name: "Pendulum Period Calculator",
    slug: "pendulum-period",
    topic: "science",
    description:
      "Find the small-angle period and frequency of a simple pendulum from its length.",
    keywords: [
      "pendulum",
      "period of pendulum",
      "T = 2 pi sqrt(L/g)",
      "swing time",
    ],
    formula: {
      id: "physics.pendulum_period",
      expression: "T = 2π √(L / g);  f = 1 / T",
      variables:
        "L = pendulum length (m), g = gravitational acceleration (m/s²)",
      assumptions: [
        "Small-angle approximation (roughly below 15°): the period is independent of amplitude.",
        "The pendulum is a point mass on a massless string.",
        "Length and gravity must be greater than zero.",
      ],
      source: "Simple pendulum theory",
    },
    fields: [
      {
        key: "length",
        label: "Pendulum length L (m)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "gravity",
        label: "Gravitational acceleration g (m/s²)",
        kind: "number",
        default: STANDARD_GRAVITY,
        min: 0,
      },
    ],
    outputs: [
      { key: "period", label: "Period", kind: "number", unit: "s" },
      { key: "frequency", label: "Frequency", kind: "number", unit: "Hz" },
      {
        key: "angularFrequency",
        label: "Angular frequency",
        kind: "number",
        unit: "rad/s",
      },
    ],
    example: { length: 1, gravity: STANDARD_GRAVITY },
    compute: (input) => {
      const length = assertPositive(n(input, "length"), "Pendulum length");
      const gravity = assertPositive(
        n(input, "gravity"),
        "Gravitational acceleration",
      );
      const period = finite(
        2 * Math.PI * Math.sqrt(length / gravity),
        "Period",
      );
      return {
        period,
        frequency: 1 / period,
        angularFrequency: (2 * Math.PI) / period,
      };
    },
  }),

  defineCalculator({
    id: "gravitational_force_calculator",
    name: "Gravitational Force Calculator",
    slug: "gravitational-force",
    topic: "science",
    description:
      "Find the Newtonian gravitational force between two masses at a given separation.",
    keywords: [
      "gravitational force",
      "Newton's law of gravitation",
      "GMm/r2",
      "attraction",
    ],
    formula: {
      id: "physics.gravitational_force",
      expression: "F = G m₁ m₂ / r²",
      variables:
        "G = 6.6743×10⁻¹¹ m³ kg⁻¹ s⁻², m₁ and m₂ = masses (kg), r = separation between centers (m)",
      assumptions: [
        "Masses are treated as point masses or uniform spheres.",
        "No other bodies influence the pair.",
        "Masses and separation must be greater than zero.",
      ],
      source: "Newton's law of universal gravitation (CODATA 2018 G)",
    },
    fields: [
      {
        key: "mass1",
        label: "First mass m₁ (kg)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "mass2",
        label: "Second mass m₂ (kg)",
        kind: "number",
        default: 20,
        min: 0,
      },
      {
        key: "distance",
        label: "Separation r (m)",
        kind: "number",
        default: 2,
        min: 0,
      },
    ],
    outputs: [
      { key: "force", label: "Gravitational force", kind: "number", unit: "N" },
      {
        key: "accelerationOfFirst",
        label: "Acceleration of first mass",
        kind: "number",
        unit: "m/s²",
      },
    ],
    example: { mass1: 10, mass2: 20, distance: 2 },
    compute: (input) => {
      const m1 = assertPositive(n(input, "mass1"), "First mass");
      const m2 = assertPositive(n(input, "mass2"), "Second mass");
      const distance = assertPositive(n(input, "distance"), "Separation");
      const force = finite(
        (G * m1 * m2) / (distance * distance),
        "Gravitational force",
      );
      return { force, accelerationOfFirst: force / m1 };
    },
  }),

  defineCalculator({
    id: "escape_velocity_calculator",
    name: "Escape Velocity Calculator",
    slug: "escape-velocity",
    topic: "science",
    description:
      "Find the escape velocity from a body's mass and radius, with Earth values by default.",
    keywords: ["escape velocity", "11.2 km/s", "sqrt(2GM/r)", "space"],
    formula: {
      id: "physics.escape_velocity",
      expression: "v_esc = √(2 G M / r)",
      variables:
        "G = 6.6743×10⁻¹¹ m³ kg⁻¹ s⁻², M = body mass (kg), r = distance from the center (m)",
      assumptions: [
        "The body is spherically symmetric and has no atmosphere.",
        "Launch is radial and no other body's gravity is considered.",
        "Mass and radius must be greater than zero.",
      ],
      source: "Newtonian mechanics (energy conservation)",
    },
    fields: [
      {
        key: "bodyMass",
        label: "Body mass M (kg)",
        kind: "number",
        default: PHYSICAL_CONSTANTS.earthMass,
        min: 0,
      },
      {
        key: "radius",
        label: "Radius r (m)",
        kind: "number",
        default: PHYSICAL_CONSTANTS.earthRadius,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "escapeVelocity",
        label: "Escape velocity",
        kind: "number",
        unit: "m/s",
      },
      {
        key: "escapeVelocityKmS",
        label: "Escape velocity",
        kind: "number",
        unit: "km/s",
      },
    ],
    example: {
      bodyMass: PHYSICAL_CONSTANTS.earthMass,
      radius: PHYSICAL_CONSTANTS.earthRadius,
    },
    compute: (input) => {
      const mass = assertPositive(n(input, "bodyMass"), "Body mass");
      const radius = assertPositive(n(input, "radius"), "Radius");
      const velocity = finite(
        Math.SQRT2 * circularOrbit(mass, radius).velocity,
        "Escape velocity",
      );
      return { escapeVelocity: velocity, escapeVelocityKmS: velocity / 1000 };
    },
  }),

  defineCalculator({
    id: "orbital_velocity_calculator",
    name: "Orbital Velocity Calculator",
    slug: "orbital-velocity",
    topic: "science",
    description:
      "Find the circular-orbit speed and period around a body, with Earth values by default.",
    keywords: [
      "orbital velocity",
      "circular orbit",
      "sqrt(GM/r)",
      "orbital period",
    ],
    formula: {
      id: "physics.orbital_velocity",
      expression: "v = √(G M / r);  T = 2π r / v",
      variables:
        "G = 6.6743×10⁻¹¹ m³ kg⁻¹ s⁻², M = central body mass (kg), r = orbital radius from the center (m)",
      assumptions: [
        "Circular orbit with the central body treated as a point mass.",
        "The orbiting body's mass is negligible compared with M.",
        "No drag, thrust or third-body perturbations.",
        "Mass and orbital radius must be greater than zero.",
      ],
      source: "Newtonian mechanics (circular orbit)",
    },
    fields: [
      {
        key: "bodyMass",
        label: "Central body mass M (kg)",
        kind: "number",
        default: PHYSICAL_CONSTANTS.earthMass,
        min: 0,
      },
      {
        key: "orbitalRadius",
        label: "Orbital radius r from center (m)",
        kind: "number",
        default: PHYSICAL_CONSTANTS.earthRadius,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "orbitalVelocity",
        label: "Orbital velocity",
        kind: "number",
        unit: "m/s",
      },
      {
        key: "orbitalVelocityKmS",
        label: "Orbital velocity",
        kind: "number",
        unit: "km/s",
      },
      {
        key: "orbitalPeriod",
        label: "Orbital period",
        kind: "number",
        unit: "s",
      },
      {
        key: "orbitalPeriodMinutes",
        label: "Orbital period",
        kind: "number",
        unit: "min",
      },
    ],
    example: {
      bodyMass: PHYSICAL_CONSTANTS.earthMass,
      orbitalRadius: PHYSICAL_CONSTANTS.earthRadius,
    },
    compute: (input) => {
      const mass = assertPositive(n(input, "bodyMass"), "Central body mass");
      const radius = assertPositive(
        n(input, "orbitalRadius"),
        "Orbital radius",
      );
      const orbit = circularOrbit(mass, radius);
      const velocity = finite(orbit.velocity, "Orbital velocity");
      const period = finite(orbit.period, "Orbital period");
      return {
        orbitalVelocity: velocity,
        orbitalVelocityKmS: velocity / 1000,
        orbitalPeriod: period,
        orbitalPeriodMinutes: period / 60,
      };
    },
  }),

  defineCalculator({
    id: "pressure_calculator",
    name: "Pressure Calculator",
    slug: "pressure",
    topic: "science",
    description:
      "Find pressure from a force distributed over an area, in pascals, kilopascals and bar.",
    keywords: ["pressure", "P = F/A", "pascal", "kPa", "bar"],
    formula: {
      id: "physics.pressure",
      expression: "P = F / A",
      variables: "F = normal force (N), A = area (m²)",
      assumptions: [
        "Force acts perpendicular to the area and is uniformly distributed.",
        "Area must be greater than zero.",
      ],
      source: "Definition of pressure",
    },
    fields: [
      {
        key: "force",
        label: "Force (N)",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "area",
        label: "Area (m²)",
        kind: "number",
        default: 0.01,
        min: 0,
      },
    ],
    outputs: [
      { key: "pressure", label: "Pressure", kind: "number", unit: "Pa" },
      { key: "kilopascals", label: "Pressure", kind: "number", unit: "kPa" },
      { key: "bar", label: "Pressure", kind: "number", unit: "bar" },
    ],
    example: { force: 100, area: 0.01 },
    compute: (input) => {
      const force = assertNonNegative(n(input, "force"), "Force");
      const area = assertPositive(n(input, "area"), "Area");
      const pressure = finite(force / area, "Pressure");
      return {
        pressure,
        kilopascals: pressure / 1000,
        bar: pressure / 100000,
      };
    },
  }),

  defineCalculator({
    id: "density_calculator",
    name: "Density Calculator",
    slug: "density",
    topic: "science",
    description:
      "Find density from mass and volume, in kilograms per cubic metre and grams per cubic centimetre.",
    keywords: ["density", "mass over volume", "kg/m3", "g/cm3"],
    formula: {
      id: "physics.density",
      expression: "ρ = m / V",
      variables: "m = mass (kg), V = volume (m³)",
      assumptions: [
        "The material is uniform.",
        "Mass must be greater than zero and volume must be greater than zero.",
      ],
      source: "Definition of density",
    },
    fields: [
      { key: "mass", label: "Mass (kg)", kind: "number", default: 2, min: 0 },
      {
        key: "volume",
        label: "Volume (m³)",
        kind: "number",
        default: 0.001,
        min: 0,
      },
    ],
    outputs: [
      { key: "density", label: "Density", kind: "number", unit: "kg/m³" },
      {
        key: "gramsPerCubicCentimeter",
        label: "Density",
        kind: "number",
        unit: "g/cm³",
      },
    ],
    example: { mass: 2, volume: 0.001 },
    compute: (input) => {
      const mass = assertPositive(n(input, "mass"), "Mass");
      const volume = assertPositive(n(input, "volume"), "Volume");
      const density = finite(mass / volume, "Density");
      return { density, gramsPerCubicCentimeter: density / 1000 };
    },
  }),

  defineCalculator({
    id: "buoyancy_calculator",
    name: "Buoyancy Calculator",
    slug: "buoyancy",
    topic: "science",
    description:
      "Find buoyant force on a fully submerged object and whether it rises, sinks or stays neutral.",
    keywords: ["buoyancy", "Archimedes", "buoyant force", "float or sink"],
    formula: {
      id: "physics.buoyancy",
      expression: "F_b = ρ_fluid V g;  W = m g;  F_net = F_b − W",
      variables:
        "ρ_fluid = fluid density (kg/m³), V = submerged volume (m³), m = object mass (kg), g = 9.80665 m/s²",
      assumptions: [
        "The object is fully submerged in a static, uniform fluid.",
        "Object volume equals the submerged volume.",
        "A positive net force means the object rises; floating equilibrium at the surface is not modelled.",
      ],
      source: "Archimedes' principle",
    },
    fields: [
      {
        key: "fluidDensity",
        label: "Fluid density (kg/m³)",
        kind: "number",
        default: 1000,
        min: 0,
      },
      {
        key: "submergedVolume",
        label: "Submerged volume (m³)",
        kind: "number",
        default: 0.002,
        min: 0,
      },
      {
        key: "objectMass",
        label: "Object mass (kg)",
        kind: "number",
        default: 1.5,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "buoyantForce",
        label: "Buoyant force",
        kind: "number",
        unit: "N",
      },
      {
        key: "objectWeight",
        label: "Object weight",
        kind: "number",
        unit: "N",
      },
      {
        key: "netForce",
        label: "Net vertical force (upward positive)",
        kind: "number",
        unit: "N",
      },
      { key: "behavior", label: "Behavior", kind: "text" },
    ],
    example: { fluidDensity: 1000, submergedVolume: 0.002, objectMass: 1.5 },
    compute: (input) => {
      const density = assertPositive(n(input, "fluidDensity"), "Fluid density");
      const volume = assertNonNegative(
        n(input, "submergedVolume"),
        "Submerged volume",
      );
      const mass = assertPositive(n(input, "objectMass"), "Object mass");
      const buoyantForce = finite(density * volume * g, "Buoyant force");
      const objectWeight = finite(mass * g, "Object weight");
      const netForce = buoyantForce - objectWeight;
      const tolerance = 1e-9 * Math.max(1, buoyantForce, objectWeight);
      return {
        buoyantForce,
        objectWeight,
        netForce,
        behavior:
          netForce > tolerance
            ? "Rises to the surface (buoyant force exceeds weight)"
            : netForce < -tolerance
              ? "Sinks (weight exceeds buoyant force)"
              : "Neutral buoyancy (floats fully submerged)",
      };
    },
  }),

  defineCalculator({
    id: "hydrostatic_pressure_calculator",
    name: "Hydrostatic Pressure Calculator",
    slug: "hydrostatic-pressure",
    topic: "science",
    description:
      "Find gauge and absolute pressure at a depth in a static fluid.",
    keywords: [
      "hydrostatic pressure",
      "rho g h",
      "water pressure depth",
      "gauge pressure",
    ],
    formula: {
      id: "physics.hydrostatic_pressure",
      expression: "P_gauge = ρ g h;  P_abs = P_gauge + P_atm",
      variables: "ρ = fluid density (kg/m³), h = depth (m), P_atm = 101325 Pa",
      assumptions: [
        "The fluid is static and incompressible with uniform density.",
        "Standard atmospheric pressure (101325 Pa) acts on the surface.",
        "Depth is measured from the free surface and must not be negative.",
      ],
      source: "Fluid statics with standard atmosphere",
    },
    fields: [
      {
        key: "fluidDensity",
        label: "Fluid density (kg/m³)",
        kind: "number",
        default: 1000,
        min: 0,
      },
      {
        key: "depth",
        label: "Depth h (m)",
        kind: "number",
        default: 10,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "gaugePressure",
        label: "Gauge pressure",
        kind: "number",
        unit: "Pa",
      },
      {
        key: "absolutePressure",
        label: "Absolute pressure",
        kind: "number",
        unit: "Pa",
      },
      {
        key: "absolutePressureKPa",
        label: "Absolute pressure",
        kind: "number",
        unit: "kPa",
      },
    ],
    example: { fluidDensity: 1000, depth: 10 },
    compute: (input) => {
      const density = assertPositive(n(input, "fluidDensity"), "Fluid density");
      const depth = assertNonNegative(n(input, "depth"), "Depth");
      const gauge = finite(density * g * depth, "Gauge pressure");
      const absolute = gauge + PHYSICAL_CONSTANTS.standardAtmosphere;
      return {
        gaugePressure: gauge,
        absolutePressure: finite(absolute, "Absolute pressure"),
        absolutePressureKPa: absolute / 1000,
      };
    },
  }),

  defineCalculator({
    id: "fluid_flow_rate_calculator",
    name: "Fluid Flow Rate Calculator",
    slug: "fluid-flow-rate",
    topic: "science",
    description:
      "Find volumetric flow rate from cross-section area and velocity, or from volume and time.",
    keywords: ["flow rate", "Q = Av", "volume flow", "liters per second"],
    formula: {
      id: "physics.fluid_flow_rate",
      expression: "Q = A v  or  Q = V / t",
      variables:
        "A = cross-section area (m²), v = flow velocity (m/s), V = volume (m³), t = time (s)",
      assumptions: [
        "The fluid is incompressible and fills the pipe or channel.",
        "Flow is steady and uniform across the cross-section.",
      ],
      source: "Continuity equation for incompressible flow",
    },
    fields: [
      {
        key: "mode",
        label: "Known quantities",
        kind: "select",
        default: "area-velocity",
        options: ["area-velocity", "volume-time"],
      },
      {
        key: "area",
        label: "Cross-section area A (m²)",
        kind: "number",
        default: 0.01,
        min: 0,
        hint: "Used in area × velocity mode.",
      },
      {
        key: "velocity",
        label: "Flow velocity v (m/s)",
        kind: "number",
        default: 2,
        min: 0,
        hint: "Used in area × velocity mode.",
      },
      {
        key: "volume",
        label: "Volume V (m³)",
        kind: "number",
        default: 1,
        min: 0,
        hint: "Used in volume ÷ time mode.",
      },
      {
        key: "time",
        label: "Time t (s)",
        kind: "number",
        default: 60,
        min: 0,
        hint: "Used in volume ÷ time mode.",
      },
    ],
    outputs: [
      {
        key: "flowRate",
        label: "Volumetric flow rate",
        kind: "number",
        unit: "m³/s",
      },
      {
        key: "litersPerSecond",
        label: "Volumetric flow rate",
        kind: "number",
        unit: "L/s",
      },
      {
        key: "cubicMetersPerHour",
        label: "Volumetric flow rate",
        kind: "number",
        unit: "m³/h",
      },
    ],
    example: {
      mode: "area-velocity",
      area: 0.01,
      velocity: 2,
      volume: 1,
      time: 60,
    },
    compute: (input) => {
      let flowRate: number;
      if (s(input, "mode") === "volume-time") {
        const volume = assertNonNegative(n(input, "volume"), "Volume");
        const time = assertPositive(n(input, "time"), "Time");
        flowRate = volume / time;
      } else {
        const area = assertPositive(n(input, "area"), "Area");
        const velocity = assertNonNegative(n(input, "velocity"), "Velocity");
        flowRate = area * velocity;
      }
      flowRate = finite(flowRate, "Flow rate");
      return {
        flowRate,
        litersPerSecond: flowRate * 1000,
        cubicMetersPerHour: flowRate * 3600,
      };
    },
  }),

  defineCalculator({
    id: "bernoulli_equation_calculator",
    name: "Bernoulli Equation Calculator",
    slug: "bernoulli-equation",
    topic: "science",
    description:
      "Find the downstream pressure along a streamline from upstream pressure, speed and height.",
    keywords: [
      "Bernoulli",
      "p + 1/2 rho v2 + rho gh",
      "fluid pressure",
      "venturi",
    ],
    formula: {
      id: "physics.bernoulli",
      expression: "p₁ + ½ρv₁² + ρgh₁ = p₂ + ½ρv₂² + ρgh₂",
      variables:
        "p = pressure (Pa), v = speed (m/s), h = elevation (m), ρ = fluid density (kg/m³), g = 9.80665 m/s²",
      assumptions: [
        "Incompressible, inviscid and steady flow along a streamline.",
        "No pumps, turbines or losses between points 1 and 2.",
        "Density must be greater than zero.",
      ],
      source: "Bernoulli's equation for ideal fluid flow",
    },
    fields: [
      {
        key: "pressure1",
        label: "Upstream pressure p₁ (Pa)",
        kind: "number",
        default: 101325,
      },
      {
        key: "velocity1",
        label: "Upstream speed v₁ (m/s)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "height1",
        label: "Upstream elevation h₁ (m)",
        kind: "number",
        default: 0,
      },
      {
        key: "velocity2",
        label: "Downstream speed v₂ (m/s)",
        kind: "number",
        default: 4,
        min: 0,
      },
      {
        key: "height2",
        label: "Downstream elevation h₂ (m)",
        kind: "number",
        default: 0,
      },
      {
        key: "density",
        label: "Fluid density ρ (kg/m³)",
        kind: "number",
        default: 1000,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "pressure2",
        label: "Downstream pressure p₂",
        kind: "number",
        unit: "Pa",
      },
      {
        key: "pressure2KPa",
        label: "Downstream pressure p₂",
        kind: "number",
        unit: "kPa",
      },
    ],
    example: {
      pressure1: 101325,
      velocity1: 2,
      height1: 0,
      velocity2: 4,
      height2: 0,
      density: 1000,
    },
    compute: (input) => {
      const p1 = n(input, "pressure1");
      const v1 = assertNonNegative(n(input, "velocity1"), "Upstream speed");
      const h1 = n(input, "height1");
      const v2 = assertNonNegative(n(input, "velocity2"), "Downstream speed");
      const h2 = n(input, "height2");
      const density = assertPositive(n(input, "density"), "Fluid density");
      const p2 = finite(
        p1 + 0.5 * density * (v1 * v1 - v2 * v2) + density * g * (h1 - h2),
        "Downstream pressure",
      );
      return { pressure2: p2, pressure2KPa: p2 / 1000 };
    },
  }),

  defineCalculator({
    id: "reynolds_number_calculator",
    name: "Reynolds Number Calculator",
    slug: "reynolds-number",
    topic: "science",
    description:
      "Find the Reynolds number and flow regime for water, air or a custom fluid.",
    keywords: [
      "Reynolds number",
      "laminar",
      "turbulent",
      "viscosity",
      "flow regime",
    ],
    formula: {
      id: "physics.reynolds_number",
      expression: "Re = ρ v d / μ",
      variables:
        "ρ = density (kg/m³), v = velocity (m/s), d = characteristic length or pipe diameter (m), μ = dynamic viscosity (Pa·s)",
      assumptions: [
        "Pipe-flow thresholds are used: laminar below 2300, transitional 2300–4000, turbulent above 4000. Other geometries have different thresholds.",
        "Water and air properties are at about 20 °C.",
        "Diameter must be greater than zero; density and viscosity must be greater than zero.",
      ],
      source: "Definition of the Reynolds number",
    },
    fields: [
      {
        key: "fluid",
        label: "Fluid",
        kind: "select",
        default: "water",
        options: FLUID_OPTIONS,
      },
      {
        key: "velocity",
        label: "Velocity v (m/s)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "diameter",
        label: "Pipe diameter or length d (m)",
        kind: "number",
        default: 0.05,
        min: 0,
      },
      {
        key: "density",
        label: "Density ρ (kg/m³)",
        kind: "number",
        default: 1000,
        min: 0,
        hint: "Used only for a custom fluid.",
      },
      {
        key: "viscosity",
        label: "Dynamic viscosity μ (Pa·s)",
        kind: "number",
        default: 0.001,
        min: 0,
        hint: "Used only for a custom fluid.",
      },
    ],
    outputs: [
      { key: "reynoldsNumber", label: "Reynolds number", kind: "number" },
      { key: "flowRegime", label: "Flow regime (pipe flow)", kind: "text" },
      {
        key: "kinematicViscosity",
        label: "Kinematic viscosity",
        kind: "number",
        unit: "m²/s",
      },
    ],
    example: {
      fluid: "water",
      velocity: 1,
      diameter: 0.05,
      density: 1000,
      viscosity: 0.001,
    },
    compute: (input) => {
      const fluid = FLUIDS[s(input, "fluid")];
      const velocity = assertNonNegative(n(input, "velocity"), "Velocity");
      const diameter = assertPositive(
        n(input, "diameter"),
        "Diameter or length",
      );
      const density = fluid
        ? fluid.density
        : assertPositive(n(input, "density"), "Density");
      const viscosity = fluid
        ? fluid.viscosity
        : assertPositive(n(input, "viscosity"), "Dynamic viscosity");
      const reynolds = finite(
        (density * velocity * diameter) / viscosity,
        "Reynolds number",
      );
      return {
        reynoldsNumber: reynolds,
        flowRegime:
          reynolds < 2300
            ? "Laminar (pipe flow)"
            : reynolds <= 4000
              ? "Transitional (pipe flow)"
              : "Turbulent (pipe flow)",
        kinematicViscosity: viscosity / density,
      };
    },
  }),
];
