import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { exampleData } from "@/lib/finance/examples";
import { getTool } from "@utilora/tool-registry";
import { CalculatorArt, calculatorExample } from "@/components/calculators/art";
import { FinanceArt, topicExample } from "./art";
import { FinanceLight } from "./look";
import { TopicIcon, tone } from "./rows";
import "./finance.css";

/** Heading of a Finance or Calculators topic, with the example of one of its calculators. */
export function FinanceTopicHead({
  topic,
  name,
  description,
  count,
  category,
}: {
  topic: string;
  name: string;
  description: string;
  count: number;
  category: { slug: string; name: string };
}) {
  const finance = category.slug === "finance";
  const id = finance ? topicExample(topic) : calculatorExample(topic);
  const tool = id && exampleData(id) ? getTool(id) : undefined;
  return (
    <header className="fin-topic-head" style={tone(topic)}>
      <FinanceLight />
      <div>
        <TopicIcon topic={topic} size={30} />
        <h1>{name}</h1>
        <p>{description}</p>
        <Link href={`/${category.slug}`} className="fin-link">
          All {category.name} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {tool && (
        <Link href={`/${category.slug}/${tool.slug}`} className="fin-poster">
          <span>
            <strong>{tool.name}</strong>
            <small>
              Its example, drawn.{count > 1 && ` One of ${count} here.`}
            </small>
          </span>
          {finance ? <FinanceArt of={topic} /> : <CalculatorArt of={topic} />}
        </Link>
      )}
    </header>
  );
}
