// What the calculator on the Calculators home does with its keys. All results
// come from the parser of the shared engine; nothing is evaluated as code.
export type Engine = Pick<
  typeof import("@utilora/calculator-engine"),
  "evaluateExpression"
>;
export type Angle = "degrees" | "radians";

/** From what the keys write to what the engine reads. */
const plain = (text: string) =>
  text
    .replaceAll("×", "*")
    .replaceAll("÷", "/")
    .replaceAll("−", "-")
    .replaceAll("√", "sqrt")
    .replaceAll("π", "pi")
    // 2x, 3(4), 2π: a missing times sign between two values.
    .replace(/(\d|\)|\bpi|\bx)\s*(?=\(|pi\b|sqrt|sin|cos|tan|x\b)/g, "$1*")
    // A square root of a bare number, as in √16.
    .replace(/sqrt\s*(\d+\.?\d*)/g, "sqrt($1)");

export type Answer = { value?: string; error?: string };

export function work(engine: Engine, text: string, angle: Angle): Answer {
  if (!text.trim()) return {};
  try {
    const { value } = engine.evaluateExpression(plain(text), {
      angleMode: angle,
    });
    const tidy = Number(value.toPrecision(12));
    const size = Math.abs(tidy);
    return {
      value:
        size !== 0 && (size >= 1e12 || size < 1e-6)
          ? String(Number(tidy.toPrecision(8)))
          : tidy
              .toLocaleString("en-US", { maximumFractionDigits: 10 })
              .replace("-", "−"),
    };
  } catch (cause) {
    return { error: cause instanceof Error ? cause.message : "Check the sum." };
  }
}

export const STEPS = 200;
export type Graph = {
  /** One value per step over the range; null where there is none. */
  points: (number | null)[];
  low: number;
  high: number;
  error?: string;
};

/** Values of a formula in x from -reach to +reach. */
export function plot(engine: Engine, text: string, reach: number): Graph {
  const formula = plain(text);
  let error = "";
  const points = Array.from({ length: STEPS + 1 }, (_, i) => {
    const x = Number(((i / STEPS) * 2 * reach - reach).toFixed(6));
    try {
      return engine.evaluateExpression(formula, { variables: { x } }).value;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Check the formula.";
      return null;
    }
  });
  const known = points
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  if (known.length === 0)
    return { points, low: -1, high: 1, error: error || "Nothing to draw." };
  // Steep ends would flatten the rest, so the view leaves out the extremes.
  const at = (part: number) => known[Math.round(part * (known.length - 1))]!;
  const low = Math.min(0, at(0.06));
  const high = Math.max(0, at(0.94));
  const air = (high - low || 2) * 0.14;
  return { points, low: low - air, high: high + air };
}
