import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { topicLook } from "@/lib/finance/topics";

/** What a list shows about one calculator, with its worked example. */
export type RowTool = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  topic: string;
  topicName: string;
  /** Label and value of the main result for the example input. */
  label: string;
  value: string;
  formula?: string;
  /** Part of a large topic, such as Algebra in Mathematics. */
  group?: string;
};

export const tone = (topic: string) =>
  ({ "--tone": topicLook(topic).tone }) as CSSProperties;

export function TopicIcon({
  topic,
  size = 20,
}: {
  topic: string;
  size?: number;
}) {
  const { Icon } = topicLook(topic);
  return (
    <span className="fin-icon" style={tone(topic)} aria-hidden="true">
      <Icon size={size} />
    </span>
  );
}

/** One line per calculator, with its answer for the example input. */
export function ToolRows({
  tools,
  described,
}: {
  tools: RowTool[];
  /** Taller cards that also say what the calculator does. */
  described?: boolean;
}) {
  return (
    <ul className={described ? "fin-rows is-described" : "fin-rows"}>
      {tools.map((tool) => (
        <li key={tool.id}>
          <Link
            href={`/${tool.category}/${tool.slug}`}
            style={tone(tool.topic)}
            title={tool.description}
          >
            <strong>{tool.name}</strong>
            <ArrowRight size={16} aria-hidden />
            {described && (
              <span className="fin-row-text">{tool.description}</span>
            )}
            {"group" in tool && !(described && !tool.formula) && (
              <span className="fin-row-formula">
                {tool.formula ?? tool.description}
              </span>
            )}
            <span className="fin-row-example">
              <small>{tool.label}</small> <b>{tool.value}</b>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
