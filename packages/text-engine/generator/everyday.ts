/** Random pickers, teams, brackets, dice and seating helpers. */
import { escapeHtml, pick, sampleUnique, shuffle } from "./core.ts";

export function pickNames(
  names: readonly string[],
  count: number,
  unique: boolean,
  random: () => number,
): string[] {
  if (!names.length) throw new Error("Add at least one name.");
  if (count < 1 || count > 100) throw new Error("Pick count must be 1–100.");
  if (unique) return sampleUnique(names, Math.min(count, names.length), random);
  return Array.from({ length: count }, () => pick(names, random));
}

export type Team = { name: string; members: string[] };

export function makeTeams(
  names: readonly string[],
  teamCount: number,
  random: () => number,
): Team[] {
  if (names.length < 2) throw new Error("Add at least two names.");
  if (teamCount < 2 || teamCount > 20) throw new Error("Teams must be 2–20.");
  if (teamCount > names.length)
    throw new Error("Cannot have more teams than people.");
  const shuffled = shuffle(names, random);
  const teams: Team[] = Array.from({ length: teamCount }, (_, index) => ({
    name: `Team ${String.fromCharCode(65 + index)}`,
    members: [],
  }));
  shuffled.forEach((name, index) => {
    (teams[index % teamCount] as Team).members.push(name);
  });
  return teams;
}

export type BracketMatch = {
  id: string;
  round: number;
  label: string;
  playerA: string;
  playerB: string;
  bye?: boolean;
};

export function tournamentBracket(
  participants: readonly string[],
  simulate: boolean,
  random: () => number,
): {
  rounds: { name: string; matches: BracketMatch[] }[];
  champion: string | null;
} {
  const names = [
    ...new Set(participants.map((name) => name.trim()).filter(Boolean)),
  ];
  if (names.length < 2) throw new Error("Add at least two participants.");
  if (names.length > 64)
    throw new Error("At most 64 participants are supported.");
  const shuffled = shuffle(names, random);
  let size = 1;
  while (size < shuffled.length) size *= 2;
  const slots: (string | null)[] = [...shuffled];
  while (slots.length < size) slots.push(null);
  const rounds: { name: string; matches: BracketMatch[] }[] = [];
  let current: (string | null)[] = slots;
  let round = 1;
  let matchCounter = 1;
  while (current.length > 1) {
    const matches: BracketMatch[] = [];
    const winners: (string | null)[] = [];
    for (let index = 0; index < current.length; index += 2) {
      const a = current[index] ?? null;
      const b = current[index + 1] ?? null;
      const bye = !a || !b;
      const label = `M${matchCounter++}`;
      let winner: string | null = null;
      if (a && b) winner = simulate ? (random() > 0.5 ? a : b) : null;
      else winner = a ?? b;
      matches.push({
        id: label,
        round,
        label,
        playerA: a ?? "Bye",
        playerB: b ?? "Bye",
        ...(bye ? { bye: true } : {}),
      });
      winners.push(winner);
    }
    rounds.push({
      name:
        current.length === 2
          ? "Final"
          : current.length === 4
            ? "Semi-finals"
            : current.length === 8
              ? "Quarter-finals"
              : `Round ${round}`,
      matches,
    });
    current = winners;
    round++;
  }
  return {
    rounds,
    champion: simulate ? (current[0] ?? null) : null,
  };
}

export function diceExpression(expression: string): {
  count: number;
  sides: number;
  modifier: number;
} {
  const match =
    /^\s*(\d{1,2})\s*d\s*(\d{1,3})\s*(?:([+-])\s*(\d{1,4}))?\s*$/i.exec(
      expression,
    );
  if (!match) throw new Error("Dice must look like 2d6 or 1d20+3.");
  const count = Number(match[1]);
  const sides = Number(match[2]);
  const modifier = match[3]
    ? Number(match[4]) * (match[3] === "-" ? -1 : 1)
    : 0;
  if (count < 1 || count > 20) throw new Error("Roll 1–20 dice.");
  if (sides < 2 || sides > 100) throw new Error("Dice sides must be 2–100.");
  if (Math.abs(modifier) > 1000) throw new Error("Modifier is too large.");
  return { count, sides, modifier };
}

export type DiceRoll = {
  dice: number[];
  modifier: number;
  total: number;
  expression: string;
};

export function rollDice(
  expression: string,
  rolls: number,
  random: () => number,
): DiceRoll[] {
  const { count, sides, modifier } = diceExpression(expression);
  if (rolls < 1 || rolls > 100) throw new Error("Roll count must be 1–100.");
  return Array.from({ length: rolls }, () => {
    const dice = Array.from(
      { length: count },
      () => Math.floor(random() * sides) + 1,
    );
    return {
      dice,
      modifier,
      total: dice.reduce((sum, value) => sum + value, 0) + modifier,
      expression,
    };
  });
}

export function flipCoins(
  count: number,
  random: () => number,
): {
  flips: ("Heads" | "Tails")[];
  heads: number;
  tails: number;
} {
  if (count < 1 || count > 10_000) throw new Error("Flips must be 1–10,000.");
  const flips = Array.from({ length: count }, () =>
    random() >= 0.5 ? ("Heads" as const) : ("Tails" as const),
  );
  const heads = flips.filter((flip) => flip === "Heads").length;
  return { flips, heads, tails: count - heads };
}

export type WeightedOption = { label: string; weight: number };

export function parseWeightedOptions(value: string): WeightedOption[] {
  const options = value
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [label, weight] = line.split("|").map((part) => part.trim());
      const parsed = weight === undefined ? 1 : Number(weight);
      if (!label) throw new Error(`Option ${index + 1} needs a label.`);
      if (!Number.isFinite(parsed) || parsed <= 0)
        throw new Error(`Option "${label}" needs a positive weight.`);
      return { label, weight: parsed };
    });
  if (options.length < 2) throw new Error("Add at least two options.");
  if (options.length > 100) throw new Error("At most 100 options are allowed.");
  return options;
}

export function weightedPick(
  options: readonly WeightedOption[],
  count: number,
  random: () => number,
): string[] {
  const total = options.reduce((sum, option) => sum + option.weight, 0);
  return Array.from({ length: count }, () => {
    let target = random() * total;
    for (const option of options) {
      target -= option.weight;
      if (target <= 0) return option.label;
    }
    return (options[options.length - 1] as WeightedOption).label;
  });
}

export function seatGuests(
  names: readonly string[],
  tables: number,
  seatsPerTable: number,
  random: () => number,
): { table: number; guests: string[] }[] {
  if (!names.length) throw new Error("Add at least one guest.");
  if (tables < 1 || tables > 30) throw new Error("Tables must be 1–30.");
  if (seatsPerTable < 1 || seatsPerTable > 30)
    throw new Error("Seats per table must be 1–30.");
  if (names.length > tables * seatsPerTable)
    throw new Error(
      `Not enough seats: ${tables * seatsPerTable} for ${names.length} guests.`,
    );
  const shuffled = shuffle(names, random);
  const arrangement = Array.from({ length: tables }, (_, index) => ({
    table: index + 1,
    guests: [] as string[],
  }));
  shuffled.forEach((name, index) => {
    (arrangement[index % tables] as { guests: string[] }).guests.push(name);
  });
  return arrangement;
}

const WHEEL_COLORS = [
  "#d3fa72",
  "#0eac81",
  "#8656f5",
  "#f59e0b",
  "#ef4444",
  "#3b82f6",
  "#14b8a6",
  "#f472b6",
];

/** Render a labelled selection wheel with an optional highlighted winner. */
export function wheelSvg(
  options: { label: string; weight: number }[],
  winner: string | null,
  size = 420,
): string {
  const total = options.reduce((sum, option) => sum + option.weight, 0);
  const center = size / 2;
  const radius = size / 2 - 12;
  let angle = -Math.PI / 2;
  const segments = options.map((option, index) => {
    const sweep = (option.weight / total) * Math.PI * 2;
    const start = angle;
    const end = angle + sweep;
    angle = end;
    const x1 = center + Math.cos(start) * radius;
    const y1 = center + Math.sin(start) * radius;
    const x2 = center + Math.cos(end) * radius;
    const y2 = center + Math.sin(end) * radius;
    const large = sweep > Math.PI ? 1 : 0;
    const mid = start + sweep / 2;
    const labelX = center + Math.cos(mid) * radius * 0.62;
    const labelY = center + Math.sin(mid) * radius * 0.62;
    const rotation = (mid * 180) / Math.PI;
    const isWinner = winner !== null && option.label === winner;
    return `<path d="M${center} ${center}L${x1.toFixed(1)} ${y1.toFixed(1)}A${radius} ${radius} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}Z" fill="${WHEEL_COLORS[index % WHEEL_COLORS.length]}" stroke="${isWinner ? "#111" : "#fff"}" stroke-width="${isWinner ? 4 : 1.5}" opacity="${winner && !isWinner ? 0.55 : 1}"/><text x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-family="system-ui, sans-serif" font-size="${Math.max(9, Math.min(15, 150 / Math.max(6, options.length)))}" font-weight="600" fill="#111" transform="rotate(${rotation.toFixed(1)} ${labelX.toFixed(1)} ${labelY.toFixed(1)})">${escapeHtml(option.label.slice(0, 22))}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Selection wheel"><circle cx="${center}" cy="${center}" r="${radius + 6}" fill="#111"/>${segments.join("")}<circle cx="${center}" cy="${center}" r="18" fill="#fff" stroke="#111" stroke-width="3"/><path d="M${center} 4l-12 26h24z" fill="#111"/></svg>`;
}
