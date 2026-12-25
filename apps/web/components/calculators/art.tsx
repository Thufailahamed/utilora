// Figures drawn to scale from the example results of the calculators.
import { FinanceArt } from "@/components/finance/art";
import { exampleData } from "@/lib/finance/examples";

const W = 320;
const H = 150;
type Point = [number, number];

const data = (id: string) => {
  const example = exampleData(id);
  return { ...example?.input, ...example?.output } as Record<string, number>;
};
const steps = (count: number) =>
  Array.from({ length: count + 1 }, (_, i) => i / count);
const path = (points: Point[]) =>
  points
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join("");

/** A curve over its own ground line, at y = `base`. */
function Curve({ points, base = H - 4 }: { points: Point[]; base?: number }) {
  const first = points[0]!;
  const last = points.at(-1)!;
  return (
    <>
      <path
        className="fa-fill"
        d={`${path(points)}L${last[0]} ${base}L${first[0]} ${base}Z`}
      />
      <path className="fa-line" d={path(points)} />
    </>
  );
}

/** The parabola of the quadratic example, with its two roots marked. */
function Parabola() {
  const { a, b, c, vertexX } = data("quadratic_equation_solver");
  const roots = exampleData("quadratic_equation_solver")?.output
    .roots as number[];
  const reach = 2.1;
  const f = (x: number) => a! * x * x + b! * x + c!;
  const top = f(vertexX! + reach);
  const low = f(vertexX!) - 0.5;
  const px = (x: number) => ((x - vertexX! + reach) / (2 * reach)) * W;
  const py = (y: number) => H - ((y - low) / (top - low)) * H;
  const points = steps(48).map((t): Point => {
    const x = vertexX! - reach + t * 2 * reach;
    return [px(x), py(f(x))];
  });
  return (
    <>
      <path className="fa-zero" d={`M0 ${py(0)}H${W}`} />
      <Curve points={points} base={py(0)} />
      {roots.map((x) => (
        <circle key={x} className="fa-dot" cx={px(x)} cy={py(0)} r={7} />
      ))}
    </>
  );
}

/** The throw of the projectile example: 45° up, then back to the ground. */
function Throw() {
  const { range, maxHeight } = data("projectile_motion_calculator");
  const scale = (W - 20) / range!;
  const points = steps(48).map((t): Point => [
    10 + t * range! * scale,
    H - 12 - 4 * t * (1 - t) * maxHeight! * scale,
  ]);
  const [x, y] = points[24]!;
  return (
    <>
      <Curve points={points} base={H - 12} />
      <path className="fa-zero" d={`M${x} ${y}V${H - 12}M0 ${H - 12}H${W}`} />
      <circle className="fa-dot" cx={x} cy={y} r={8} />
    </>
  );
}

/** A capacitor filling up over five time constants. */
function Charge() {
  const { timeConstantSeconds: tau, chargeTo99PercentSeconds: end } = data(
    "rc_time_constant_calculator",
  );
  const y = (t: number) => H - 4 - (1 - Math.exp(-t / tau!)) * (H - 24);
  return (
    <>
      <path className="fa-zero" d={`M0 20H${W}`} />
      <Curve points={steps(48).map((t): Point => [t * W, y(t * end!)])} />
      {[1, 2, 3, 4].map((n) => (
        <circle
          key={n}
          className="fa-dot"
          cx={((n * tau!) / end!) * W}
          cy={y(n * tau!)}
          r={6}
        />
      ))}
    </>
  );
}

/** The roof of the pitch example, both sides. */
function Roof() {
  const { riseM, runM } = data("roof_pitch_calculator");
  const half = W / 2 - 8;
  const top = H - 34 - (riseM! / runM!) * half;
  const base = H - 34;
  return (
    <>
      <path
        className="fa-fill"
        d={`M8 ${base}L${W / 2} ${top}L${W - 8} ${base}Z`}
      />
      <path className="fa-fill fa-wall" d={`M34 ${base}H${W - 34}V${H}H34Z`} />
      <path
        className="fa-zero"
        d={`M${W / 2} ${top}V${base}M${W / 4 + 4} ${(top + base) / 2}L${W / 2} ${base}L${W * 0.75 - 4} ${(top + base) / 2}`}
      />
      <path
        className="fa-line"
        d={`M8 ${base}L${W / 2} ${top}L${W - 8} ${base}Z`}
      />
    </>
  );
}

/** Chance of every number of successes; the one asked about stands out. */
function Chances() {
  const { trials, successes, p } = data("binomial_distribution_calculator");
  const chance = (k: number) => {
    let ways = 1;
    for (let i = 1; i <= k; i++) ways = (ways * (trials! - k + i)) / i;
    return ways * p! ** k * (1 - p!) ** (trials! - k);
  };
  const all = steps(trials!).map((_, k) => chance(k));
  const most = Math.max(...all);
  const wide = W / all.length;
  return all.map((v, k) => (
    <rect
      key={k}
      className="fa-part"
      x={k * wide + 2.5}
      y={H - (v / most) * (H - 8)}
      width={wide - 5}
      height={(v / most) * (H - 8)}
      rx={6}
      style={{ opacity: k === successes ? 1 : 0.35 }}
    />
  ));
}

/** The share asked for in the percentage example. */
function Share() {
  const { a } = data("percentage_calculator");
  return [1, a! / 100].map((part, i) => (
    <circle
      key={i}
      className="fa-ring"
      cx={W / 2}
      cy={H / 2}
      r={54}
      pathLength={1}
      strokeDasharray={`${part} 1`}
      style={{ opacity: i ? 1 : 0.22 }}
    />
  ));
}

/** Speed over the road: steady while the driver reacts, then braking. */
function Stop() {
  const { reactionDistanceM: react, brakingDistanceM: brake } = data(
    "vehicle_stopping_distance_estimator",
  );
  const scale = W / (react! + brake!);
  const top = 26;
  return (
    <>
      <Curve
        points={[
          [0, top],
          ...steps(48).map((t): Point => [
            (react! + t * brake!) * scale,
            H - 4 - Math.sqrt(1 - t) * (H - 4 - top),
          ]),
        ]}
      />
      <path className="fa-zero" d={`M${react! * scale} ${top}V${H}`} />
    </>
  );
}

/** The staircase of the example, riser for riser. */
function Stairs() {
  const { riserCount } = data("stair_geometry_calculator");
  const wide = W / riserCount!;
  const high = (H - 10) / riserCount!;
  let d = `M0 ${H}`;
  for (let i = 0; i < riserCount!; i++) d += `v${-high}h${wide}`;
  return (
    <>
      <path className="fa-fill" d={`${d}V${H}Z`} />
      <path className="fa-line" d={d} />
    </>
  );
}

/** Grade now, grade wanted and the final that joins them. */
function Exam() {
  const { currentGrade, targetGrade, requiredScore } = data(
    "final_exam_grade_calculator",
  );
  return [currentGrade!, targetGrade!, requiredScore!].map((v, i) => (
    <rect
      key={i}
      className="fa-part"
      x={(i * W) / 3 + 4}
      y={H - (v / 100) * H}
      width={W / 3 - 8}
      height={(v / 100) * H + 20}
      rx={12}
      style={{ opacity: i === 2 ? 0.9 : 0.3 }}
    />
  ));
}

/** The normal curve with the asked range filled. */
function Bell() {
  const { lower, upper } = data("normal_distribution_calculator");
  const x = (z: number) => ((z + 3.2) / 6.4) * W;
  const y = (z: number) => H - 4 - Math.exp(-(z * z) / 2) * (H - 18);
  const curve = (from: number, to: number) =>
    steps(60).map((t): Point => {
      const z = from + t * (to - from);
      return [x(z), y(z)];
    });
  const inside = curve(lower!, upper!);
  return (
    <>
      <path
        className="fa-fill fa-inside"
        d={`${path(inside)}V${H}H${x(lower!)}Z`}
      />
      <Curve points={curve(-3.2, 3.2)} />
    </>
  );
}

/** Drawing, the calculator it shows, and whether it may stretch. */
const DRAWINGS: Record<
  string,
  { Figure: () => React.ReactNode; id: string; keep?: boolean }
> = {
  mathematics: {
    Figure: Parabola,
    id: "quadratic_equation_solver",
    keep: true,
  },
  science: { Figure: Throw, id: "projectile_motion_calculator", keep: true },
  engineering: {
    Figure: Charge,
    id: "rc_time_constant_calculator",
    keep: true,
  },
  construction: { Figure: Roof, id: "roof_pitch_calculator", keep: true },
  statistics: { Figure: Chances, id: "binomial_distribution_calculator" },
  everyday: { Figure: Share, id: "percentage_calculator", keep: true },
  stopping: { Figure: Stop, id: "vehicle_stopping_distance_estimator" },
  stairs: { Figure: Stairs, id: "stair_geometry_calculator" },
  exam: { Figure: Exam, id: "final_exam_grade_calculator" },
  bell: { Figure: Bell, id: "normal_distribution_calculator" },
};
export const calculatorExample = (of: string) => DRAWINGS[of]?.id;

export function CalculatorArt({ of }: { of: string }) {
  if (of === "finance") return <FinanceArt of="investing" />;
  const drawing = DRAWINGS[of];
  if (!drawing) return null;
  const { Figure, keep } = drawing;
  return (
    <svg
      className="fa"
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      preserveAspectRatio={keep ? "xMidYMax meet" : "none"}
    >
      <Figure />
    </svg>
  );
}
