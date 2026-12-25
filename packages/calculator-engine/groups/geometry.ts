import {
  assertNonNegative,
  assertPositive,
  assertRange,
  defineCalculator,
  inputInteger,
  inputNumber,
  inputString,
  type CalculatorInput,
  type CalculatorResult,
  type CalculatorSpec,
} from "../core/spec.ts";
import { formatNumber } from "../core/precision.ts";

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

const TAU = Math.PI * 2;
const UNIT_ASSUMPTION =
  "All lengths share one unit; areas are that unit squared and volumes that unit cubed.";

function positive(input: CalculatorInput, key: string, label: string): number {
  return assertPositive(n(input, key), label);
}

function finiteOutputs(result: CalculatorResult): CalculatorResult {
  for (const [key, value] of Object.entries(result)) {
    if (typeof value === "number" && !Number.isFinite(value))
      throw new Error(`The result “${key}” is too large to represent.`);
  }
  return result;
}

function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function radiansToDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

function centralAngle(
  input: CalculatorInput,
  key: string,
  label: string,
): number {
  const value = n(input, key);
  if (!(value > 0 && value <= 360))
    throw new Error(`${label} must be greater than 0 and at most 360 degrees.`);
  return value;
}

function acuteAngle(
  input: CalculatorInput,
  key: string,
  label: string,
): number {
  const value = n(input, key);
  if (!(value > 0 && value < 90))
    throw new Error(`${label} must be between 0 and 90 degrees (exclusive).`);
  return value;
}

function triangleSides(input: CalculatorInput) {
  const a = positive(input, "a", "Side a");
  const b = positive(input, "b", "Side b");
  const c = positive(input, "c", "Side c");
  if (a + b <= c || a + c <= b || b + c <= a)
    throw new Error(
      "These sides do not form a triangle: each pair of sides must sum to more than the third side.",
    );
  return { a, b, c };
}

function heron(a: number, b: number, c: number) {
  const semiPerimeter = (a + b + c) / 2;
  const product =
    semiPerimeter *
    (semiPerimeter - a) *
    (semiPerimeter - b) *
    (semiPerimeter - c);
  return { semiPerimeter, area: Math.sqrt(Math.max(0, product)) };
}

function classifyTriangle(a: number, b: number, c: number): string {
  if (a === b && b === c) return "Equilateral";
  if (a === b || b === c || a === c) return "Isosceles";
  return "Scalene";
}

function angleFromSides(
  opposite: number,
  side1: number,
  side2: number,
): number {
  const cosine =
    (side1 * side1 + side2 * side2 - opposite * opposite) / (2 * side1 * side2);
  return radiansToDegrees(Math.acos(Math.min(1, Math.max(-1, cosine))));
}

function polygonSideCount(input: CalculatorInput, key = "sides"): number {
  return assertRange(inputInteger(input, key), 3, 100, "The number of sides");
}

function ellipseAxes(input: CalculatorInput) {
  const a = positive(input, "semiMajorAxis", "The semi-major axis");
  const b = positive(input, "semiMinorAxis", "The semi-minor axis");
  if (b > a)
    throw new Error(
      "The semi-major axis must be greater than or equal to the semi-minor axis.",
    );
  return { a, b };
}

export const geometrySpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "circle_area_calculator",
    name: "Circle Area Calculator",
    slug: "circle-area",
    topic: "mathematics",
    description:
      "Find the area of a circle from its radius, together with its circumference and diameter.",
    keywords: ["circle area", "area of a circle", "πr²"],
    formula: {
      id: "geometry.circle_area",
      expression: "A = πr²",
      variables: "r = radius",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      {
        key: "circumference",
        label: "Circumference",
        kind: "number",
        unit: "m",
      },
      { key: "diameter", label: "Diameter", kind: "number", unit: "m" },
    ],
    example: { radius: 5 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      return finiteOutputs({
        area: Math.PI * radius ** 2,
        circumference: TAU * radius,
        diameter: 2 * radius,
      });
    },
  }),

  defineCalculator({
    id: "circle_circumference_calculator",
    name: "Circle Circumference Calculator",
    slug: "circle-circumference",
    topic: "mathematics",
    description:
      "Find the circumference of a circle from its radius, with its diameter and area.",
    keywords: ["circumference", "perimeter of a circle", "2πr"],
    formula: {
      id: "geometry.circle_circumference",
      expression: "C = 2πr",
      variables: "r = radius",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "circumference",
        label: "Circumference",
        kind: "number",
        unit: "m",
      },
      { key: "diameter", label: "Diameter", kind: "number", unit: "m" },
      { key: "area", label: "Area", kind: "number", unit: "m²" },
    ],
    example: { radius: 5 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      return finiteOutputs({
        circumference: TAU * radius,
        diameter: 2 * radius,
        area: Math.PI * radius ** 2,
      });
    },
  }),

  defineCalculator({
    id: "circle_sector_calculator",
    name: "Circle Sector Calculator",
    slug: "circle-sector",
    topic: "mathematics",
    description:
      "Compute a circular sector's arc length, area, chord and perimeter from its radius and central angle.",
    keywords: ["sector area", "pie slice", "central angle"],
    formula: {
      id: "geometry.circle_sector",
      expression: "arc = rθ; A = ½r²θ; chord = 2r sin(θ/2)",
      variables: "r = radius, θ = central angle in radians",
      assumptions: [
        UNIT_ASSUMPTION,
        "The central angle is measured in degrees and must be 0 < θ ≤ 360.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "angle",
        label: "Central angle (°)",
        kind: "number",
        default: 60,
        min: 0,
        max: 360,
      },
    ],
    outputs: [
      { key: "arcLength", label: "Arc length", kind: "number", unit: "m" },
      { key: "sectorArea", label: "Sector area", kind: "number", unit: "m²" },
      { key: "chordLength", label: "Chord length", kind: "number", unit: "m" },
      {
        key: "perimeter",
        label: "Sector perimeter",
        kind: "number",
        unit: "m",
      },
    ],
    example: { radius: 5, angle: 60 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      const angle = centralAngle(input, "angle", "The central angle");
      const theta = degreesToRadians(angle);
      return finiteOutputs({
        arcLength: radius * theta,
        sectorArea: 0.5 * radius ** 2 * theta,
        chordLength: 2 * radius * Math.sin(theta / 2),
        perimeter: radius * theta + 2 * radius,
      });
    },
  }),

  defineCalculator({
    id: "circle_segment_calculator",
    name: "Circle Segment Calculator",
    slug: "circle-segment",
    topic: "mathematics",
    description:
      "Compute a circular segment's chord, sagitta, arc length and area from its radius and central angle.",
    keywords: ["segment area", "sagitta", "chord height"],
    formula: {
      id: "geometry.circle_segment",
      expression:
        "A = ½r²(θ − sin θ); chord = 2r sin(θ/2); sagitta = r(1 − cos(θ/2))",
      variables: "r = radius, θ = central angle in radians",
      assumptions: [
        UNIT_ASSUMPTION,
        "The central angle is measured in degrees and must be 0 < θ ≤ 360.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "angle",
        label: "Central angle (°)",
        kind: "number",
        default: 120,
        min: 0,
        max: 360,
      },
    ],
    outputs: [
      { key: "chordLength", label: "Chord length", kind: "number", unit: "m" },
      { key: "sagitta", label: "Sagitta (height)", kind: "number", unit: "m" },
      { key: "arcLength", label: "Arc length", kind: "number", unit: "m" },
      { key: "segmentArea", label: "Segment area", kind: "number", unit: "m²" },
    ],
    example: { radius: 5, angle: 120 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      const angle = centralAngle(input, "angle", "The central angle");
      const theta = degreesToRadians(angle);
      return finiteOutputs({
        chordLength: 2 * radius * Math.sin(theta / 2),
        sagitta: radius * (1 - Math.cos(theta / 2)),
        arcLength: radius * theta,
        segmentArea: 0.5 * radius ** 2 * (theta - Math.sin(theta)),
      });
    },
  }),

  defineCalculator({
    id: "arc_length_calculator",
    name: "Arc Length Calculator",
    slug: "arc-length",
    topic: "mathematics",
    description:
      "Find the length of a circular arc from its radius and central angle, with chord and sector area.",
    keywords: ["arc length", "rθ", "circular arc"],
    formula: {
      id: "geometry.arc_length",
      expression: "L = rθ",
      variables: "r = radius, θ = central angle in radians",
      assumptions: [
        UNIT_ASSUMPTION,
        "The central angle is measured in degrees and must be 0 < θ ≤ 360.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "angle",
        label: "Central angle (°)",
        kind: "number",
        default: 90,
        min: 0,
        max: 360,
      },
    ],
    outputs: [
      { key: "arcLength", label: "Arc length", kind: "number", unit: "m" },
      { key: "chordLength", label: "Chord length", kind: "number", unit: "m" },
      { key: "sectorArea", label: "Sector area", kind: "number", unit: "m²" },
    ],
    example: { radius: 5, angle: 90 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      const angle = centralAngle(input, "angle", "The central angle");
      const theta = degreesToRadians(angle);
      return finiteOutputs({
        arcLength: radius * theta,
        chordLength: 2 * radius * Math.sin(theta / 2),
        sectorArea: 0.5 * radius ** 2 * theta,
      });
    },
  }),

  defineCalculator({
    id: "annulus_area_calculator",
    name: "Annulus Area Calculator",
    slug: "annulus-area",
    topic: "mathematics",
    description:
      "Find the area of a ring between two circles, with its width and both circumferences.",
    keywords: ["annulus", "ring area", "area between circles"],
    formula: {
      id: "geometry.annulus_area",
      expression: "A = π(R² − r²)",
      variables: "R = outer radius, r = inner radius",
      assumptions: [
        UNIT_ASSUMPTION,
        "The inner radius must be smaller than the outer radius.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "outerRadius",
        label: "Outer radius (m)",
        kind: "number",
        default: 6,
        min: 0,
      },
      {
        key: "innerRadius",
        label: "Inner radius (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "width", label: "Ring width", kind: "number", unit: "m" },
      {
        key: "outerCircumference",
        label: "Outer circumference",
        kind: "number",
        unit: "m",
      },
      {
        key: "innerCircumference",
        label: "Inner circumference",
        kind: "number",
        unit: "m",
      },
    ],
    example: { outerRadius: 6, innerRadius: 4 },
    compute: (input) => {
      const outer = positive(input, "outerRadius", "The outer radius");
      const inner = positive(input, "innerRadius", "The inner radius");
      if (inner >= outer)
        throw new Error(
          "The inner radius must be smaller than the outer radius.",
        );
      return finiteOutputs({
        area: Math.PI * (outer ** 2 - inner ** 2),
        width: outer - inner,
        outerCircumference: TAU * outer,
        innerCircumference: TAU * inner,
      });
    },
  }),

  defineCalculator({
    id: "ellipse_area_calculator",
    name: "Ellipse Area Calculator",
    slug: "ellipse-area",
    topic: "mathematics",
    description:
      "Find the area of an ellipse from its two semi-axes, with eccentricity and full axis lengths.",
    keywords: ["ellipse area", "πab", "oval area"],
    formula: {
      id: "geometry.ellipse_area",
      expression: "A = πab",
      variables: "a = semi-major axis, b = semi-minor axis",
      assumptions: [UNIT_ASSUMPTION, "a ≥ b > 0."],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "semiMajorAxis",
        label: "Semi-major axis (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "semiMinorAxis",
        label: "Semi-minor axis (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "eccentricity", label: "Eccentricity", kind: "number" },
      { key: "majorAxis", label: "Major axis", kind: "number", unit: "m" },
      { key: "minorAxis", label: "Minor axis", kind: "number", unit: "m" },
    ],
    example: { semiMajorAxis: 5, semiMinorAxis: 3 },
    compute: (input) => {
      const { a, b } = ellipseAxes(input);
      return finiteOutputs({
        area: Math.PI * a * b,
        eccentricity: Math.sqrt(1 - (b / a) ** 2),
        majorAxis: 2 * a,
        minorAxis: 2 * b,
      });
    },
  }),

  defineCalculator({
    id: "ellipse_perimeter_calculator",
    name: "Ellipse Perimeter Calculator",
    slug: "ellipse-perimeter",
    topic: "mathematics",
    description:
      "Approximate the perimeter (circumference) of an ellipse using Ramanujan's second formula.",
    keywords: ["ellipse perimeter", "ellipse circumference", "Ramanujan"],
    formula: {
      id: "geometry.ellipse_perimeter",
      expression:
        "P ≈ π(a + b)(1 + 3h/(10 + √(4 − 3h))), h = ((a − b)/(a + b))²",
      variables: "a = semi-major axis, b = semi-minor axis",
      assumptions: [
        UNIT_ASSUMPTION,
        "a ≥ b > 0.",
        "This is Ramanujan's second approximation; the exact perimeter is a complete elliptic integral.",
      ],
      source: "Ramanujan's approximation for the ellipse perimeter",
    },
    fields: [
      {
        key: "semiMajorAxis",
        label: "Semi-major axis (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "semiMinorAxis",
        label: "Semi-minor axis (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "perimeter",
        label: "Perimeter (approximate)",
        kind: "number",
        unit: "m",
      },
      { key: "parameterH", label: "Ramanujan parameter h", kind: "number" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { semiMajorAxis: 5, semiMinorAxis: 3 },
    compute: (input) => {
      const { a, b } = ellipseAxes(input);
      const h = ((a - b) / (a + b)) ** 2;
      return finiteOutputs({
        perimeter:
          Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h))),
        parameterH: h,
        note: "Ramanujan's second approximation; the exact perimeter requires a complete elliptic integral.",
      });
    },
  }),

  defineCalculator({
    id: "triangle_area_calculator",
    name: "Triangle Area Calculator",
    slug: "triangle-area",
    topic: "mathematics",
    description:
      "Find a triangle's area from its three sides with Heron's formula, plus perimeter and classification.",
    keywords: ["triangle area", "Heron", "3 sides"],
    formula: {
      id: "geometry.triangle_area",
      expression: "A = √(s(s − a)(s − b)(s − c)), s = (a + b + c)/2",
      variables: "a, b, c = side lengths",
      assumptions: [
        UNIT_ASSUMPTION,
        "The sides must satisfy the triangle inequality.",
      ],
      source: "Heron's formula",
    },
    fields: [
      { key: "a", label: "Side a (m)", kind: "number", default: 3, min: 0 },
      { key: "b", label: "Side b (m)", kind: "number", default: 4, min: 0 },
      { key: "c", label: "Side c (m)", kind: "number", default: 5, min: 0 },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      {
        key: "semiPerimeter",
        label: "Semi-perimeter",
        kind: "number",
        unit: "m",
      },
      { key: "classification", label: "Classification", kind: "text" },
    ],
    example: { a: 3, b: 4, c: 5 },
    compute: (input) => {
      const { a, b, c } = triangleSides(input);
      const { semiPerimeter, area } = heron(a, b, c);
      return finiteOutputs({
        area,
        perimeter: a + b + c,
        semiPerimeter,
        classification: classifyTriangle(a, b, c),
      });
    },
  }),

  defineCalculator({
    id: "triangle_perimeter_calculator",
    name: "Triangle Perimeter Calculator",
    slug: "triangle-perimeter",
    topic: "mathematics",
    description:
      "Add the three sides of a triangle to get its perimeter and semi-perimeter, with its area.",
    keywords: ["triangle perimeter", "sum of sides", "semiperimeter"],
    formula: {
      id: "geometry.triangle_perimeter",
      expression: "P = a + b + c",
      variables: "a, b, c = side lengths",
      assumptions: [
        UNIT_ASSUMPTION,
        "The sides must satisfy the triangle inequality.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      { key: "a", label: "Side a (m)", kind: "number", default: 3, min: 0 },
      { key: "b", label: "Side b (m)", kind: "number", default: 4, min: 0 },
      { key: "c", label: "Side c (m)", kind: "number", default: 5, min: 0 },
    ],
    outputs: [
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      {
        key: "semiPerimeter",
        label: "Semi-perimeter",
        kind: "number",
        unit: "m",
      },
      { key: "area", label: "Area", kind: "number", unit: "m²" },
    ],
    example: { a: 3, b: 4, c: 5 },
    compute: (input) => {
      const { a, b, c } = triangleSides(input);
      const { semiPerimeter, area } = heron(a, b, c);
      return finiteOutputs({
        perimeter: a + b + c,
        semiPerimeter,
        area,
      });
    },
  }),

  defineCalculator({
    id: "right_triangle_calculator",
    name: "Right Triangle Calculator",
    slug: "right-triangle",
    topic: "mathematics",
    description:
      "Solve a right triangle from two given values: legs, a leg and the hypotenuse, or a leg or hypotenuse with an acute angle.",
    keywords: ["right triangle", "hypotenuse", "Pythagoras solver"],
    formula: {
      id: "geometry.right_triangle",
      expression: "a² + b² = c²; sin α = a/c; tan α = a/b",
      variables: "a, b = legs, c = hypotenuse, α = acute angle opposite a",
      assumptions: [
        UNIT_ASSUMPTION,
        "The acute angle α is opposite leg a.",
        "Unused fields are ignored for the selected mode.",
      ],
      source: "Standard trigonometry",
    },
    fields: [
      {
        key: "mode",
        label: "Solve from",
        kind: "select",
        default: "two legs",
        options: [
          "two legs",
          "leg + hypotenuse",
          "leg + angle",
          "hypotenuse + angle",
        ],
      },
      { key: "legA", label: "Leg a (m)", kind: "number", default: 3, min: 0 },
      { key: "legB", label: "Leg b (m)", kind: "number", default: 4, min: 0 },
      {
        key: "hypotenuse",
        label: "Hypotenuse c (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "acuteAngle",
        label: "Acute angle α (°)",
        kind: "number",
        default: 30,
        min: 0,
        max: 90,
        hint: "The angle opposite leg a.",
      },
    ],
    outputs: [
      { key: "legA", label: "Leg a", kind: "number", unit: "m" },
      { key: "legB", label: "Leg b", kind: "number", unit: "m" },
      { key: "hypotenuse", label: "Hypotenuse c", kind: "number", unit: "m" },
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
    ],
    example: {
      mode: "two legs",
      legA: 3,
      legB: 4,
      hypotenuse: 5,
      acuteAngle: 30,
    },
    compute: (input) => {
      const mode = s(input, "mode");
      let a: number;
      let b: number;
      let c: number;
      if (mode === "two legs") {
        a = positive(input, "legA", "Leg a");
        b = positive(input, "legB", "Leg b");
        c = Math.hypot(a, b);
      } else if (mode === "leg + hypotenuse") {
        a = positive(input, "legA", "Leg a");
        c = positive(input, "hypotenuse", "The hypotenuse");
        if (c <= a)
          throw new Error("The hypotenuse must be longer than leg a.");
        b = Math.sqrt(c * c - a * a);
      } else if (mode === "leg + angle") {
        a = positive(input, "legA", "Leg a");
        const angle = acuteAngle(input, "acuteAngle", "The acute angle");
        const theta = degreesToRadians(angle);
        b = a / Math.tan(theta);
        c = a / Math.sin(theta);
      } else if (mode === "hypotenuse + angle") {
        c = positive(input, "hypotenuse", "The hypotenuse");
        const angle = acuteAngle(input, "acuteAngle", "The acute angle");
        const theta = degreesToRadians(angle);
        a = c * Math.sin(theta);
        b = c * Math.cos(theta);
      } else {
        throw new Error("Unknown right-triangle mode.");
      }
      return finiteOutputs({
        legA: a,
        legB: b,
        hypotenuse: c,
        area: (a * b) / 2,
        perimeter: a + b + c,
      });
    },
  }),

  defineCalculator({
    id: "equilateral_triangle_calculator",
    name: "Equilateral Triangle Calculator",
    slug: "equilateral-triangle",
    topic: "mathematics",
    description:
      "From one side of an equilateral triangle get its area, height, perimeter, inradius and circumradius.",
    keywords: ["equilateral triangle", "all sides equal", "60 degree triangle"],
    formula: {
      id: "geometry.equilateral_triangle",
      expression: "A = (√3/4)s²; h = (√3/2)s; r = s√3/6; R = s√3/3",
      variables: "s = side, h = height, r = inradius, R = circumradius",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      { key: "side", label: "Side (m)", kind: "number", default: 6, min: 0 },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "height", label: "Height", kind: "number", unit: "m" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      { key: "inradius", label: "Inradius", kind: "number", unit: "m" },
      { key: "circumradius", label: "Circumradius", kind: "number", unit: "m" },
    ],
    example: { side: 6 },
    compute: (input) => {
      const side = positive(input, "side", "The side");
      return finiteOutputs({
        area: (Math.sqrt(3) / 4) * side ** 2,
        height: (Math.sqrt(3) / 2) * side,
        perimeter: 3 * side,
        inradius: (side * Math.sqrt(3)) / 6,
        circumradius: (side * Math.sqrt(3)) / 3,
      });
    },
  }),

  defineCalculator({
    id: "isosceles_triangle_calculator",
    name: "Isosceles Triangle Calculator",
    slug: "isosceles-triangle",
    topic: "mathematics",
    description:
      "From the equal sides and base of an isosceles triangle get its area, height, perimeter and angles.",
    keywords: ["isosceles triangle", "two equal sides", "apex angle"],
    formula: {
      id: "geometry.isosceles_triangle",
      expression:
        "A = (b/4)√(4a² − b²); h = √(a² − (b/2)²); apex = 2 asin(b/2a)",
      variables: "a = equal sides, b = base, h = height",
      assumptions: [
        UNIT_ASSUMPTION,
        "The base must be shorter than twice the equal side.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "equalSide",
        label: "Equal side (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      { key: "base", label: "Base (m)", kind: "number", default: 6, min: 0 },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "height", label: "Height", kind: "number", unit: "m" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      { key: "apexAngle", label: "Apex angle", kind: "number", unit: "°" },
      { key: "baseAngle", label: "Base angle", kind: "number", unit: "°" },
    ],
    example: { equalSide: 5, base: 6 },
    compute: (input) => {
      const equalSide = positive(input, "equalSide", "The equal side");
      const base = positive(input, "base", "The base");
      if (2 * equalSide <= base)
        throw new Error(
          "The base must be shorter than twice the equal side for a non-degenerate triangle.",
        );
      const height = Math.sqrt(equalSide ** 2 - (base / 2) ** 2);
      const apexAngle = radiansToDegrees(
        2 * Math.asin(Math.min(1, base / (2 * equalSide))),
      );
      return finiteOutputs({
        area: (base / 4) * Math.sqrt(4 * equalSide ** 2 - base ** 2),
        height,
        perimeter: 2 * equalSide + base,
        apexAngle,
        baseAngle: (180 - apexAngle) / 2,
      });
    },
  }),

  defineCalculator({
    id: "scalene_triangle_calculator",
    name: "Scalene Triangle Calculator",
    slug: "scalene-triangle",
    topic: "mathematics",
    description:
      "Solve a scalene triangle from three different sides: area, perimeter and all three angles.",
    keywords: [
      "scalene triangle",
      "all sides different",
      "triangle angles from sides",
    ],
    formula: {
      id: "geometry.scalene_triangle",
      expression: "A = √(s(s − a)(s − b)(s − c)); A = acos((b² + c² − a²)/2bc)",
      variables: "a, b, c = sides, s = semi-perimeter",
      assumptions: [
        UNIT_ASSUMPTION,
        "The sides must satisfy the triangle inequality and all three must differ.",
      ],
      source: "Law of cosines and Heron's formula",
    },
    fields: [
      { key: "a", label: "Side a (m)", kind: "number", default: 7, min: 0 },
      { key: "b", label: "Side b (m)", kind: "number", default: 8, min: 0 },
      { key: "c", label: "Side c (m)", kind: "number", default: 9, min: 0 },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      {
        key: "angleA",
        label: "Angle A (opposite a)",
        kind: "number",
        unit: "°",
      },
      {
        key: "angleB",
        label: "Angle B (opposite b)",
        kind: "number",
        unit: "°",
      },
      {
        key: "angleC",
        label: "Angle C (opposite c)",
        kind: "number",
        unit: "°",
      },
    ],
    example: { a: 7, b: 8, c: 9 },
    compute: (input) => {
      const { a, b, c } = triangleSides(input);
      if (a === b || b === c || a === c)
        throw new Error(
          "A scalene triangle needs three different side lengths.",
        );
      const { area } = heron(a, b, c);
      return finiteOutputs({
        area,
        perimeter: a + b + c,
        angleA: angleFromSides(a, b, c),
        angleB: angleFromSides(b, a, c),
        angleC: angleFromSides(c, a, b),
      });
    },
  }),

  defineCalculator({
    id: "herons_formula_calculator",
    name: "Heron's Formula Calculator",
    slug: "herons-formula",
    topic: "mathematics",
    description:
      "Apply Heron's formula to three sides, showing the semi-perimeter, area and inradius.",
    keywords: ["Heron's formula", "area from sides", "inradius"],
    formula: {
      id: "geometry.herons_formula",
      expression: "A = √(s(s − a)(s − b)(s − c)), s = (a + b + c)/2",
      variables: "a, b, c = side lengths, s = semi-perimeter",
      assumptions: [
        UNIT_ASSUMPTION,
        "The sides must satisfy the triangle inequality.",
      ],
      source: "Heron's formula",
    },
    fields: [
      { key: "a", label: "Side a (m)", kind: "number", default: 3, min: 0 },
      { key: "b", label: "Side b (m)", kind: "number", default: 4, min: 0 },
      { key: "c", label: "Side c (m)", kind: "number", default: 5, min: 0 },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      {
        key: "semiPerimeter",
        label: "Semi-perimeter",
        kind: "number",
        unit: "m",
      },
      { key: "inradius", label: "Inradius", kind: "number", unit: "m" },
      { key: "formula", label: "Substituted formula", kind: "text" },
    ],
    example: { a: 3, b: 4, c: 5 },
    compute: (input) => {
      const { a, b, c } = triangleSides(input);
      const { semiPerimeter, area } = heron(a, b, c);
      return finiteOutputs({
        area,
        semiPerimeter,
        inradius: area / semiPerimeter,
        formula: `s = (${a} + ${b} + ${c}) / 2 = ${formatNumber(semiPerimeter)}; A = √(s(s − a)(s − b)(s − c)) = ${formatNumber(area)}`,
      });
    },
  }),

  defineCalculator({
    id: "pythagorean_theorem_calculator",
    name: "Pythagorean Theorem Calculator",
    slug: "pythagorean-theorem",
    topic: "mathematics",
    description:
      "Find the hypotenuse of a right triangle from its two legs with a² + b² = c².",
    keywords: ["Pythagoras", "hypotenuse", "a² + b² = c²"],
    formula: {
      id: "geometry.pythagorean_theorem",
      expression: "c = √(a² + b²)",
      variables: "a, b = legs, c = hypotenuse",
      assumptions: [UNIT_ASSUMPTION],
      source: "Pythagorean theorem",
    },
    fields: [
      { key: "legA", label: "Leg a (m)", kind: "number", default: 3, min: 0 },
      { key: "legB", label: "Leg b (m)", kind: "number", default: 4, min: 0 },
    ],
    outputs: [
      { key: "hypotenuse", label: "Hypotenuse", kind: "number", unit: "m" },
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
    ],
    example: { legA: 3, legB: 4 },
    compute: (input) => {
      const a = positive(input, "legA", "Leg a");
      const b = positive(input, "legB", "Leg b");
      const c = Math.hypot(a, b);
      return finiteOutputs({
        hypotenuse: c,
        area: (a * b) / 2,
        perimeter: a + b + c,
      });
    },
  }),

  defineCalculator({
    id: "rectangle_area_calculator",
    name: "Rectangle Area Calculator",
    slug: "rectangle-area",
    topic: "mathematics",
    description:
      "Find a rectangle's area from its length and width, with perimeter and diagonal.",
    keywords: ["rectangle area", "length times width", "lw"],
    formula: {
      id: "geometry.rectangle_area",
      expression: "A = lw",
      variables: "l = length, w = width",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "length",
        label: "Length (m)",
        kind: "number",
        default: 8,
        min: 0,
      },
      { key: "width", label: "Width (m)", kind: "number", default: 5, min: 0 },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      { key: "diagonal", label: "Diagonal", kind: "number", unit: "m" },
    ],
    example: { length: 8, width: 5 },
    compute: (input) => {
      const length = positive(input, "length", "The length");
      const width = positive(input, "width", "The width");
      return finiteOutputs({
        area: length * width,
        perimeter: 2 * (length + width),
        diagonal: Math.hypot(length, width),
      });
    },
  }),

  defineCalculator({
    id: "rectangle_perimeter_calculator",
    name: "Rectangle Perimeter Calculator",
    slug: "rectangle-perimeter",
    topic: "mathematics",
    description:
      "Find a rectangle's perimeter from its length and width, with area and diagonal.",
    keywords: ["rectangle perimeter", "2(l + w)", "border length"],
    formula: {
      id: "geometry.rectangle_perimeter",
      expression: "P = 2(l + w)",
      variables: "l = length, w = width",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "length",
        label: "Length (m)",
        kind: "number",
        default: 8,
        min: 0,
      },
      { key: "width", label: "Width (m)", kind: "number", default: 5, min: 0 },
    ],
    outputs: [
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "diagonal", label: "Diagonal", kind: "number", unit: "m" },
    ],
    example: { length: 8, width: 5 },
    compute: (input) => {
      const length = positive(input, "length", "The length");
      const width = positive(input, "width", "The width");
      return finiteOutputs({
        perimeter: 2 * (length + width),
        area: length * width,
        diagonal: Math.hypot(length, width),
      });
    },
  }),

  defineCalculator({
    id: "square_area_calculator",
    name: "Square Area Calculator",
    slug: "square-area",
    topic: "mathematics",
    description:
      "Find a square's area from its side, with perimeter and diagonal.",
    keywords: ["square area", "s²", "side squared"],
    formula: {
      id: "geometry.square_area",
      expression: "A = s²",
      variables: "s = side",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      { key: "side", label: "Side (m)", kind: "number", default: 4, min: 0 },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      { key: "diagonal", label: "Diagonal", kind: "number", unit: "m" },
    ],
    example: { side: 4 },
    compute: (input) => {
      const side = positive(input, "side", "The side");
      return finiteOutputs({
        area: side ** 2,
        perimeter: 4 * side,
        diagonal: side * Math.SQRT2,
      });
    },
  }),

  defineCalculator({
    id: "square_diagonal_calculator",
    name: "Square Diagonal Calculator",
    slug: "square-diagonal",
    topic: "mathematics",
    description:
      "Find a square's diagonal from its side, with area and perimeter.",
    keywords: ["square diagonal", "s√2", "corner to corner"],
    formula: {
      id: "geometry.square_diagonal",
      expression: "d = s√2",
      variables: "s = side, d = diagonal",
      assumptions: [UNIT_ASSUMPTION],
      source: "Pythagorean theorem",
    },
    fields: [
      { key: "side", label: "Side (m)", kind: "number", default: 4, min: 0 },
    ],
    outputs: [
      { key: "diagonal", label: "Diagonal", kind: "number", unit: "m" },
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
    ],
    example: { side: 4 },
    compute: (input) => {
      const side = positive(input, "side", "The side");
      return finiteOutputs({
        diagonal: side * Math.SQRT2,
        area: side ** 2,
        perimeter: 4 * side,
      });
    },
  }),

  defineCalculator({
    id: "parallelogram_area_calculator",
    name: "Parallelogram Area Calculator",
    slug: "parallelogram-area",
    topic: "mathematics",
    description:
      "Find a parallelogram's area from its base and height, with perimeter and the angle between base and side.",
    keywords: ["parallelogram area", "base times height", "bh"],
    formula: {
      id: "geometry.parallelogram_area",
      expression: "A = bh; P = 2(b + s); sin α = h/s",
      variables:
        "b = base, h = height, s = adjacent side, α = angle between base and side",
      assumptions: [
        UNIT_ASSUMPTION,
        "The side must be at least as long as the height.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      { key: "base", label: "Base (m)", kind: "number", default: 8, min: 0 },
      {
        key: "height",
        label: "Height (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "side",
        label: "Adjacent side (m)",
        kind: "number",
        default: 6,
        min: 0,
      },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      {
        key: "angle",
        label: "Angle between base and side",
        kind: "number",
        unit: "°",
      },
    ],
    example: { base: 8, height: 5, side: 6 },
    compute: (input) => {
      const base = positive(input, "base", "The base");
      const height = positive(input, "height", "The height");
      const side = positive(input, "side", "The adjacent side");
      if (side < height)
        throw new Error(
          "The adjacent side must be at least as long as the height.",
        );
      return finiteOutputs({
        area: base * height,
        perimeter: 2 * (base + side),
        angle: radiansToDegrees(Math.asin(Math.min(1, height / side))),
      });
    },
  }),

  defineCalculator({
    id: "rhombus_area_calculator",
    name: "Rhombus Area Calculator",
    slug: "rhombus-area",
    topic: "mathematics",
    description:
      "Find a rhombus's area from its two diagonals, with its side length and perimeter.",
    keywords: ["rhombus area", "diagonals", "d1 d2 / 2"],
    formula: {
      id: "geometry.rhombus_area",
      expression: "A = ½d₁d₂; side = ½√(d₁² + d₂²)",
      variables: "d₁, d₂ = diagonals",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "diagonal1",
        label: "Diagonal 1 (m)",
        kind: "number",
        default: 8,
        min: 0,
      },
      {
        key: "diagonal2",
        label: "Diagonal 2 (m)",
        kind: "number",
        default: 6,
        min: 0,
      },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "side", label: "Side", kind: "number", unit: "m" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
    ],
    example: { diagonal1: 8, diagonal2: 6 },
    compute: (input) => {
      const diagonal1 = positive(input, "diagonal1", "Diagonal 1");
      const diagonal2 = positive(input, "diagonal2", "Diagonal 2");
      const side = 0.5 * Math.hypot(diagonal1, diagonal2);
      return finiteOutputs({
        area: (diagonal1 * diagonal2) / 2,
        side,
        perimeter: 4 * side,
      });
    },
  }),

  defineCalculator({
    id: "trapezoid_area_calculator",
    name: "Trapezoid Area Calculator",
    slug: "trapezoid-area",
    topic: "mathematics",
    description:
      "Find a trapezoid's area and median from its two parallel bases and height.",
    keywords: ["trapezoid area", "trapezium", "average base times height"],
    formula: {
      id: "geometry.trapezoid_area",
      expression: "A = ½(b₁ + b₂)h; median = ½(b₁ + b₂)",
      variables: "b₁, b₂ = parallel bases, h = height",
      assumptions: [
        UNIT_ASSUMPTION,
        "Leg lengths are not determined by the bases and height alone.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "baseA",
        label: "Parallel base 1 (m)",
        kind: "number",
        default: 8,
        min: 0,
      },
      {
        key: "baseB",
        label: "Parallel base 2 (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "height",
        label: "Height (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "median", label: "Median", kind: "number", unit: "m" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { baseA: 8, baseB: 5, height: 4 },
    compute: (input) => {
      const baseA = positive(input, "baseA", "Base 1");
      const baseB = positive(input, "baseB", "Base 2");
      const height = positive(input, "height", "The height");
      return finiteOutputs({
        area: ((baseA + baseB) / 2) * height,
        median: (baseA + baseB) / 2,
        note: "The leg lengths are not determined by the two bases and the height alone.",
      });
    },
  }),

  defineCalculator({
    id: "kite_area_calculator",
    name: "Kite Area Calculator",
    slug: "kite-area",
    topic: "mathematics",
    description: "Find a kite's area from its two perpendicular diagonals.",
    keywords: ["kite area", "perpendicular diagonals", "d1 d2 / 2"],
    formula: {
      id: "geometry.kite_area",
      expression: "A = ½d₁d₂",
      variables: "d₁, d₂ = diagonals",
      assumptions: [
        UNIT_ASSUMPTION,
        "The diagonals of a kite are perpendicular.",
        "Side lengths are not determined by the two diagonals alone.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "diagonal1",
        label: "Diagonal 1 (m)",
        kind: "number",
        default: 8,
        min: 0,
      },
      {
        key: "diagonal2",
        label: "Diagonal 2 (m)",
        kind: "number",
        default: 6,
        min: 0,
      },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { diagonal1: 8, diagonal2: 6 },
    compute: (input) => {
      const diagonal1 = positive(input, "diagonal1", "Diagonal 1");
      const diagonal2 = positive(input, "diagonal2", "Diagonal 2");
      return finiteOutputs({
        area: (diagonal1 * diagonal2) / 2,
        note: "Side lengths need the split of one diagonal, which two diagonals alone do not give.",
      });
    },
  }),

  defineCalculator({
    id: "regular_polygon_calculator",
    name: "Regular Polygon Calculator",
    slug: "regular-polygon",
    topic: "mathematics",
    description:
      "From the number of sides and side length get a regular polygon's area, perimeter, apothem and circumradius.",
    keywords: ["regular polygon", "apothem", "circumradius"],
    formula: {
      id: "geometry.regular_polygon",
      expression:
        "A = n s²/(4 tan(π/n)); apothem = s/(2 tan(π/n)); R = s/(2 sin(π/n))",
      variables: "n = number of sides, s = side length, R = circumradius",
      assumptions: [
        UNIT_ASSUMPTION,
        "3 ≤ n ≤ 100 and the polygon is regular (equilateral and equiangular).",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "sides",
        label: "Number of sides",
        kind: "number",
        default: 6,
        step: 1,
        min: 3,
        max: 100,
      },
      {
        key: "sideLength",
        label: "Side length (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
    ],
    outputs: [
      { key: "area", label: "Area", kind: "number", unit: "m²" },
      { key: "perimeter", label: "Perimeter", kind: "number", unit: "m" },
      { key: "apothem", label: "Apothem", kind: "number", unit: "m" },
      { key: "circumradius", label: "Circumradius", kind: "number", unit: "m" },
    ],
    example: { sides: 6, sideLength: 5 },
    compute: (input) => {
      const sides = polygonSideCount(input);
      const sideLength = positive(input, "sideLength", "The side length");
      const apothem = sideLength / (2 * Math.tan(Math.PI / sides));
      return finiteOutputs({
        area: (sides * sideLength * apothem) / 2,
        perimeter: sides * sideLength,
        apothem,
        circumradius: sideLength / (2 * Math.sin(Math.PI / sides)),
      });
    },
  }),

  defineCalculator({
    id: "polygon_interior_angle_calculator",
    name: "Polygon Interior Angle Calculator",
    slug: "polygon-interior-angle",
    topic: "mathematics",
    description:
      "For a regular polygon with n sides, find each interior and exterior angle, the angle sum and the diagonal count.",
    keywords: ["interior angle", "exterior angle", "polygon angle sum"],
    formula: {
      id: "geometry.polygon_interior_angle",
      expression:
        "interior = (n − 2)180°/n; exterior = 360°/n; sum = (n − 2)180°",
      variables: "n = number of sides",
      assumptions: ["3 ≤ n ≤ 100 and the polygon is regular."],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "sides",
        label: "Number of sides",
        kind: "number",
        default: 6,
        step: 1,
        min: 3,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "interiorAngle",
        label: "Interior angle",
        kind: "number",
        unit: "°",
      },
      {
        key: "exteriorAngle",
        label: "Exterior angle",
        kind: "number",
        unit: "°",
      },
      {
        key: "angleSum",
        label: "Sum of interior angles",
        kind: "number",
        unit: "°",
      },
      { key: "diagonals", label: "Diagonals", kind: "integer" },
    ],
    example: { sides: 6 },
    compute: (input) => {
      const sides = polygonSideCount(input);
      return finiteOutputs({
        interiorAngle: ((sides - 2) * 180) / sides,
        exteriorAngle: 360 / sides,
        angleSum: (sides - 2) * 180,
        diagonals: (sides * (sides - 3)) / 2,
      });
    },
  }),

  defineCalculator({
    id: "cube_volume_calculator",
    name: "Cube Volume Calculator",
    slug: "cube-volume",
    topic: "mathematics",
    description:
      "Find a cube's volume from its side, with surface area and space diagonal.",
    keywords: ["cube volume", "s³", "edge cubed"],
    formula: {
      id: "geometry.cube_volume",
      expression: "V = s³",
      variables: "s = side",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      { key: "side", label: "Side (m)", kind: "number", default: 3, min: 0 },
    ],
    outputs: [
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      { key: "surfaceArea", label: "Surface area", kind: "number", unit: "m²" },
      {
        key: "spaceDiagonal",
        label: "Space diagonal",
        kind: "number",
        unit: "m",
      },
    ],
    example: { side: 3 },
    compute: (input) => {
      const side = positive(input, "side", "The side");
      return finiteOutputs({
        volume: side ** 3,
        surfaceArea: 6 * side ** 2,
        spaceDiagonal: side * Math.sqrt(3),
      });
    },
  }),

  defineCalculator({
    id: "cube_surface_area_calculator",
    name: "Cube Surface Area Calculator",
    slug: "cube-surface-area",
    topic: "mathematics",
    description:
      "Find a cube's surface area from its side, with volume and face diagonal.",
    keywords: ["cube surface area", "6s²", "six faces"],
    formula: {
      id: "geometry.cube_surface_area",
      expression: "A = 6s²",
      variables: "s = side",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      { key: "side", label: "Side (m)", kind: "number", default: 3, min: 0 },
    ],
    outputs: [
      { key: "surfaceArea", label: "Surface area", kind: "number", unit: "m²" },
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      {
        key: "faceDiagonal",
        label: "Face diagonal",
        kind: "number",
        unit: "m",
      },
    ],
    example: { side: 3 },
    compute: (input) => {
      const side = positive(input, "side", "The side");
      return finiteOutputs({
        surfaceArea: 6 * side ** 2,
        volume: side ** 3,
        faceDiagonal: side * Math.SQRT2,
      });
    },
  }),

  defineCalculator({
    id: "rectangular_prism_calculator",
    name: "Rectangular Prism Calculator",
    slug: "rectangular-prism",
    topic: "mathematics",
    description:
      "From a box's length, width and height get its volume, surface area, lateral area and space diagonal.",
    keywords: ["rectangular prism", "box volume", "cuboid"],
    formula: {
      id: "geometry.rectangular_prism",
      expression: "V = lwh; A = 2(lw + lh + wh); d = √(l² + w² + h²)",
      variables: "l = length, w = width, h = height, d = space diagonal",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "length",
        label: "Length (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
      { key: "width", label: "Width (m)", kind: "number", default: 3, min: 0 },
      {
        key: "height",
        label: "Height (m)",
        kind: "number",
        default: 2,
        min: 0,
      },
    ],
    outputs: [
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      { key: "surfaceArea", label: "Surface area", kind: "number", unit: "m²" },
      { key: "lateralArea", label: "Lateral area", kind: "number", unit: "m²" },
      {
        key: "spaceDiagonal",
        label: "Space diagonal",
        kind: "number",
        unit: "m",
      },
    ],
    example: { length: 4, width: 3, height: 2 },
    compute: (input) => {
      const length = positive(input, "length", "The length");
      const width = positive(input, "width", "The width");
      const height = positive(input, "height", "The height");
      return finiteOutputs({
        volume: length * width * height,
        surfaceArea: 2 * (length * width + length * height + width * height),
        lateralArea: 2 * height * (length + width),
        spaceDiagonal: Math.sqrt(length ** 2 + width ** 2 + height ** 2),
      });
    },
  }),

  defineCalculator({
    id: "sphere_volume_calculator",
    name: "Sphere Volume Calculator",
    slug: "sphere-volume",
    topic: "mathematics",
    description:
      "Find a sphere's volume from its radius, with surface area and diameter.",
    keywords: ["sphere volume", "4/3 πr³", "ball volume"],
    formula: {
      id: "geometry.sphere_volume",
      expression: "V = 4/3 πr³",
      variables: "r = radius",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
    ],
    outputs: [
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      { key: "surfaceArea", label: "Surface area", kind: "number", unit: "m²" },
      { key: "diameter", label: "Diameter", kind: "number", unit: "m" },
    ],
    example: { radius: 3 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      return finiteOutputs({
        volume: (4 / 3) * Math.PI * radius ** 3,
        surfaceArea: 4 * Math.PI * radius ** 2,
        diameter: 2 * radius,
      });
    },
  }),

  defineCalculator({
    id: "sphere_surface_area_calculator",
    name: "Sphere Surface Area Calculator",
    slug: "sphere-surface-area",
    topic: "mathematics",
    description:
      "Find a sphere's surface area from its radius, with volume and diameter.",
    keywords: ["sphere surface area", "4πr²", "ball surface"],
    formula: {
      id: "geometry.sphere_surface_area",
      expression: "A = 4πr²",
      variables: "r = radius",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
    ],
    outputs: [
      { key: "surfaceArea", label: "Surface area", kind: "number", unit: "m²" },
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      { key: "diameter", label: "Diameter", kind: "number", unit: "m" },
    ],
    example: { radius: 3 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      return finiteOutputs({
        surfaceArea: 4 * Math.PI * radius ** 2,
        volume: (4 / 3) * Math.PI * radius ** 3,
        diameter: 2 * radius,
      });
    },
  }),

  defineCalculator({
    id: "hemisphere_calculator",
    name: "Hemisphere Calculator",
    slug: "hemisphere",
    topic: "mathematics",
    description:
      "From a hemisphere's radius get its curved surface, total surface (including the base) and volume.",
    keywords: ["hemisphere", "half sphere", "curved surface"],
    formula: {
      id: "geometry.hemisphere",
      expression: "curved = 2πr²; total = 3πr²; V = 2/3 πr³",
      variables: "r = radius",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "curvedSurface",
        label: "Curved surface",
        kind: "number",
        unit: "m²",
      },
      {
        key: "totalSurface",
        label: "Total surface",
        kind: "number",
        unit: "m²",
      },
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
    ],
    example: { radius: 3 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      return finiteOutputs({
        curvedSurface: 2 * Math.PI * radius ** 2,
        totalSurface: 3 * Math.PI * radius ** 2,
        volume: (2 / 3) * Math.PI * radius ** 3,
      });
    },
  }),

  defineCalculator({
    id: "cylinder_volume_calculator",
    name: "Cylinder Volume Calculator",
    slug: "cylinder-volume",
    topic: "mathematics",
    description:
      "Find a cylinder's volume from its radius and height, with lateral surface and base area.",
    keywords: ["cylinder volume", "πr²h", "tube volume"],
    formula: {
      id: "geometry.cylinder_volume",
      expression: "V = πr²h",
      variables: "r = radius, h = height",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "height",
        label: "Height (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
    ],
    outputs: [
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      {
        key: "lateralSurface",
        label: "Lateral surface",
        kind: "number",
        unit: "m²",
      },
      { key: "baseArea", label: "Base area", kind: "number", unit: "m²" },
    ],
    example: { radius: 3, height: 5 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      const height = positive(input, "height", "The height");
      return finiteOutputs({
        volume: Math.PI * radius ** 2 * height,
        lateralSurface: TAU * radius * height,
        baseArea: Math.PI * radius ** 2,
      });
    },
  }),

  defineCalculator({
    id: "cylinder_surface_area_calculator",
    name: "Cylinder Surface Area Calculator",
    slug: "cylinder-surface-area",
    topic: "mathematics",
    description:
      "Find a cylinder's total surface area from its radius and height, with lateral surface and volume.",
    keywords: ["cylinder surface area", "2πr(r + h)", "lateral surface"],
    formula: {
      id: "geometry.cylinder_surface_area",
      expression: "A = 2πr(r + h)",
      variables: "r = radius, h = height",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "height",
        label: "Height (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "totalSurface",
        label: "Total surface",
        kind: "number",
        unit: "m²",
      },
      {
        key: "lateralSurface",
        label: "Lateral surface",
        kind: "number",
        unit: "m²",
      },
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
    ],
    example: { radius: 3, height: 5 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      const height = positive(input, "height", "The height");
      return finiteOutputs({
        totalSurface: TAU * radius * (radius + height),
        lateralSurface: TAU * radius * height,
        volume: Math.PI * radius ** 2 * height,
      });
    },
  }),

  defineCalculator({
    id: "cone_volume_calculator",
    name: "Cone Volume Calculator",
    slug: "cone-volume",
    topic: "mathematics",
    description:
      "Find a cone's volume from its radius and height, with its slant height and base area.",
    keywords: ["cone volume", "1/3 πr²h", "cone"],
    formula: {
      id: "geometry.cone_volume",
      expression: "V = ⅓πr²h; l = √(r² + h²)",
      variables: "r = radius, h = height, l = slant height",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "height",
        label: "Height (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
    ],
    outputs: [
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      { key: "slantHeight", label: "Slant height", kind: "number", unit: "m" },
      { key: "baseArea", label: "Base area", kind: "number", unit: "m²" },
    ],
    example: { radius: 3, height: 4 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      const height = positive(input, "height", "The height");
      return finiteOutputs({
        volume: (Math.PI * radius ** 2 * height) / 3,
        slantHeight: Math.hypot(radius, height),
        baseArea: Math.PI * radius ** 2,
      });
    },
  }),

  defineCalculator({
    id: "cone_surface_area_calculator",
    name: "Cone Surface Area Calculator",
    slug: "cone-surface-area",
    topic: "mathematics",
    description:
      "Find a cone's total surface area from its radius and height, with lateral surface and volume.",
    keywords: ["cone surface area", "πr(r + l)", "lateral surface"],
    formula: {
      id: "geometry.cone_surface_area",
      expression: "A = πr(r + l); l = √(r² + h²)",
      variables: "r = radius, h = height, l = slant height",
      assumptions: [UNIT_ASSUMPTION],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "height",
        label: "Height (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "totalSurface",
        label: "Total surface",
        kind: "number",
        unit: "m²",
      },
      {
        key: "lateralSurface",
        label: "Lateral surface",
        kind: "number",
        unit: "m²",
      },
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
    ],
    example: { radius: 3, height: 4 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      const height = positive(input, "height", "The height");
      const slantHeight = Math.hypot(radius, height);
      return finiteOutputs({
        totalSurface: Math.PI * radius * (radius + slantHeight),
        lateralSurface: Math.PI * radius * slantHeight,
        volume: (Math.PI * radius ** 2 * height) / 3,
      });
    },
  }),

  defineCalculator({
    id: "pyramid_volume_calculator",
    name: "Pyramid Volume Calculator",
    slug: "pyramid-volume",
    topic: "mathematics",
    description:
      "Find a square-base pyramid's volume from its base side and height, with slant height and surface areas.",
    keywords: [
      "pyramid volume",
      "square pyramid",
      "1/3 base area times height",
    ],
    formula: {
      id: "geometry.pyramid_volume",
      expression: "V = ⅓s²h; l = √(h² + (s/2)²); lateral = 2sl",
      variables: "s = base side, h = height, l = slant height",
      assumptions: [
        UNIT_ASSUMPTION,
        "The base is a square and the apex is above its centre.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "baseSide",
        label: "Base side (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
      {
        key: "height",
        label: "Height (m)",
        kind: "number",
        default: 6,
        min: 0,
      },
    ],
    outputs: [
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      { key: "slantHeight", label: "Slant height", kind: "number", unit: "m" },
      {
        key: "lateralSurface",
        label: "Lateral surface",
        kind: "number",
        unit: "m²",
      },
      {
        key: "totalSurface",
        label: "Total surface",
        kind: "number",
        unit: "m²",
      },
    ],
    example: { baseSide: 4, height: 6 },
    compute: (input) => {
      const baseSide = positive(input, "baseSide", "The base side");
      const height = positive(input, "height", "The height");
      const slantHeight = Math.hypot(height, baseSide / 2);
      const baseArea = baseSide ** 2;
      const lateralSurface = 2 * baseSide * slantHeight;
      return finiteOutputs({
        volume: (baseArea * height) / 3,
        slantHeight,
        lateralSurface,
        totalSurface: baseArea + lateralSurface,
      });
    },
  }),

  defineCalculator({
    id: "frustum_volume_calculator",
    name: "Frustum Volume Calculator",
    slug: "frustum-volume",
    topic: "mathematics",
    description:
      "Find a conical frustum's volume from its two radii and height, with slant height and surface areas.",
    keywords: ["frustum volume", "truncated cone", "bucket volume"],
    formula: {
      id: "geometry.frustum_volume",
      expression: "V = πh/3 (r₁² + r₁r₂ + r₂²); l = √(h² + (r₁ − r₂)²)",
      variables: "r₁, r₂ = base radii, h = height, l = slant height",
      assumptions: [
        UNIT_ASSUMPTION,
        "Both radii are positive; equal radii give a cylinder.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius1",
        label: "Bottom radius (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "radius2",
        label: "Top radius (m)",
        kind: "number",
        default: 3,
        min: 0,
      },
      {
        key: "height",
        label: "Height (m)",
        kind: "number",
        default: 4,
        min: 0,
      },
    ],
    outputs: [
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      { key: "slantHeight", label: "Slant height", kind: "number", unit: "m" },
      {
        key: "lateralSurface",
        label: "Lateral surface",
        kind: "number",
        unit: "m²",
      },
      {
        key: "totalSurface",
        label: "Total surface",
        kind: "number",
        unit: "m²",
      },
    ],
    example: { radius1: 5, radius2: 3, height: 4 },
    compute: (input) => {
      const radius1 = positive(input, "radius1", "The bottom radius");
      const radius2 = positive(input, "radius2", "The top radius");
      const height = positive(input, "height", "The height");
      const slantHeight = Math.hypot(height, radius1 - radius2);
      const lateralSurface = Math.PI * (radius1 + radius2) * slantHeight;
      return finiteOutputs({
        volume:
          ((Math.PI * height) / 3) *
          (radius1 ** 2 + radius1 * radius2 + radius2 ** 2),
        slantHeight,
        lateralSurface,
        totalSurface:
          lateralSurface + Math.PI * radius1 ** 2 + Math.PI * radius2 ** 2,
      });
    },
  }),

  defineCalculator({
    id: "torus_volume_calculator",
    name: "Torus Volume Calculator",
    slug: "torus-volume",
    topic: "mathematics",
    description:
      "Find a ring torus's volume from its major and minor radii, with its surface area.",
    keywords: ["torus volume", "donut volume", "ring torus"],
    formula: {
      id: "geometry.torus_volume",
      expression: "V = 2π²Rr²; A = 4π²Rr",
      variables: "R = major radius, r = minor radius",
      assumptions: [
        UNIT_ASSUMPTION,
        "Ring torus with major radius R greater than minor radius r.",
      ],
      source: "Pappus's centroid theorems",
    },
    fields: [
      {
        key: "majorRadius",
        label: "Major radius R (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "minorRadius",
        label: "Minor radius r (m)",
        kind: "number",
        default: 2,
        min: 0,
      },
    ],
    outputs: [
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      { key: "surfaceArea", label: "Surface area", kind: "number", unit: "m²" },
    ],
    example: { majorRadius: 5, minorRadius: 2 },
    compute: (input) => {
      const major = positive(input, "majorRadius", "The major radius");
      const minor = positive(input, "minorRadius", "The minor radius");
      if (minor >= major)
        throw new Error(
          "The minor radius must be smaller than the major radius for a ring torus.",
        );
      return finiteOutputs({
        volume: 2 * Math.PI ** 2 * major * minor ** 2,
        surfaceArea: 4 * Math.PI ** 2 * major * minor,
      });
    },
  }),

  defineCalculator({
    id: "capsule_volume_calculator",
    name: "Capsule Volume Calculator",
    slug: "capsule-volume",
    topic: "mathematics",
    description:
      "Find a capsule's volume from its radius and cylindrical height, with surface area and total length.",
    keywords: [
      "capsule volume",
      "cylinder with hemispherical ends",
      "pill shape",
    ],
    formula: {
      id: "geometry.capsule_volume",
      expression: "V = πr²h + 4/3 πr³; A = 2πrh + 4πr²",
      variables: "r = radius, h = cylindrical height",
      assumptions: [
        UNIT_ASSUMPTION,
        "The capsule is a cylinder capped by two hemispheres; h = 0 gives a sphere.",
      ],
      source: "Standard geometry formulas",
    },
    fields: [
      {
        key: "radius",
        label: "Radius (m)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "cylinderHeight",
        label: "Cylinder height (m)",
        kind: "number",
        default: 5,
        min: 0,
      },
    ],
    outputs: [
      { key: "volume", label: "Volume", kind: "number", unit: "m³" },
      { key: "surfaceArea", label: "Surface area", kind: "number", unit: "m²" },
      { key: "totalLength", label: "Total length", kind: "number", unit: "m" },
    ],
    example: { radius: 2, cylinderHeight: 5 },
    compute: (input) => {
      const radius = positive(input, "radius", "The radius");
      const cylinderHeight = assertNonNegative(
        n(input, "cylinderHeight"),
        "The cylinder height",
      );
      return finiteOutputs({
        volume:
          Math.PI * radius ** 2 * cylinderHeight +
          (4 / 3) * Math.PI * radius ** 3,
        surfaceArea: TAU * radius * cylinderHeight + 4 * Math.PI * radius ** 2,
        totalLength: cylinderHeight + 2 * radius,
      });
    },
  }),
];
