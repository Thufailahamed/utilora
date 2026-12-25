import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import * as engine from "@utilora/calculator-engine";
import type {
  CategoryDefinition,
  RegisteredTool,
} from "@utilora/tool-registry";
import { DesignSky } from "@/components/design/home-motion";
import { FinanceFinder } from "@/components/finance/finder";
import { FinanceLight, TopicTiles } from "@/components/finance/look";
import { TopicIcon, tone } from "@/components/finance/rows";
import { WeightText } from "@/components/home/weight-text";
import { Breadcrumbs } from "@/components/ui/primitives";
import { calculatorTool } from "@/lib/calculators/examples";
import { exampleData } from "@/lib/finance/examples";
import { CalculatorArt, calculatorExample } from "./art";
import { plot, work } from "./calc";
import { CalculatorPad } from "./pad";
import "@/app/design/home.css";
import "@/components/finance/finance.css";
import "./calculators.css";

const START = "√(3^2 + 4^2)";

/** Everyday questions, answered for the example each calculator opens with. */
const QUESTIONS: {
  art: string;
  topic: string;
  ask: string;
  given: (i: Record<string, number | string>) => string;
  answer: (o: Record<string, number>) => string;
  unit: string;
}[] = [
  {
    art: "stopping",
    topic: "everyday",
    ask: "How far does a car travel before it stops?",
    given: (i) =>
      `At ${i.speedKmh} km/h on ${i.roadCondition}, reacting in ${i.reactionTime} second`,
    answer: (o) => `${Math.round(o.stoppingDistanceM!)} m`,
    unit: "before it stands still",
  },
  {
    art: "stairs",
    topic: "construction",
    ask: "How many steps does my staircase need?",
    given: (i) =>
      `To climb ${i.totalRiseM} m with steps about ${Math.round(Number(i.desiredRiserM) * 1000)} mm high`,
    answer: (o) => `${o.riserCount} steps`,
    unit: "",
  },
  {
    art: "exam",
    topic: "mathematics",
    ask: "What do I need to score on the final?",
    given: (i) =>
      `Standing at ${i.currentGrade}%, aiming for ${i.targetGrade}%, with a final worth ${i.finalWeight}%`,
    answer: (o) => `${o.requiredScore}%`,
    unit: "on the final exam",
  },
  {
    art: "bell",
    topic: "statistics",
    ask: "How much of a normal curve is near the middle?",
    given: () => "Within one standard deviation of the average",
    answer: (o) => `${(o.betweenProbability! * 100).toFixed(1)}%`,
    unit: "of all values",
  },
];

/** Formulas most people have met, shown as the engine states them. */
const FORMULAS = [
  "quadratic_equation_solver",
  "pythagorean_theorem_calculator",
  "circle_area_calculator",
  "force_calculator",
  "gravitational_force_calculator",
  "current_calculator",
  "ideal_gas_law_calculator",
  "sphere_volume_calculator",
];

const PATHS = [
  {
    topic: "mathematics",
    title: "Finish the term",
    text: "Where your grade stands, and what the exam has to bring.",
    ids: [
      "grade_percentage",
      "weighted_grade",
      "required_exam_score",
      "study_time",
    ],
  },
  {
    topic: "construction",
    title: "Pour a slab",
    text: "Dig, fill, reinforce and order the concrete.",
    ids: [
      "excavation_volume",
      "gravel_quantity",
      "reinforcement_bar_weight",
      "concrete_slab",
    ],
  },
  {
    topic: "construction",
    title: "Redo a room",
    text: "Measure once, then buy the right amount.",
    ids: ["room_dimensions", "paint_coverage", "flooring", "renovation_budget"],
  },
  {
    topic: "everyday",
    title: "Plan a drive",
    text: "Time on the road, fuel for the trip and what it costs.",
    ids: ["travel_time", "trip_fuel", "fuel_cost", "ev_charging_time"],
  },
  {
    topic: "statistics",
    title: "Read a set of data",
    text: "From the average to how sure you can be of it.",
    ids: [
      "mean",
      "standard_deviation",
      "confidence_interval",
      "linear_regression",
    ],
  },
  {
    topic: "engineering",
    title: "Light an LED",
    text: "Pick the resistor and see how long the battery lasts.",
    ids: ["ohms_law", "led_resistor", "voltage_divider", "battery_runtime"],
  },
];

const LEARN = [
  {
    title: "What is worked out first",
    body: "Brackets come first, then powers and roots, then multiplication and division from left to right, then addition and subtraction. So 2 + 3 × 4 is 14, and (2 + 3) × 4 is 20. When in doubt, add brackets.",
  },
  {
    title: "Degrees and radians",
    body: "A full turn is 360 degrees or 2π radians. The sine of 90 degrees is 1, but the sine of 90 radians is about 0.894. The calculator at the top has a switch for the unit. Graphs always use radians.",
  },
  {
    title: "Sample or whole population",
    body: "Divide by n when your data is the whole group, and by n − 1 when it is a sample of a larger one. The second gives a slightly larger standard deviation. There is a calculator for each.",
  },
  {
    title: "How exact an answer is",
    body: "Results carry about 15 significant digits, which is far more than most measurements. An answer is only as good as the numbers you put in, so round it to match them.",
  },
  {
    title: "Building and engineering results are estimates",
    body: "These calculators use simplified models such as steady loads, ideal flow and nominal densities. Have a qualified engineer check anything that carries weight, pressure or mains voltage, and follow your local code.",
  },
];

export function CalculatorsHome({
  category,
  tools: registered,
  breadcrumbs,
  children,
}: {
  category: CategoryDefinition;
  tools: RegisteredTool[];
  breadcrumbs: { label: string; href?: string }[];
  /** The parts every category page ends with. */
  children: ReactNode;
}) {
  const tools = registered.map((tool) => calculatorTool(tool, category));
  const byId = new Map(tools.map((t) => [t.id, t]));
  const topics = category.subcategories
    .map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      count: registered.filter((t) => t.topics.includes(s.id)).length,
    }))
    .filter((t) => t.count > 0);
  return (
    <div className="fin fin-home calc-home dsn-home">
      <FinanceLight />
      <Breadcrumbs items={breadcrumbs} />
      <header className="dsn-hero fin-hero">
        <div className="fin-hero-text">
          <h1>
            <WeightText rest={540}>Calculators</WeightText>{" "}
            <WeightText rest={540}>that show the</WeightText>{" "}
            <WeightText rest={540}>formula</WeightText>
          </h1>
          <p>
            {tools.length} of them, for school, science, building, engineering
            and daily life. They run in your browser.
          </p>
          <a className="fin-cta" href="#find">
            Find a calculator <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        <CalculatorPad
          start={START}
          first={work(engine, START, "degrees")}
          firstGraph={plot(engine, "x^2 − 4", 5)}
        />
      </header>
      <DesignSky />

      <FinanceFinder
        tools={tools}
        category="calculators"
        noun="calculators"
        label="Search tools"
        tryWords="area, speed or average"
        topics={topics
          .filter((t) => t.id !== "finance")
          .map(({ id, name, count }) => ({ id, name, count }))}
      >
        <section className="fin-part" aria-labelledby="calc-topics">
          <div className="fin-head">
            <div>
              <h2 id="calc-topics">Pick a subject</h2>
              <p>Each drawing is the example result of a calculator inside.</p>
            </div>
          </div>
          <TopicTiles topics={topics} category="calculators" />
        </section>

        <section className="fin-part" aria-labelledby="calc-formulas">
          <div className="fin-head">
            <h2 id="calc-formulas">Start from the formula</h2>
          </div>
          <ul className="calc-formulas">
            {FORMULAS.map((id) => {
              const tool = byId.get(id);
              return (
                tool && (
                  <li key={id}>
                    <Link
                      href={`/calculators/${tool.slug}`}
                      style={tone(tool.topic)}
                    >
                      <span>{tool.formula}</span>
                      <strong>
                        {tool.name} <ArrowRight size={16} aria-hidden="true" />
                      </strong>
                    </Link>
                  </li>
                )
              );
            })}
          </ul>
        </section>

        <section className="fin-part" aria-labelledby="calc-asks">
          <div className="fin-head">
            <h2 id="calc-asks">Questions people bring</h2>
          </div>
          <ul className="fin-asks">
            {QUESTIONS.map((q) => {
              const id = calculatorExample(q.art)!;
              const tool = byId.get(id);
              const data = exampleData(id);
              if (!tool || !data) return null;
              return (
                <li key={id}>
                  <Link
                    href={`/calculators/${tool.slug}`}
                    style={tone(q.topic)}
                  >
                    <h3>{q.ask}</h3>
                    <p>{q.given(data.input as Record<string, number>)}</p>
                    <p className="fin-ask-answer">
                      <strong>
                        {q.answer(data.output as Record<string, number>)}
                      </strong>{" "}
                      {q.unit}
                    </p>
                    <span className="fin-more">
                      Use your numbers <ArrowRight size={16} aria-hidden />
                    </span>
                    <CalculatorArt of={q.art} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="fin-part" aria-labelledby="calc-paths">
          <div className="fin-head">
            <div>
              <h2 id="calc-paths">Whole jobs, step by step</h2>
              <p>Four calculators for each, in the order they help.</p>
            </div>
          </div>
          <ul className="fin-paths">
            {PATHS.map((job) => (
              <li key={job.title} style={tone(job.topic)}>
                <TopicIcon topic={job.topic} size={22} />
                <h3>{job.title}</h3>
                <p>{job.text}</p>
                <ol>
                  {job.ids.map((id) => {
                    const tool = byId.get(`${id}_calculator`);
                    return (
                      tool && (
                        <li key={id}>
                          <Link href={`/calculators/${tool.slug}`}>
                            {tool.name}
                            <ArrowRight size={15} aria-hidden="true" />
                          </Link>
                        </li>
                      )
                    );
                  })}
                </ol>
              </li>
            ))}
          </ul>
        </section>
      </FinanceFinder>

      <section className="fin-part fin-learn" aria-labelledby="calc-learn">
        <h2 id="calc-learn">Good to know before you calculate</h2>
        <div>
          {LEARN.map((item, i) => (
            <details key={item.title} open={i === 0} name="calc-learn">
              <summary>
                {item.title} <ChevronDown size={20} aria-hidden="true" />
              </summary>
              <p>{item.body}</p>
            </details>
          ))}
        </div>
      </section>
      <div className="fin-tail">{children}</div>
    </div>
  );
}
