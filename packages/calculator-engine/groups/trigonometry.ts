import {
  defineCalculator,
  inputNumber,
  inputString,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";
import { degToRad, radToDeg } from "../core/math.ts";

const ANGLE_MODE = {
  key: "angleMode",
  label: "Angle mode",
  kind: "select",
  default: "degrees",
  options: ["degrees", "radians"],
} as const;

/** Read the angle field and convert it to radians for the Math functions. */
function angleToRadians(input: CalculatorInput): number {
  const angle = inputNumber(input, "angle");
  const mode = inputString(input, "angleMode");
  if (mode === "degrees") return degToRad(angle);
  if (mode === "radians") return angle;
  throw new Error("Angle mode must be degrees or radians.");
}

function requireFinite(value: number, label: string): number {
  if (!Number.isFinite(value))
    throw new Error(`${label} is not finite for this input.`);
  return value;
}

function formatValue(value: number, significant = 8): string {
  return String(Number(value.toPrecision(significant)));
}

function requireNonZero(value: number, message: string): number {
  if (Math.abs(value) < 1e-12) throw new Error(message);
  return value;
}

function clampUnit(value: number): number {
  return Math.max(-1, Math.min(1, value));
}

export const trigonometrySpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "sine_calculator",
    name: "Sine calculator",
    slug: "sine",
    topic: "mathematics",
    description: "Find the sine of an angle given in degrees or radians.",
    keywords: ["sin", "sine of 30 degrees", "trigonometric ratio"],
    formula: {
      id: "trigonometry.sine",
      expression: "sin θ = opposite / hypotenuse",
      variables: "θ = angle in the selected unit",
      assumptions: ["The angle is converted to radians internally."],
      source: "Right-triangle trigonometry",
    },
    fields: [
      { key: "angle", label: "Angle", kind: "number", default: 30 },
      ANGLE_MODE,
    ],
    outputs: [
      { key: "sine", label: "Sine", kind: "number" },
      {
        key: "radians",
        label: "Angle in radians",
        kind: "number",
        unit: "rad",
      },
    ],
    example: { angle: 30, angleMode: "degrees" },
    compute: (input) => {
      const radians = angleToRadians(input);
      return { sine: requireFinite(Math.sin(radians), "Sine"), radians };
    },
  }),

  defineCalculator({
    id: "cosine_calculator",
    name: "Cosine calculator",
    slug: "cosine",
    topic: "mathematics",
    description: "Find the cosine of an angle given in degrees or radians.",
    keywords: ["cos", "cosine of 60 degrees", "trigonometric ratio"],
    formula: {
      id: "trigonometry.cosine",
      expression: "cos θ = adjacent / hypotenuse",
      variables: "θ = angle in the selected unit",
      assumptions: ["The angle is converted to radians internally."],
      source: "Right-triangle trigonometry",
    },
    fields: [
      { key: "angle", label: "Angle", kind: "number", default: 60 },
      ANGLE_MODE,
    ],
    outputs: [
      { key: "cosine", label: "Cosine", kind: "number" },
      {
        key: "radians",
        label: "Angle in radians",
        kind: "number",
        unit: "rad",
      },
    ],
    example: { angle: 60, angleMode: "degrees" },
    compute: (input) => {
      const radians = angleToRadians(input);
      return { cosine: requireFinite(Math.cos(radians), "Cosine"), radians };
    },
  }),

  defineCalculator({
    id: "tangent_calculator",
    name: "Tangent calculator",
    slug: "tangent",
    topic: "mathematics",
    description: "Find the tangent of an angle given in degrees or radians.",
    keywords: ["tan", "tangent of 45 degrees", "slope angle"],
    formula: {
      id: "trigonometry.tangent",
      expression: "tan θ = sin θ / cos θ",
      variables: "θ = angle in the selected unit",
      assumptions: ["The tangent is undefined where cos θ = 0 (90° + 180°k)."],
      source: "Right-triangle trigonometry",
    },
    fields: [
      { key: "angle", label: "Angle", kind: "number", default: 45 },
      ANGLE_MODE,
    ],
    outputs: [
      { key: "tangent", label: "Tangent", kind: "number" },
      {
        key: "radians",
        label: "Angle in radians",
        kind: "number",
        unit: "rad",
      },
    ],
    example: { angle: 45, angleMode: "degrees" },
    compute: (input) => {
      const radians = angleToRadians(input);
      requireNonZero(
        Math.cos(radians),
        "Tangent is undefined where cosine is zero (90° + 180°k).",
      );
      return { tangent: requireFinite(Math.tan(radians), "Tangent"), radians };
    },
  }),

  defineCalculator({
    id: "inverse_sine_calculator",
    name: "Inverse sine calculator",
    slug: "inverse-sine",
    topic: "mathematics",
    description:
      "Find the angle whose sine is a given value, reported in degrees and radians.",
    keywords: ["asin", "arcsin", "sin inverse"],
    formula: {
      id: "trigonometry.inverse_sine",
      expression: "θ = asin(x), x ∈ [−1, 1]",
      variables: "x = sine value",
      assumptions: ["The principal value is returned in [−90°, 90°]."],
      source: "Inverse trigonometric functions",
    },
    fields: [
      {
        key: "value",
        label: "Sine value",
        kind: "number",
        default: 0.5,
        min: -1,
        max: 1,
      },
    ],
    outputs: [
      {
        key: "angleDegrees",
        label: "Angle (degrees)",
        kind: "number",
        unit: "°",
      },
      {
        key: "angleRadians",
        label: "Angle (radians)",
        kind: "number",
        unit: "rad",
      },
    ],
    example: { value: 0.5 },
    compute: (input) => {
      const value = inputNumber(input, "value");
      if (value < -1 || value > 1)
        throw new Error(
          "Inverse sine is only defined for values from -1 to 1.",
        );
      const angleRadians = Math.asin(value);
      return { angleDegrees: radToDeg(angleRadians), angleRadians };
    },
  }),

  defineCalculator({
    id: "inverse_cosine_calculator",
    name: "Inverse cosine calculator",
    slug: "inverse-cosine",
    topic: "mathematics",
    description:
      "Find the angle whose cosine is a given value, reported in degrees and radians.",
    keywords: ["acos", "arccos", "cos inverse"],
    formula: {
      id: "trigonometry.inverse_cosine",
      expression: "θ = acos(x), x ∈ [−1, 1]",
      variables: "x = cosine value",
      assumptions: ["The principal value is returned in [0°, 180°]."],
      source: "Inverse trigonometric functions",
    },
    fields: [
      {
        key: "value",
        label: "Cosine value",
        kind: "number",
        default: 0.5,
        min: -1,
        max: 1,
      },
    ],
    outputs: [
      {
        key: "angleDegrees",
        label: "Angle (degrees)",
        kind: "number",
        unit: "°",
      },
      {
        key: "angleRadians",
        label: "Angle (radians)",
        kind: "number",
        unit: "rad",
      },
    ],
    example: { value: 0.5 },
    compute: (input) => {
      const value = inputNumber(input, "value");
      if (value < -1 || value > 1)
        throw new Error(
          "Inverse cosine is only defined for values from -1 to 1.",
        );
      const angleRadians = Math.acos(value);
      return { angleDegrees: radToDeg(angleRadians), angleRadians };
    },
  }),

  defineCalculator({
    id: "inverse_tangent_calculator",
    name: "Inverse tangent calculator",
    slug: "inverse-tangent",
    topic: "mathematics",
    description:
      "Find the angle whose tangent is a given value, reported in degrees and radians.",
    keywords: ["atan", "arctan", "tan inverse"],
    formula: {
      id: "trigonometry.inverse_tangent",
      expression: "θ = atan(x), x ∈ ℝ",
      variables: "x = tangent value",
      assumptions: ["The principal value is returned in (−90°, 90°)."],
      source: "Inverse trigonometric functions",
    },
    fields: [
      { key: "value", label: "Tangent value", kind: "number", default: 1 },
    ],
    outputs: [
      {
        key: "angleDegrees",
        label: "Angle (degrees)",
        kind: "number",
        unit: "°",
      },
      {
        key: "angleRadians",
        label: "Angle (radians)",
        kind: "number",
        unit: "rad",
      },
    ],
    example: { value: 1 },
    compute: (input) => {
      const angleRadians = Math.atan(inputNumber(input, "value"));
      return { angleDegrees: radToDeg(angleRadians), angleRadians };
    },
  }),

  defineCalculator({
    id: "secant_calculator",
    name: "Secant calculator",
    slug: "secant",
    topic: "mathematics",
    description: "Find the secant of an angle, the reciprocal of its cosine.",
    keywords: ["sec", "1/cos", "reciprocal cosine"],
    formula: {
      id: "trigonometry.secant",
      expression: "sec θ = 1 / cos θ",
      variables: "θ = angle in the selected unit",
      assumptions: ["The secant is undefined where cos θ = 0."],
      source: "Reciprocal trigonometric functions",
    },
    fields: [
      { key: "angle", label: "Angle", kind: "number", default: 60 },
      ANGLE_MODE,
    ],
    outputs: [
      { key: "secant", label: "Secant", kind: "number" },
      {
        key: "radians",
        label: "Angle in radians",
        kind: "number",
        unit: "rad",
      },
    ],
    example: { angle: 60, angleMode: "degrees" },
    compute: (input) => {
      const radians = angleToRadians(input);
      const cosine = requireNonZero(
        Math.cos(radians),
        "Secant is undefined where cosine is zero (90° + 180°k).",
      );
      return { secant: requireFinite(1 / cosine, "Secant"), radians };
    },
  }),

  defineCalculator({
    id: "cosecant_calculator",
    name: "Cosecant calculator",
    slug: "cosecant",
    topic: "mathematics",
    description: "Find the cosecant of an angle, the reciprocal of its sine.",
    keywords: ["csc", "1/sin", "reciprocal sine"],
    formula: {
      id: "trigonometry.cosecant",
      expression: "csc θ = 1 / sin θ",
      variables: "θ = angle in the selected unit",
      assumptions: ["The cosecant is undefined where sin θ = 0."],
      source: "Reciprocal trigonometric functions",
    },
    fields: [
      { key: "angle", label: "Angle", kind: "number", default: 30 },
      ANGLE_MODE,
    ],
    outputs: [
      { key: "cosecant", label: "Cosecant", kind: "number" },
      {
        key: "radians",
        label: "Angle in radians",
        kind: "number",
        unit: "rad",
      },
    ],
    example: { angle: 30, angleMode: "degrees" },
    compute: (input) => {
      const radians = angleToRadians(input);
      const sine = requireNonZero(
        Math.sin(radians),
        "Cosecant is undefined where sine is zero (180°k).",
      );
      return { cosecant: requireFinite(1 / sine, "Cosecant"), radians };
    },
  }),

  defineCalculator({
    id: "cotangent_calculator",
    name: "Cotangent calculator",
    slug: "cotangent",
    topic: "mathematics",
    description: "Find the cotangent of an angle as cosine divided by sine.",
    keywords: ["cot", "1/tan", "reciprocal tangent"],
    formula: {
      id: "trigonometry.cotangent",
      expression: "cot θ = cos θ / sin θ = 1 / tan θ",
      variables: "θ = angle in the selected unit",
      assumptions: ["The cotangent is undefined where sin θ = 0."],
      source: "Reciprocal trigonometric functions",
    },
    fields: [
      { key: "angle", label: "Angle", kind: "number", default: 45 },
      ANGLE_MODE,
    ],
    outputs: [
      { key: "cotangent", label: "Cotangent", kind: "number" },
      {
        key: "radians",
        label: "Angle in radians",
        kind: "number",
        unit: "rad",
      },
    ],
    example: { angle: 45, angleMode: "degrees" },
    compute: (input) => {
      const radians = angleToRadians(input);
      const sine = requireNonZero(
        Math.sin(radians),
        "Cotangent is undefined where sine is zero (180°k).",
      );
      return {
        cotangent: requireFinite(Math.cos(radians) / sine, "Cotangent"),
        radians,
      };
    },
  }),

  defineCalculator({
    id: "degree_to_radian_calculator",
    name: "Degree to radian calculator",
    slug: "degree-to-radian",
    topic: "mathematics",
    description: "Convert an angle from degrees to radians and revolutions.",
    keywords: ["degrees to radians", "deg to rad", "π radians"],
    formula: {
      id: "trigonometry.degree_to_radian",
      expression: "radians = degrees × π / 180",
      variables: "degrees = angle in degrees",
      source: "Angle unit definitions",
    },
    fields: [
      { key: "degrees", label: "Degrees (°)", kind: "number", default: 180 },
    ],
    outputs: [
      { key: "radians", label: "Radians", kind: "number", unit: "rad" },
      { key: "revolutions", label: "Revolutions", kind: "number", unit: "rev" },
    ],
    example: { degrees: 180 },
    compute: (input) => {
      const degrees = inputNumber(input, "degrees");
      return { radians: degToRad(degrees), revolutions: degrees / 360 };
    },
  }),

  defineCalculator({
    id: "radian_to_degree_calculator",
    name: "Radian to degree calculator",
    slug: "radian-to-degree",
    topic: "mathematics",
    description: "Convert an angle from radians to degrees and revolutions.",
    keywords: ["radians to degrees", "rad to deg", "convert radians"],
    formula: {
      id: "trigonometry.radian_to_degree",
      expression: "degrees = radians × 180 / π",
      variables: "radians = angle in radians",
      source: "Angle unit definitions",
    },
    fields: [
      {
        key: "radians",
        label: "Radians (rad)",
        kind: "number",
        default: Math.PI,
      },
    ],
    outputs: [
      { key: "degrees", label: "Degrees", kind: "number", unit: "°" },
      { key: "revolutions", label: "Revolutions", kind: "number", unit: "rev" },
    ],
    example: { radians: Math.PI },
    compute: (input) => {
      const radians = inputNumber(input, "radians");
      return {
        degrees: radToDeg(radians),
        revolutions: radians / (2 * Math.PI),
      };
    },
  }),

  defineCalculator({
    id: "law_of_sines_calculator",
    name: "Law of sines calculator",
    slug: "law-of-sines",
    topic: "mathematics",
    description:
      "Solve a triangle from two sides and a non-included angle, reporting the ambiguous case.",
    keywords: ["a/sin A", "ambiguous case", "SSA triangle"],
    formula: {
      id: "trigonometry.law_of_sines",
      expression: "a / sin A = b / sin B = c / sin C",
      variables: "a, b = sides; A, B, C = opposite angles",
      assumptions: [
        "Angles are in degrees.",
        "When two triangles satisfy the data, the first is reported numerically and the second in the ambiguous-case note.",
      ],
      source: "Law of sines",
    },
    fields: [
      {
        key: "sideA",
        label: "Side a (opposite angle A)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "angleA",
        label: "Angle A (°)",
        kind: "number",
        default: 30,
        min: 0,
        max: 180,
      },
      { key: "sideB", label: "Side b", kind: "number", default: 12, min: 0 },
    ],
    outputs: [
      { key: "angleB", label: "Angle B (°)", kind: "number", unit: "°" },
      { key: "angleC", label: "Angle C (°)", kind: "number", unit: "°" },
      { key: "sideC", label: "Side c", kind: "number" },
      { key: "triangles", label: "Possible triangles", kind: "integer" },
      { key: "ambiguousCase", label: "Ambiguous case", kind: "text" },
    ],
    example: { sideA: 10, angleA: 30, sideB: 12 },
    compute: (input) => {
      const a = inputNumber(input, "sideA");
      const angleA = inputNumber(input, "angleA");
      const b = inputNumber(input, "sideB");
      if (!(a > 0) || !(b > 0))
        throw new Error("The known sides must be greater than zero.");
      if (!(angleA > 0 && angleA < 180))
        throw new Error("Angle A must be between 0° and 180°.");
      const sinB = (b * Math.sin(degToRad(angleA))) / a;
      if (sinB > 1 + 1e-12)
        throw new Error(
          `No triangle exists: sin B would be ${formatValue(sinB)}, which exceeds 1.`,
        );
      const principal = radToDeg(Math.asin(clampUnit(sinB)));
      const candidates = [principal, 180 - principal].filter(
        (value, index, list) =>
          list.indexOf(value) === index && angleA + value < 180,
      );
      if (candidates.length === 0)
        throw new Error("No triangle exists with these values.");
      const solutions = candidates.map((angleB) => {
        const angleC = 180 - angleA - angleB;
        return {
          angleB,
          angleC,
          sideC: (a * Math.sin(degToRad(angleC))) / Math.sin(degToRad(angleA)),
        };
      });
      const primary = solutions[0]!;
      const second = solutions[1];
      return {
        angleB: primary.angleB,
        angleC: primary.angleC,
        sideC: primary.sideC,
        triangles: solutions.length,
        ambiguousCase:
          second === undefined
            ? `One triangle: B = ${formatValue(primary.angleB)}°.`
            : `Two triangles: B₁ = ${formatValue(primary.angleB)}°, B₂ = ${formatValue(
                second.angleB,
              )}° (C₂ = ${formatValue(second.angleC)}°, c₂ = ${formatValue(second.sideC)}).`,
      };
    },
  }),

  defineCalculator({
    id: "law_of_cosines_calculator",
    name: "Law of cosines calculator",
    slug: "law-of-cosines",
    topic: "mathematics",
    description:
      "Find the missing side or angles of a triangle from SAS or SSS data.",
    keywords: ["c² = a² + b² - 2ab cos C", "SAS triangle", "SSS triangle"],
    formula: {
      id: "trigonometry.law_of_cosines",
      expression: "c² = a² + b² − 2ab cos C",
      variables: "a, b, c = sides; C = angle between a and b",
      assumptions: [
        "Angles are in degrees.",
        "SAS uses sides a and b with the included angle C; SSS uses all three sides.",
      ],
      source: "Law of cosines",
    },
    fields: [
      {
        key: "mode",
        label: "Known data",
        kind: "select",
        default: "sas",
        options: ["sas", "sss"],
      },
      { key: "sideA", label: "Side a", kind: "number", default: 5, min: 0 },
      { key: "sideB", label: "Side b", kind: "number", default: 7, min: 0 },
      {
        key: "sideC",
        label: "Side c (SSS mode)",
        kind: "number",
        default: 6,
        min: 0,
      },
      {
        key: "angleC",
        label: "Included angle C (°, SAS mode)",
        kind: "number",
        default: 60,
        min: 0,
        max: 180,
      },
    ],
    outputs: [
      { key: "sideC", label: "Side c", kind: "number" },
      { key: "angleA", label: "Angle A (°)", kind: "number", unit: "°" },
      { key: "angleB", label: "Angle B (°)", kind: "number", unit: "°" },
      { key: "angleC", label: "Angle C (°)", kind: "number", unit: "°" },
      { key: "area", label: "Area", kind: "number" },
    ],
    example: {
      mode: "sas",
      sideA: 5,
      sideB: 7,
      sideC: 6,
      angleC: 60,
    },
    compute: (input) => {
      const mode = inputString(input, "mode");
      const a = inputNumber(input, "sideA");
      const b = inputNumber(input, "sideB");
      if (!(a > 0) || !(b > 0))
        throw new Error("Sides a and b must be greater than zero.");
      if (mode === "sas") {
        const angleC = inputNumber(input, "angleC");
        if (!(angleC > 0 && angleC < 180))
          throw new Error("The included angle must be between 0° and 180°.");
        const c = Math.sqrt(
          a * a + b * b - 2 * a * b * Math.cos(degToRad(angleC)),
        );
        const angleA = radToDeg(
          Math.acos(clampUnit((b * b + c * c - a * a) / (2 * b * c))),
        );
        return {
          sideC: c,
          angleA,
          angleB: 180 - angleA - angleC,
          angleC,
          area: 0.5 * a * b * Math.sin(degToRad(angleC)),
        };
      }
      if (mode === "sss") {
        const c = inputNumber(input, "sideC");
        if (!(c > 0)) throw new Error("Side c must be greater than zero.");
        if (a + b <= c || a + c <= b || b + c <= a)
          throw new Error(
            "These sides cannot form a triangle: each pair must sum to more than the third side.",
          );
        const angleC = radToDeg(
          Math.acos(clampUnit((a * a + b * b - c * c) / (2 * a * b))),
        );
        const angleA = radToDeg(
          Math.acos(clampUnit((b * b + c * c - a * a) / (2 * b * c))),
        );
        const semiperimeter = (a + b + c) / 2;
        return {
          sideC: c,
          angleA,
          angleB: 180 - angleA - angleC,
          angleC,
          area: Math.sqrt(
            semiperimeter *
              (semiperimeter - a) *
              (semiperimeter - b) *
              (semiperimeter - c),
          ),
        };
      }
      throw new Error("Known data must be sas or sss.");
    },
  }),

  defineCalculator({
    id: "distance_between_two_points_calculator",
    name: "Distance between two points calculator",
    slug: "distance-between-two-points",
    topic: "mathematics",
    description:
      "Find the straight-line distance between two points in the plane.",
    keywords: ["distance formula", "Euclidean distance", "between coordinates"],
    formula: {
      id: "trigonometry.distance_two_points",
      expression: "d = √((x₂ − x₁)² + (y₂ − y₁)²)",
      variables: "P₁ = (x₁, y₁), P₂ = (x₂, y₂)",
      source: "Pythagorean theorem",
    },
    fields: [
      { key: "x1", label: "x₁", kind: "number", default: 0 },
      { key: "y1", label: "y₁", kind: "number", default: 0 },
      { key: "x2", label: "x₂", kind: "number", default: 3 },
      { key: "y2", label: "y₂", kind: "number", default: 4 },
    ],
    outputs: [
      { key: "distance", label: "Distance", kind: "number" },
      { key: "deltaX", label: "Horizontal difference", kind: "number" },
      { key: "deltaY", label: "Vertical difference", kind: "number" },
    ],
    example: { x1: 0, y1: 0, x2: 3, y2: 4 },
    compute: (input) => {
      const x1 = inputNumber(input, "x1");
      const y1 = inputNumber(input, "y1");
      const x2 = inputNumber(input, "x2");
      const y2 = inputNumber(input, "y2");
      return {
        distance: Math.hypot(x2 - x1, y2 - y1),
        deltaX: x2 - x1,
        deltaY: y2 - y1,
      };
    },
  }),

  defineCalculator({
    id: "midpoint_calculator",
    name: "Midpoint calculator",
    slug: "midpoint",
    topic: "mathematics",
    description: "Find the midpoint of the segment joining two points.",
    keywords: ["midpoint formula", "halfway point", "segment midpoint"],
    formula: {
      id: "trigonometry.midpoint",
      expression: "M = ((x₁ + x₂) / 2, (y₁ + y₂) / 2)",
      variables: "P₁ = (x₁, y₁), P₂ = (x₂, y₂)",
      source: "Midpoint formula",
    },
    fields: [
      { key: "x1", label: "x₁", kind: "number", default: 0 },
      { key: "y1", label: "y₁", kind: "number", default: 0 },
      { key: "x2", label: "x₂", kind: "number", default: 6 },
      { key: "y2", label: "y₂", kind: "number", default: 4 },
    ],
    outputs: [
      { key: "midpointX", label: "Midpoint x", kind: "number" },
      { key: "midpointY", label: "Midpoint y", kind: "number" },
    ],
    example: { x1: 0, y1: 0, x2: 6, y2: 4 },
    compute: (input) => ({
      midpointX: (inputNumber(input, "x1") + inputNumber(input, "x2")) / 2,
      midpointY: (inputNumber(input, "y1") + inputNumber(input, "y2")) / 2,
    }),
  }),

  defineCalculator({
    id: "line_slope_calculator",
    name: "Line slope calculator",
    slug: "line-slope",
    topic: "mathematics",
    description:
      "Find the slope, angle and y-intercept of the line through two points.",
    keywords: ["rise over run", "slope formula", "gradient of a line"],
    formula: {
      id: "trigonometry.line_slope",
      expression: "m = (y₂ − y₁) / (x₂ − x₁)",
      variables: "m = slope; P₁ = (x₁, y₁), P₂ = (x₂, y₂)",
      assumptions: ["The slope is undefined when x₁ = x₂ (a vertical line)."],
      source: "Analytic geometry",
    },
    fields: [
      { key: "x1", label: "x₁", kind: "number", default: 1 },
      { key: "y1", label: "y₁", kind: "number", default: 2 },
      { key: "x2", label: "x₂", kind: "number", default: 3 },
      { key: "y2", label: "y₂", kind: "number", default: 6 },
    ],
    outputs: [
      { key: "slope", label: "Slope", kind: "number" },
      {
        key: "angleDegrees",
        label: "Inclination (degrees)",
        kind: "number",
        unit: "°",
      },
      { key: "yIntercept", label: "y-intercept", kind: "number" },
    ],
    example: { x1: 1, y1: 2, x2: 3, y2: 6 },
    compute: (input) => {
      const x1 = inputNumber(input, "x1");
      const y1 = inputNumber(input, "y1");
      const x2 = inputNumber(input, "x2");
      const y2 = inputNumber(input, "y2");
      if (x1 === x2)
        throw new Error(
          "The slope is undefined for a vertical line (x₁ = x₂).",
        );
      const slope = (y2 - y1) / (x2 - x1);
      return {
        slope,
        angleDegrees: radToDeg(Math.atan(slope)),
        yIntercept: y1 - slope * x1,
      };
    },
  }),

  defineCalculator({
    id: "line_intersection_calculator",
    name: "Line intersection calculator",
    slug: "line-intersection",
    topic: "mathematics",
    description:
      "Find where two lines in general form a·x + b·y + c = 0 intersect.",
    keywords: [
      "intersection of two lines",
      "solve linear system",
      "crossing point",
    ],
    formula: {
      id: "trigonometry.line_intersection",
      expression:
        "x = (b₁c₂ − b₂c₁) / D, y = (c₁a₂ − c₂a₁) / D, D = a₁b₂ − a₂b₁",
      variables: "a₁x + b₁y + c₁ = 0 and a₂x + b₂y + c₂ = 0",
      assumptions: [
        "Each line needs a non-zero a or b.",
        "Parallel lines have no unique intersection.",
      ],
      source: "Cramer's rule for two linear equations",
    },
    fields: [
      { key: "a1", label: "Line 1: a₁", kind: "number", default: 1 },
      { key: "b1", label: "Line 1: b₁", kind: "number", default: 1 },
      { key: "c1", label: "Line 1: c₁", kind: "number", default: -3 },
      { key: "a2", label: "Line 2: a₂", kind: "number", default: 1 },
      { key: "b2", label: "Line 2: b₂", kind: "number", default: -1 },
      { key: "c2", label: "Line 2: c₂", kind: "number", default: -1 },
    ],
    outputs: [
      { key: "x", label: "Intersection x", kind: "number" },
      { key: "y", label: "Intersection y", kind: "number" },
    ],
    example: { a1: 1, b1: 1, c1: -3, a2: 1, b2: -1, c2: -1 },
    compute: (input) => {
      const a1 = inputNumber(input, "a1");
      const b1 = inputNumber(input, "b1");
      const c1 = inputNumber(input, "c1");
      const a2 = inputNumber(input, "a2");
      const b2 = inputNumber(input, "b2");
      const c2 = inputNumber(input, "c2");
      if ((a1 === 0 && b1 === 0) || (a2 === 0 && b2 === 0))
        throw new Error("Each line needs a non-zero a or b coefficient.");
      const determinant = a1 * b2 - a2 * b1;
      const scale = Math.max(
        1,
        Math.abs(a1),
        Math.abs(b1),
        Math.abs(a2),
        Math.abs(b2),
      );
      if (Math.abs(determinant) < 1e-12 * scale) {
        const coincident =
          Math.abs(a1 * c2 - a2 * c1) < 1e-12 * scale &&
          Math.abs(b1 * c2 - b2 * c1) < 1e-12 * scale;
        throw new Error(
          coincident
            ? "The two lines are coincident, so every point on them intersects."
            : "The lines are parallel and do not intersect.",
        );
      }
      return {
        x: (b1 * c2 - b2 * c1) / determinant,
        y: (c1 * a2 - c2 * a1) / determinant,
      };
    },
  }),

  defineCalculator({
    id: "point_to_line_distance_calculator",
    name: "Point-to-line distance calculator",
    slug: "point-to-line-distance",
    topic: "mathematics",
    description:
      "Find the perpendicular distance from a point to a line, with the closest point.",
    keywords: [
      "distance from point to line",
      "perpendicular distance",
      "ax + by + c",
    ],
    formula: {
      id: "trigonometry.point_line_distance",
      expression: "d = |a·x₀ + b·y₀ + c| / √(a² + b²)",
      variables: "line a·x + b·y + c = 0; point (x₀, y₀)",
      assumptions: ["a and b must not both be zero."],
      source: "Analytic geometry",
    },
    fields: [
      { key: "a", label: "Line a", kind: "number", default: 3 },
      { key: "b", label: "Line b", kind: "number", default: 4 },
      { key: "c", label: "Line c", kind: "number", default: -10 },
      { key: "x0", label: "Point x₀", kind: "number", default: 2 },
      { key: "y0", label: "Point y₀", kind: "number", default: 3 },
    ],
    outputs: [
      { key: "distance", label: "Distance", kind: "number" },
      { key: "closestX", label: "Closest point x", kind: "number" },
      { key: "closestY", label: "Closest point y", kind: "number" },
    ],
    example: { a: 3, b: 4, c: -10, x0: 2, y0: 3 },
    compute: (input) => {
      const a = inputNumber(input, "a");
      const b = inputNumber(input, "b");
      const c = inputNumber(input, "c");
      const x0 = inputNumber(input, "x0");
      const y0 = inputNumber(input, "y0");
      const denominator = a * a + b * b;
      if (denominator === 0)
        throw new Error("The line coefficients a and b must not both be zero.");
      const offset = a * x0 + b * y0 + c;
      return {
        distance: Math.abs(offset) / Math.sqrt(denominator),
        closestX: x0 - (a * offset) / denominator,
        closestY: y0 - (b * offset) / denominator,
      };
    },
  }),

  defineCalculator({
    id: "cartesian_to_polar_calculator",
    name: "Cartesian to polar calculator",
    slug: "cartesian-to-polar",
    topic: "mathematics",
    description: "Convert (x, y) coordinates to radius and angle.",
    keywords: ["rectangular to polar", "r and theta", "xy to polar"],
    formula: {
      id: "trigonometry.cartesian_to_polar",
      expression: "r = √(x² + y²), θ = atan2(y, x)",
      variables: "x, y = Cartesian coordinates",
      assumptions: [
        "The angle is measured counter-clockwise from the positive x-axis.",
      ],
      source: "Polar coordinate definition",
    },
    fields: [
      { key: "x", label: "x", kind: "number", default: 1 },
      { key: "y", label: "y", kind: "number", default: 1 },
    ],
    outputs: [
      { key: "radius", label: "Radius r", kind: "number" },
      {
        key: "angleRadians",
        label: "Angle (radians)",
        kind: "number",
        unit: "rad",
      },
      {
        key: "angleDegrees",
        label: "Angle (degrees)",
        kind: "number",
        unit: "°",
      },
    ],
    example: { x: 1, y: 1 },
    compute: (input) => {
      const x = inputNumber(input, "x");
      const y = inputNumber(input, "y");
      const angleRadians = Math.atan2(y, x);
      return {
        radius: Math.hypot(x, y),
        angleRadians,
        angleDegrees: radToDeg(angleRadians),
      };
    },
  }),

  defineCalculator({
    id: "polar_to_cartesian_calculator",
    name: "Polar to Cartesian calculator",
    slug: "polar-to-cartesian",
    topic: "mathematics",
    description: "Convert a radius and angle to (x, y) coordinates.",
    keywords: ["polar to rectangular", "r theta to xy", "polar coordinates"],
    formula: {
      id: "trigonometry.polar_to_cartesian",
      expression: "x = r·cos θ, y = r·sin θ",
      variables: "r = radius, θ = angle",
      assumptions: [
        "The radius is non-negative and the angle uses the selected unit.",
      ],
      source: "Polar coordinate definition",
    },
    fields: [
      { key: "radius", label: "Radius r", kind: "number", default: 2, min: 0 },
      { key: "angle", label: "Angle θ", kind: "number", default: 60 },
      ANGLE_MODE,
    ],
    outputs: [
      { key: "x", label: "x", kind: "number" },
      { key: "y", label: "y", kind: "number" },
    ],
    example: { radius: 2, angle: 60, angleMode: "degrees" },
    compute: (input) => {
      const radius = inputNumber(input, "radius");
      if (radius < 0) throw new Error("The radius must not be negative.");
      const radians = angleToRadians(input);
      return { x: radius * Math.cos(radians), y: radius * Math.sin(radians) };
    },
  }),
];
