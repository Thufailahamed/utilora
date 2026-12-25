/** Group H: everyday, printable and decision generators. */
import {
  boolean,
  number,
  ok,
  optionalBoolean,
  optionalNumber,
  optionalString,
  parseList,
  seededRandom,
  select,
  table,
  text,
  textarea,
  secureInt,
} from "../core.ts";
import type { GeneratorInput } from "../types.ts";
import {
  flipCoins,
  makeTeams,
  parseWeightedOptions,
  pickNames,
  rollDice,
  seatGuests,
  tournamentBracket,
  weightedPick,
  wheelSvg,
} from "../everyday.ts";
import { calendarHtml, habitTrackerHtml } from "../education.ts";
import {
  htmlArtifact,
  jsonArtifact,
  svgArtifact,
  textArtifact,
  type CapabilityDraft,
} from "./shared.ts";

function seeded(input: GeneratorInput, fallback = "utilora"): () => number {
  return seededRandom(optionalString(input, "seed", fallback, 100));
}

const namePicker: CapabilityDraft = {
  id: "name_picker",
  label: "Random Name Picker",
  description:
    "Pick one or more names from a list, with an optional wheel preview.",
  keywords: ["random", "picker", "names", "classroom"],
  fields: [
    textarea(
      "names",
      "Names (comma or line separated)",
      "Avery, Jordan, Sam, Riley, Morgan, Casey",
      3,
    ),
    number("count", "How many to pick", 1, 1, 100),
    boolean("unique", "No repeats", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { names: "Avery, Jordan, Sam, Riley, Morgan, Casey", count: 2 },
  assumptions: ["Seeded picks are reproducible and not secure randomness."],
  formats: ["TXT", "JSON", "SVG"],
  handler: (input) => {
    const names = parseList(optionalString(input, "names", "", 20_000), 500);
    const count = optionalNumber(input, "count", 1, 1, 100);
    const unique = optionalBoolean(input, "unique", true);
    const picked = pickNames(names, count, unique, seeded(input));
    const wheel = wheelSvg(
      names.map((name) => ({ label: name, weight: 1 })),
      picked[picked.length - 1] ?? null,
    );
    return ok(
      picked.join(", "),
      "text",
      { picked: picked.length, pool: names.length },
      {
        table: table(
          ["#", "Picked"],
          picked.map((value, index) => [index + 1, value]),
        ),
        preview: { kind: "svg", value: wheel },
        artifacts: [
          svgArtifact("name-wheel", wheel),
          jsonArtifact("picked-names", picked),
        ],
      },
    );
  },
};

const teams: CapabilityDraft = {
  id: "team_generator",
  label: "Random Team Generator",
  description: "Split a list of people into balanced random teams.",
  keywords: ["team", "random", "groups", "classroom"],
  fields: [
    textarea(
      "names",
      "Names (comma or line separated)",
      "Avery, Jordan, Sam, Riley, Morgan, Casey, Alex, Taylor, Jamie, Robin",
      3,
    ),
    number("teamCount", "Number of teams", 2, 2, 20),
    text("seed", "Seed", "utilora"),
  ],
  example: {
    names: "Avery, Jordan, Sam, Riley, Morgan, Casey, Alex, Taylor",
    teamCount: 2,
  },
  assumptions: [
    "Teams are shuffled, then dealt round-robin so sizes differ by at most one.",
  ],
  formats: ["TXT", "CSV", "JSON"],
  handler: (input) => {
    const names = parseList(optionalString(input, "names", "", 20_000), 500);
    const teamCount = optionalNumber(input, "teamCount", 2, 2, 20);
    const result = makeTeams(names, teamCount, seeded(input));
    const csv = [
      "team,member",
      ...result.flatMap((team) =>
        team.members.map((member) => `${team.name},${member}`),
      ),
    ].join("\n");
    return ok(
      result
        .map((team) => `${team.name}: ${team.members.join(", ")}`)
        .join("\n"),
      "text",
      { teams: teamCount, people: names.length },
      {
        table: table(
          ["Team", "Members"],
          result.map((team) => [team.name, team.members.join(", ")]),
        ),
        artifacts: [textArtifact("teams", csv, "csv", "text/csv")],
      },
    );
  },
};

const bracket: CapabilityDraft = {
  id: "tournament_bracket",
  label: "Tournament Bracket Generator",
  description:
    "Seed a single-elimination bracket with byes and optional simulation.",
  keywords: ["tournament", "bracket", "competition", "sports"],
  fields: [
    textarea(
      "participants",
      "Participants",
      "Avery, Jordan, Sam, Riley, Morgan, Casey",
      3,
    ),
    boolean("simulate", "Play out winners", false),
    text("seed", "Seed", "utilora"),
  ],
  example: { participants: "Avery, Jordan, Sam, Riley, Morgan, Casey" },
  assumptions: [
    "Byes are assigned automatically when the participant count is not a power of two.",
    "Simulated winners are random and not a prediction.",
  ],
  formats: ["TXT", "CSV", "JSON"],
  handler: (input) => {
    const participants = parseList(
      optionalString(input, "participants", "", 20_000),
      64,
    );
    const simulate = optionalBoolean(input, "simulate", false);
    const result = tournamentBracket(participants, simulate, seeded(input));
    const rows = result.rounds.flatMap((round) =>
      round.matches.map(
        (match) =>
          [
            round.name,
            match.label,
            match.playerA,
            match.playerB,
            match.bye ? "bye" : "",
          ] as (string | number)[],
      ),
    );
    const csv = [
      "round,match,playerA,playerB,note",
      ...rows.map((row) => row.join(",")),
    ].join("\n");
    return ok(
      result.rounds
        .map(
          (round) =>
            `${round.name}\n${round.matches.map((match) => `  ${match.label}: ${match.playerA} vs ${match.playerB}${match.bye ? " (bye)" : ""}`).join("\n")}`,
        )
        .join("\n\n") +
        (result.champion ? `\n\nChampion: ${result.champion}` : ""),
      "text",
      {
        rounds: result.rounds.length,
        participants: participants.length,
        champion: result.champion,
      },
      {
        table: table(["Round", "Match", "Player A", "Player B", "Note"], rows),
        artifacts: [textArtifact("tournament-bracket", csv, "csv", "text/csv")],
      },
    );
  },
};

const wheel: CapabilityDraft = {
  id: "spin_wheel",
  label: "Spin the Wheel Generator",
  description:
    "Spin a multi-option wheel and see the winner, with an SVG wheel.",
  keywords: ["wheel", "spin", "random", "decision"],
  fields: [
    textarea(
      "options",
      "Options",
      "Pizza\nSushi\nTacos\nSalad\nBurgers\nNoodles",
      3,
    ),
    number("spins", "Spins", 1, 1, 20),
    text("seed", "Seed", "utilora"),
  ],
  example: { options: "Pizza\nSushi\nTacos\nSalad" },
  assumptions: ["Seeded spins are reproducible and not secure randomness."],
  formats: ["TXT", "JSON", "SVG"],
  handler: (input) => {
    const options = parseList(
      optionalString(input, "options", "", 20_000),
      100,
    );
    const spins = optionalNumber(input, "spins", 1, 1, 20);
    const random = seeded(input);
    const winners = Array.from(
      { length: spins },
      () => options[Math.floor(random() * options.length)] as string,
    );
    const svg = wheelSvg(
      options.map((option) => ({ label: option, weight: 1 })),
      winners[winners.length - 1] ?? null,
    );
    return ok(
      winners.join(", "),
      "text",
      { spins, options: options.length },
      {
        table: table(
          ["Spin", "Winner"],
          winners.map((winner, index) => [index + 1, winner]),
        ),
        preview: { kind: "svg", value: svg },
        artifacts: [svgArtifact("spin-wheel", svg)],
      },
    );
  },
};

const dice: CapabilityDraft = {
  id: "dice_roller",
  label: "Random Dice Roller",
  description: "Roll dice notation like 2d6+1, securely or reproducibly.",
  keywords: ["dice", "roll", "random", "rpg"],
  fields: [
    text("dice", "Dice", "2d6+1"),
    number("rolls", "Rolls", 5, 1, 100),
    text(
      "seed",
      "Seed (optional)",
      "",
      "Leave empty for secure randomness, or enter a seed to reproduce a roll.",
    ),
  ],
  example: { dice: "2d6+1", rolls: 3, seed: "utilora" },
  assumptions: [
    "Dice are fair unless the notation adds a modifier; no bias is modelled.",
  ],
  formats: ["TXT", "CSV", "JSON"],
  handler: (input) => {
    const seed = optionalString(input, "seed", "", 100);
    const random = seed
      ? seededRandom(seed)
      : () => secureInt(1_000_000) / 1_000_000;
    const rolls = rollDice(
      optionalString(input, "dice", "2d6+1", 60),
      optionalNumber(input, "rolls", 5, 1, 100),
      random,
    );
    return ok(
      rolls
        .map(
          (roll) =>
            `${roll.dice.join(" + ")}${roll.modifier ? ` ${roll.modifier > 0 ? "+" : "-"} ${Math.abs(roll.modifier)}` : ""} = ${roll.total}`,
        )
        .join("\n"),
      "text",
      {
        rolls: rolls.length,
        mode: seed ? "seeded" : "secure",
        expression: rolls[0]?.expression ?? "",
      },
      {
        table: table(
          ["#", "Dice", "Modifier", "Total"],
          rolls.map((roll, index) => [
            index + 1,
            roll.dice.join(", "),
            roll.modifier,
            roll.total,
          ]),
        ),
      },
    );
  },
};

const coin: CapabilityDraft = {
  id: "coin_flip",
  label: "Coin Flip Generator",
  description: "Flip one or many coins and summarise heads/tails.",
  keywords: ["coin", "flip", "random", "decision"],
  fields: [
    number("count", "Coins", 10, 1, 10_000),
    text("seed", "Seed (optional)", "", "Leave empty for secure randomness."),
  ],
  example: { count: 10, seed: "utilora" },
  assumptions: ["The coin is fair (50/50)."],
  formats: ["TXT", "CSV"],
  handler: (input) => {
    const seed = optionalString(input, "seed", "", 100);
    const random = seed
      ? seededRandom(seed)
      : () => secureInt(1_000_000) / 1_000_000;
    const count = optionalNumber(input, "count", 10, 1, 10_000);
    const result = flipCoins(count, random);
    return ok(
      result.flips.join(", "),
      "text",
      {
        count,
        heads: result.heads,
        tails: result.tails,
        mode: seed ? "seeded" : "secure",
      },
      {
        warnings:
          count === 1
            ? [
                "A single flip is 50/50; it is not a tie-breaker with hidden bias.",
              ]
            : [],
      },
    );
  },
};

const decision: CapabilityDraft = {
  id: "decision_wheel",
  label: "Decision Wheel Generator",
  description:
    "Pick weighted decisions from a list and preview them on a wheel.",
  keywords: ["decision", "wheel", "weighted", "random"],
  fields: [
    textarea(
      "options",
      "Options (label|weight)",
      "Work on the report|3\nTake a walk|1\nCall a friend|1\nCook dinner|2",
      4,
    ),
    number("count", "Picks", 1, 1, 20),
    text("seed", "Seed", "utilora"),
  ],
  example: { options: "Work on the report|3\nTake a walk|1\nCall a friend|1" },
  assumptions: ["Weights influence the odds but do not guarantee a result."],
  formats: ["TXT", "JSON", "SVG"],
  handler: (input) => {
    const options = parseWeightedOptions(
      optionalString(input, "options", "", 20_000),
    );
    const count = optionalNumber(input, "count", 1, 1, 20);
    const random = seeded(input);
    const picks = weightedPick(options, count, random);
    const svg = wheelSvg(options, picks[picks.length - 1] ?? null);
    return ok(
      picks.join(", "),
      "text",
      { picks: count, options: options.length },
      {
        table: table(
          ["Option", "Weight", "Odds"],
          options.map((option) => [
            option.label,
            option.weight,
            `${((option.weight / options.reduce((sum, item) => sum + item.weight, 0)) * 100).toFixed(1)}%`,
          ]),
        ),
        preview: { kind: "svg", value: svg },
        artifacts: [svgArtifact("decision-wheel", svg)],
      },
    );
  },
};

const seating: CapabilityDraft = {
  id: "seating_arrangement",
  label: "Seating Arrangement Generator",
  description: "Seat guests across tables and print the arrangement.",
  keywords: ["seating", "wedding", "event", "planner"],
  fields: [
    textarea(
      "names",
      "Guests",
      "Avery, Jordan, Sam, Riley, Morgan, Casey, Alex, Taylor, Jamie, Robin",
      3,
    ),
    number("tables", "Tables", 3, 1, 30),
    number("seatsPerTable", "Seats per table", 8, 1, 30),
    text("seed", "Seed", "utilora"),
  ],
  example: { names: "Avery, Jordan, Sam, Riley, Morgan, Casey", tables: 2 },
  assumptions: [
    "Seating is random; it does not balance relationships or accessibility needs.",
  ],
  formats: ["TXT", "CSV", "HTML"],
  handler: (input) => {
    const names = parseList(optionalString(input, "names", "", 20_000), 500);
    const arrangement = seatGuests(
      names,
      optionalNumber(input, "tables", 3, 1, 30),
      optionalNumber(input, "seatsPerTable", 8, 1, 30),
      seeded(input),
    );
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Seating arrangement</title><style>body{font-family:system-ui,sans-serif;margin:30px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px}.table{border:1px solid #ccc;border-radius:12px;padding:14px}.table h2{margin:0 0 8px;font-size:16px}.table li{margin:4px 0}</style></head><body>${arrangement.map((entry) => `<section class="table"><h2>Table ${entry.table}</h2><ul>${entry.guests.map((guest) => `<li>${guest}</li>`).join("")}</ul></section>`).join("")}</body></html>`;
    return ok(
      arrangement
        .map((entry) => `Table ${entry.table}: ${entry.guests.join(", ")}`)
        .join("\n"),
      "text",
      { tables: arrangement.length, guests: names.length },
      {
        table: table(
          ["Table", "Guests", "Seats used"],
          arrangement.map((entry) => [
            entry.table,
            entry.guests.join(", "),
            entry.guests.length,
          ]),
        ),
        preview: { kind: "html", value: html },
        artifacts: [htmlArtifact("seating-arrangement", html)],
      },
    );
  },
};

const calendar: CapabilityDraft = {
  id: "calendar",
  label: "Printable Calendar Generator",
  description: "Create a clean printable month calendar.",
  keywords: ["calendar", "printable", "month", "planner"],
  fields: [
    number("year", "Year", 2026, 1970, 2100),
    number("month", "Month", 3, 1, 12),
    select("startDay", "Week starts", "monday", ["monday", "sunday"]),
    text("accent", "Accent colour", "#d3fa72"),
  ],
  example: { year: 2026, month: 3 },
  assumptions: ["Dates use UTC calendar arithmetic; no holidays are added."],
  formats: ["HTML", "TXT"],
  handler: (input) => {
    const year = optionalNumber(input, "year", 2026, 1970, 2100);
    const month = optionalNumber(input, "month", 3, 1, 12);
    const startDay =
      optionalString(input, "startDay", "monday") === "sunday"
        ? "sunday"
        : "monday";
    const html = calendarHtml({
      year,
      month,
      startDay,
      accent: optionalString(input, "accent", "#d3fa72", 20),
    });
    const title = new Date(Date.UTC(year, month - 1, 1)).toLocaleString(
      "en-US",
      {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      },
    );
    return ok(
      `${title} calendar (HTML export)`,
      "text",
      { year, month, startDay },
      {
        preview: { kind: "html", value: html },
        artifacts: [
          htmlArtifact(
            `calendar-${year}-${String(month).padStart(2, "0")}`,
            html,
          ),
        ],
      },
    );
  },
};

const habitTracker: CapabilityDraft = {
  id: "habit_tracker",
  label: "Habit Tracker Generator",
  description: "Print a habit grid for a chosen number of days.",
  keywords: ["habit", "tracker", "printable", "planner"],
  fields: [
    textarea(
      "habits",
      "Habits",
      "Read 20 pages\nWalk 8,000 steps\nNo late-night screens\nPractice guitar",
      4,
    ),
    number("days", "Days", 21, 7, 90),
    text("startDate", "Start date", "2026-03-01"),
    text("accent", "Accent colour", "#d3fa72"),
  ],
  example: { habits: "Read 20 pages\nWalk 8,000 steps", days: 21 },
  assumptions: ["A printable tracker; nothing is stored or synced."],
  formats: ["HTML", "CSV"],
  handler: (input) => {
    const habits = parseList(optionalString(input, "habits", "", 5000), 30);
    const days = optionalNumber(input, "days", 21, 7, 90);
    const startDate = optionalString(input, "startDate", "2026-03-01", 40);
    const html = habitTrackerHtml({
      habits,
      days,
      startDate,
      columns: 1,
      accent: optionalString(input, "accent", "#d3fa72", 20),
    });
    const csv = [
      "habit," +
        Array.from({ length: days }, (_, index) => `day_${index + 1}`).join(
          ",",
        ),
      ...habits.map(
        (habit) =>
          `${habit},${Array.from({ length: days }, () => "").join(",")}`,
      ),
    ].join("\n");
    return ok(
      csv,
      "csv",
      { habits: habits.length, days },
      {
        preview: { kind: "html", value: html },
        artifacts: [htmlArtifact("habit-tracker", html)],
      },
    );
  },
};

export const EVERYDAY_CAPABILITIES: CapabilityDraft[] = [
  namePicker,
  teams,
  bracket,
  wheel,
  dice,
  coin,
  decision,
  seating,
  calendar,
  habitTracker,
];
