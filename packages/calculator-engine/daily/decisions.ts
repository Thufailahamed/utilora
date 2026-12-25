/**
 * Decision helpers.
 *
 * Weighted scores are a transparent way to compare options the user already
 * values; they are not an objectively correct answer. The seeded shuffle is
 * reproducible and NOT cryptographically secure.
 */
import { round, percentOf } from "./types.ts";

/** xorshift32 PRNG: deterministic, documented and not secure. */
export function seededRandom(seed: number): () => number {
  let state = Math.floor(Math.abs(seed)) % 4_294_967_295 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4_294_967_296;
  };
}

export function shuffleWithSeed<T>(items: readonly T[], seed: number): T[] {
  const random = seededRandom(seed);
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap]!, copy[index]!];
  }
  return copy;
}

export function pickActivities(options: {
  activities: readonly { activity: string; weight?: number }[];
  count: number;
  seed: number;
  allowRepeats?: boolean;
}): {
  picked: string[];
  pool: number;
  note: string;
} {
  if (options.activities.length === 0)
    throw new Error("Add at least one activity.");
  const count = Math.round(options.count);
  if (!(count >= 1)) throw new Error("Pick at least one activity.");
  const unique = options.allowRepeats !== true;
  if (unique && count > options.activities.length)
    throw new Error("You cannot pick more unique activities than you entered.");
  if (count > 100) throw new Error("At most 100 picks are allowed.");
  const weights = options.activities.map((entry) => {
    if (!entry.activity.trim()) throw new Error("Every activity needs a name.");
    if (!((entry.weight ?? 1) > 0))
      throw new Error("Weights must be positive.");
    return entry.weight ?? 1;
  });
  const random = seededRandom(options.seed);
  const picked: string[] = [];
  const remaining = options.activities.map((entry, index) => ({
    name: entry.activity,
    weight: weights[index]!,
  }));
  for (let index = 0; index < count; index += 1) {
    const total = remaining.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = random() * total;
    let chosen = remaining.length - 1;
    for (let position = 0; position < remaining.length; position += 1) {
      roll -= remaining[position]!.weight;
      if (roll <= 0) {
        chosen = position;
        break;
      }
    }
    picked.push(remaining[chosen]!.name);
    if (unique) remaining.splice(chosen, 1);
  }
  return {
    picked,
    pool: options.activities.length,
    note: "The same seed produces the same picks. This is a fun picker, not a secure random generator.",
  };
}

export type MatrixCriterion = { name: string; weight: number };
export type MatrixOption = { name: string; scores: readonly number[] };

export function weightedMatrix(options: {
  criteria: readonly MatrixCriterion[];
  options: readonly MatrixOption[];
}): {
  rows: { name: string; total: number; normalized: number; rank: number }[];
  best: string;
  equalWeightRanking: string[];
  rankingChanged: boolean;
  weightTotal: number;
} {
  if (options.criteria.length === 0)
    throw new Error("Add at least one criterion.");
  if (options.options.length === 0) throw new Error("Add at least one option.");
  const weightTotal = options.criteria.reduce((sum, criterion) => {
    if (!criterion.name.trim())
      throw new Error("Every criterion needs a name.");
    if (!(criterion.weight > 0))
      throw new Error(`“${criterion.name}” weight must be positive.`);
    return sum + criterion.weight;
  }, 0);
  for (const option of options.options) {
    if (!option.name.trim()) throw new Error("Every option needs a name.");
    if (option.scores.length !== options.criteria.length)
      throw new Error(`“${option.name}” needs one score per criterion.`);
    for (const score of option.scores)
      if (!(score >= 0) || !Number.isFinite(score))
        throw new Error(
          `“${option.name}” scores must be non-negative numbers.`,
        );
  }
  const scored = options.options.map((option) => {
    const total = option.scores.reduce(
      (sum, score, index) => sum + score * options.criteria[index]!.weight,
      0,
    );
    return {
      name: option.name,
      total: round(total, 3),
      normalized: round((total / weightTotal) * 10, 3),
    };
  });
  const sorted = [...scored].sort((a, b) => b.total - a.total);
  const rows = scored.map((row) => ({
    ...row,
    rank: sorted.findIndex((entry) => entry.name === row.name) + 1,
  }));
  const equalWeights = options.options.map((option) => ({
    name: option.name,
    total: option.scores.reduce((sum, score) => sum + score, 0),
  }));
  const equalWeightRanking = [...equalWeights]
    .sort((a, b) => b.total - a.total)
    .map((entry) => entry.name);
  const rankingChanged = equalWeightRanking[0] !== sorted[0]!.name;
  return {
    rows,
    best: sorted[0]!.name,
    equalWeightRanking,
    rankingChanged,
    weightTotal: round(weightTotal, 2),
  };
}

export function prosCons(options: {
  decision: string;
  pros: readonly { text: string; weight: number }[];
  cons: readonly { text: string; weight: number }[];
}): {
  proScore: number;
  conScore: number;
  net: number;
  balancePct: number;
  strongestPro: string;
  strongestCon: string;
  verdict: string;
} {
  if (!options.decision.trim()) throw new Error("Name the decision.");
  const score = (
    entries: readonly { text: string; weight: number }[],
    label: string,
  ) =>
    entries.reduce((sum, entry) => {
      if (!entry.text.trim()) throw new Error(`Every ${label} needs text.`);
      if (!(entry.weight >= 0))
        throw new Error(`“${entry.text}” weight must not be negative.`);
      return sum + entry.weight;
    }, 0);
  const proScore = round(score(options.pros, "pro"), 2);
  const conScore = round(score(options.cons, "con"), 2);
  const net = round(proScore - conScore, 2);
  const strongestPro =
    [...options.pros].sort((a, b) => b.weight - a.weight)[0]?.text ?? "None";
  const strongestCon =
    [...options.cons].sort((a, b) => b.weight - a.weight)[0]?.text ?? "None";
  return {
    proScore,
    conScore,
    net,
    balancePct: percentOf(proScore, proScore + conScore),
    strongestPro,
    strongestCon,
    verdict:
      net > 0
        ? `Leans for “${options.decision}” (net +${net})`
        : net < 0
          ? `Leans against “${options.decision}” (net ${net})`
          : "Evenly balanced; gather more evidence",
  };
}

/** Transparent priority score: urgency and importance add, effort discounts. */
export function priorityRanking(
  items: readonly {
    item: string;
    urgency: number;
    importance: number;
    effort: number;
  }[],
): {
  rows: { item: string; score: number; rank: number; quadrant: string }[];
  top3: string[];
} {
  if (items.length === 0) throw new Error("Add at least one item.");
  const scored = items.map((entry) => {
    if (!entry.item.trim()) throw new Error("Every item needs a name.");
    for (const [label, value] of [
      ["Urgency", entry.urgency],
      ["Importance", entry.importance],
      ["Effort", entry.effort],
    ] as const)
      if (!(value >= 1 && value <= 10))
        throw new Error(`${label} must be 1–10.`);
    const score = round(
      entry.urgency * 0.4 + entry.importance * 0.4 - entry.effort * 0.2 + 2,
      2,
    );
    const quadrant =
      entry.urgency >= 5
        ? entry.importance >= 5
          ? "Do now"
          : "Delegate or batch"
        : entry.importance >= 5
          ? "Schedule"
          : "Drop or defer";
    return { item: entry.item, score, quadrant };
  });
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  return {
    rows: scored.map((row) => ({
      ...row,
      rank: sorted.findIndex((entry) => entry.item === row.item) + 1,
    })),
    top3: sorted.slice(0, 3).map((entry) => entry.item),
  };
}

/** Copeland ranking from pairwise wins such as “A > B”. */
export function pairwiseRanking(options: {
  choices: readonly string[];
  wins: readonly { winner: string; loser: string }[];
}): {
  rows: {
    choice: string;
    wins: number;
    losses: number;
    score: number;
    rank: number;
  }[];
  leader: string;
  ties: string[];
} {
  const choices = options.choices
    .map((choice) => choice.trim())
    .filter(Boolean);
  if (choices.length < 2) throw new Error("Add at least two choices.");
  if (new Set(choices).size !== choices.length)
    throw new Error("Choice names must be unique.");
  const wins = new Map(choices.map((choice) => [choice, 0]));
  const losses = new Map(choices.map((choice) => [choice, 0]));
  for (const match of options.wins) {
    if (!choices.includes(match.winner) || !choices.includes(match.loser))
      throw new Error(
        `“${match.winner}” vs “${match.loser}” is not a valid matchup.`,
      );
    if (match.winner === match.loser)
      throw new Error("A choice cannot beat itself.");
    wins.set(match.winner, wins.get(match.winner)! + 1);
    losses.set(match.loser, losses.get(match.loser)! + 1);
  }
  const rows = choices.map((choice) => ({
    choice,
    wins: wins.get(choice)!,
    losses: losses.get(choice)!,
    score: wins.get(choice)! - losses.get(choice)!,
  }));
  const sorted = [...rows].sort((a, b) => b.score - a.score || b.wins - a.wins);
  const top = sorted[0]!.score;
  return {
    rows: rows.map((row) => ({
      ...row,
      rank: sorted.findIndex((entry) => entry.choice === row.choice) + 1,
    })),
    leader: sorted[0]!.choice,
    ties: sorted
      .filter((entry) => entry.score === top)
      .map((entry) => entry.choice),
  };
}
