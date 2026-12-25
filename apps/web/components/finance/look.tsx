import Link from "next/link";
import { PointerLight } from "@/components/home/pointer-light";
import { CalculatorArt } from "@/components/calculators/art";
import { FinanceArt } from "./art";
import { tone } from "./rows";

/** Pointer light, tilt and the glow behind the heading, for Finance pages. */
export const FinanceLight = () => (
  <>
    <PointerLight
      tiles=".fin-topics a, .fin-asks a, .fin-paths > li, .fin-rows a, .fin-live, .calc-keys button, .calc-formulas a, .is-calc .tool-panel"
      groups=".fin-topics, .fin-asks, .fin-paths, .fin-rows, .calc-keys, .calc-formulas, .tool-workbench"
      glow=".fin-glow"
    />
    <span className="fin-glow" aria-hidden="true">
      <i />
      <i />
      <b />
    </span>
  </>
);

export type Topic = {
  id: string;
  name: string;
  description?: string;
  count: number;
};

/** Topic tiles, each drawn from the example result of one of its calculators. */
export function TopicTiles({
  topics,
  even,
  category = "finance",
}: {
  topics: Topic[];
  /** Same width for every tile, for lists that are not the full ten. */
  even?: boolean;
  category?: string;
}) {
  return (
    <ul className={even ? "fin-topics is-even" : "fin-topics"}>
      {topics.map((t) => (
        <li key={t.id}>
          <Link href={`/topics/${category}/${t.id}`} style={tone(t.id)}>
            {category === "finance" ? (
              <FinanceArt of={t.id} />
            ) : (
              <CalculatorArt of={t.id} />
            )}
            <span className="fin-topic-text">
              <strong>{t.name}</strong>
              <span>{t.description}</span>
            </span>
            <small>
              {t.count} {t.count === 1 ? "calculator" : "calculators"}
            </small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
