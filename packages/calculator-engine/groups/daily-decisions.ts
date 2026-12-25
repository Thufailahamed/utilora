import { inputNumber, inputString } from "../core/spec.ts";
import {
  pairwiseRanking,
  pickActivities,
  priorityRanking,
  prosCons,
  weightedMatrix,
} from "../daily/index.ts";
import {
  DECISION_DISCLAIMER,
  booleanOutput,
  dailyCalculator,
  integerOutput,
  listOutput,
  numberField,
  numberOutput,
  textField,
  textOutput,
} from "./daily-shared.ts";

export const dailyDecisionSpecs = [
  dailyCalculator({
    id: "weighted_decision_matrix",
    name: "Weighted Decision Matrix",
    slug: "weighted-decision-matrix",
    topic: "decisions",
    description:
      "Score options against weighted criteria, rank them and check whether the winner survives equal weights.",
    keywords: ["decision matrix", "weighted score", "compare options"],
    formula: {
      id: "daily.weighted_matrix",
      expression: "total(option) = Σ score(criterion) × weight(criterion)",
      assumptions: [
        "Scores are 0–10 per criterion in criteria order.",
        "Weights are relative, not percentages.",
        DECISION_DISCLAIMER,
      ],
    },
    fields: [
      textField("criteria", "Criteria", "Price|3\nQuality|5\nSupport|2", {
        hint: "One per line: criterion | weight.",
      }),
      textField(
        "options",
        "Options",
        "Option A|8,6,4\nOption B|5,9,8\nOption C|7,7,6",
        {
          hint: "One per line: option | scores in criteria order, comma separated.",
        },
      ),
    ],
    outputs: [
      textOutput("best", "Top ranked"),
      integerOutput("optionCount", "Options"),
      numberOutput("weightTotal", "Total weight"),
      booleanOutput("rankingChanged", "Ranking changes with equal weights"),
      listOutput("ranking", "Ranking"),
      listOutput("equalWeights", "Equal-weight order"),
    ],
    example: {},
    compute: (input) => {
      const criteria = inputString(input, "criteria")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, weight] = line.split("|").map((cell) => cell.trim());
          if (!name || !weight)
            throw new Error("Each criterion needs “name | weight”.");
          return { name, weight: Number(weight) };
        });
      const options = inputString(input, "options")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, scores] = line.split("|").map((cell) => cell.trim());
          if (!name || !scores)
            throw new Error("Each option needs “name | scores”.");
          return {
            name,
            scores: scores.split(",").map((score) => Number(score.trim())),
          };
        });
      const result = weightedMatrix({ criteria, options });
      return {
        best: result.best,
        optionCount: options.length,
        weightTotal: result.weightTotal,
        rankingChanged: result.rankingChanged,
        ranking: [...result.rows]
          .sort((a, b) => a.rank - b.rank)
          .map(
            (row) =>
              `${row.rank}. ${row.name}: ${row.total} (${row.normalized}/10)`,
          ),
        equalWeights: result.equalWeightRanking,
      };
    },
  }),

  dailyCalculator({
    id: "pros_cons_analyzer",
    name: "Pros and Cons Analyzer",
    slug: "pros-cons-analyzer",
    topic: "decisions",
    description:
      "Weigh the pros and cons of a decision, find the strongest arguments and see which way the balance leans.",
    keywords: ["pros and cons", "decision", "balance"],
    formula: {
      id: "daily.pros_cons",
      expression: "net = Σ pros − Σ cons; balance = pros / (pros + cons)",
      assumptions: [
        "Weights are your importance ratings.",
        DECISION_DISCLAIMER,
      ],
    },
    fields: [
      textField("decision", "Decision", "Move to a bigger flat"),
      textField(
        "pros",
        "Pros",
        "More space|4\nShort commute|3\nBetter light|2",
        {
          hint: "One per line: pro | weight.",
        },
      ),
      textField("cons", "Cons", "Higher rent|5\nMoving effort|2", {
        hint: "One per line: con | weight.",
      }),
    ],
    outputs: [
      numberOutput("proScore", "Pro score"),
      numberOutput("conScore", "Con score"),
      numberOutput("net", "Net score"),
      numberOutput("balancePct", "Balance toward pros", "%"),
      textOutput("verdict", "Verdict"),
      textOutput("strongestPro", "Strongest pro"),
      textOutput("strongestCon", "Strongest con"),
    ],
    example: {},
    compute: (input) => {
      const parse = (raw: string) =>
        raw
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const [text, weight] = line.split("|").map((cell) => cell.trim());
            if (!text) throw new Error("Every argument needs text.");
            return { text, weight: Number(weight ?? 1) };
          });
      const result = prosCons({
        decision: inputString(input, "decision"),
        pros: parse(inputString(input, "pros")),
        cons: parse(inputString(input, "cons")),
      });
      return {
        proScore: result.proScore,
        conScore: result.conScore,
        net: result.net,
        balancePct: result.balancePct,
        verdict: result.verdict,
        strongestPro: result.strongestPro,
        strongestCon: result.strongestCon,
      };
    },
  }),

  dailyCalculator({
    id: "random_activity_picker",
    name: "Random Activity Picker",
    slug: "random-activity-picker",
    topic: "decisions",
    description:
      "Pick activities with optional weights from a seed you can repeat. The page re-rolls with a fresh seed.",
    keywords: ["random picker", "what to do", "activity"],
    formula: {
      id: "daily.random_picker",
      expression: "weighted draw with a seeded xorshift PRNG",
      assumptions: [
        "The same seed always gives the same picks.",
        "This is a fun picker, not a secure random generator.",
      ],
    },
    fields: [
      textField(
        "activities",
        "Activities",
        "Walk in the park|3\nBoard game|2\nMuseum|1\nCook something new|2",
        {
          hint: "One per line: activity | weight (optional).",
        },
      ),
      numberField("count", "How many to pick", 2, { min: 1, max: 20, step: 1 }),
      numberField("seed", "Seed", 42, { min: 0, max: 999999999, step: 1 }),
    ],
    outputs: [
      integerOutput("pool", "Activities"),
      listOutput("picked", "Picked"),
      textOutput("note", "Note"),
    ],
    example: {},
    compute: (input) => {
      const activities = inputString(input, "activities")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [activity, weight] = line.split("|").map((cell) => cell.trim());
          if (!activity) throw new Error("Every activity needs a name.");
          return { activity, weight: weight ? Number(weight) : 1 };
        });
      const result = pickActivities({
        activities,
        count: inputNumber(input, "count"),
        seed: inputNumber(input, "seed"),
      });
      return { pool: result.pool, picked: result.picked, note: result.note };
    },
  }),

  dailyCalculator({
    id: "priority_ranking_tool",
    name: "Priority Ranking Tool",
    slug: "priority-ranking-tool",
    topic: "decisions",
    description:
      "Rank tasks by a transparent urgency, importance and effort score, with a quadrant label for each.",
    keywords: ["priority", "ranking", "tasks"],
    formula: {
      id: "daily.priority",
      expression: "score = urgency·0.4 + importance·0.4 − effort·0.2 + 2",
      assumptions: [
        "Each factor is rated 1–10.",
        "The formula is a stated heuristic, not a hidden algorithm.",
        DECISION_DISCLAIMER,
      ],
    },
    fields: [
      textField(
        "items",
        "Items",
        "Fix leak|9|9|3\nTax return|6|10|7\nClean inbox|3|4|2\nPlan holiday|2|7|4",
        {
          hint: "One per line: item | urgency | importance | effort (1–10).",
        },
      ),
    ],
    outputs: [
      textOutput("top1", "Top priority"),
      listOutput("top3", "Top three"),
      listOutput("ranking", "Full ranking"),
    ],
    example: {},
    compute: (input) => {
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [item, urgency, importance, effort] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!item || !urgency || !importance || !effort)
            throw new Error(
              "Each item needs “item | urgency | importance | effort”.",
            );
          return {
            item,
            urgency: Number(urgency),
            importance: Number(importance),
            effort: Number(effort),
          };
        });
      const result = priorityRanking(items);
      return {
        top1: result.top3[0] ?? "None",
        top3: result.top3,
        ranking: [...result.rows]
          .sort((a, b) => a.rank - b.rank)
          .map(
            (row) =>
              `${row.rank}. ${row.item} · score ${row.score} · ${row.quadrant}`,
          ),
      };
    },
  }),

  dailyCalculator({
    id: "choice_comparison_tool",
    name: "Choice Comparison Tool",
    slug: "choice-comparison-tool",
    topic: "decisions",
    description:
      "Rank choices from head-to-head wins using Copeland scoring and show ties honestly.",
    keywords: ["pairwise", "comparison", "ranking"],
    formula: {
      id: "daily.choice_comparison",
      expression: "score = wins − losses",
      assumptions: [
        "Each matchup is a single win you record.",
        "Ties are reported, not broken arbitrarily.",
        DECISION_DISCLAIMER,
      ],
    },
    fields: [
      textField("choices", "Choices", "Beach, Mountains, City", {
        rows: 1,
        hint: "Comma separated.",
      }),
      textField(
        "wins",
        "Head-to-head results",
        "Beach>Mountains\nMountains>City\nCity>Beach",
        {
          hint: "One per line: winner > loser.",
        },
      ),
    ],
    outputs: [
      textOutput("leader", "Leader"),
      listOutput("ties", "Tied at the top"),
      listOutput("ranking", "Ranking"),
    ],
    example: {},
    compute: (input) => {
      const choices = inputString(input, "choices")
        .split(",")
        .map((choice) => choice.trim())
        .filter(Boolean);
      const wins = inputString(input, "wins")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [winner, loser] = line.split(">").map((cell) => cell.trim());
          if (!winner || !loser)
            throw new Error("Each result needs “winner > loser”.");
          return { winner, loser };
        });
      const result = pairwiseRanking({ choices, wins });
      return {
        leader: result.leader,
        ties: result.ties,
        ranking: [...result.rows]
          .sort((a, b) => a.rank - b.rank)
          .map(
            (row) =>
              `${row.rank}. ${row.choice} · ${row.wins}W ${row.losses}L · score ${row.score}`,
          ),
      };
    },
  }),
];
