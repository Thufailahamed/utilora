/** Group H: programming and debugging capabilities. */
import { ok, optionalString, requireString, table } from "./core.ts";
import { validateSafeRegex } from "../regex.ts";
import type { DeveloperInput, DeveloperOutput } from "./types.ts";

function validateRegex(pattern: string, flags: string): RegExp {
  const safety = validateSafeRegex(pattern);
  if (!safety.safe) {
    throw new Error(
      safety.reason ??
        "This pattern may cause catastrophic backtracking. Rewrite it or use a safer pattern.",
    );
  }
  if (!/^[gimsuy]*$/.test(flags))
    throw new Error("Unsupported regular-expression flag.");
  if (new Set(flags).size !== flags.length)
    throw new Error("Duplicate regular-expression flags.");
  try {
    return new RegExp(pattern, flags);
  } catch (cause) {
    throw new Error(
      `Invalid regular expression: ${cause instanceof Error ? cause.message : "syntax error"}`,
    );
  }
}

export function regexTest(input: DeveloperInput): DeveloperOutput {
  const pattern = requireString(input, "pattern", "Pattern", 200);
  const flags = optionalString(input, "flags", "g");
  const text = requireString(input, "input", "Test text", 25_000);
  const replacement = optionalString(input, "replacement", "");
  if (replacement.length > 1_000)
    throw new Error("Replacement is longer than 1,000 characters.");
  const regex = validateRegex(
    pattern,
    flags.includes("g") ? flags : `${flags}g`,
  );
  const matches: {
    index: number;
    match: string;
    groups: string[];
    named: Record<string, string>;
  }[] = [];
  for (const match of text.matchAll(regex)) {
    matches.push({
      index: match.index ?? 0,
      match: match[0],
      groups: match.slice(1).map((group) => group ?? ""),
      named: match.groups ?? {},
    });
    if (matches.length >= 1_000) {
      matches.push({
        index: -1,
        match: "… match limit reached",
        groups: [],
        named: {},
      });
      break;
    }
  }
  const replaced = replacement ? text.replace(regex, replacement) : "";
  if (replaced.length > 1_000_000)
    throw new Error("Replacement output exceeds the 1 MB limit.");
  const output = [
    `${matches.length} match(es)`,
    ...matches.map(
      (match, index) =>
        `${index + 1}. at ${match.index}: ${JSON.stringify(match.match)}${match.groups.length ? ` groups: ${JSON.stringify(match.groups)}` : ""}${Object.keys(match.named).length ? ` named: ${JSON.stringify(match.named)}` : ""}`,
    ),
    replacement ? `\nReplaced:\n${replaced}` : "",
  ].join("\n");
  return ok(
    output,
    "text",
    { matches: matches.length, groups: matches[0]?.groups.length ?? 0 },
    {
      table: table(
        ["#", "Index", "Match", "Groups"],
        matches.map((match, index) => [
          index + 1,
          match.index,
          match.match,
          JSON.stringify(match.groups),
        ]),
      ),
      warnings: [
        "JavaScript regular expressions are not fully ReDoS-proof. Unsafe constructs (nested quantifiers, repeated alternations, lookarounds, backreferences, large counts) are rejected and input, match and output sizes are bounded; use the local CLI or MCP worker for untrusted long inputs.",
      ],
    },
  );
}

export function regexBuild(input: DeveloperInput): DeveloperOutput {
  const literal = optionalString(input, "literal", "word");
  const prefix = optionalString(input, "prefix", "");
  const suffix = optionalString(input, "suffix", "");
  const quantifier = optionalString(input, "quantifier", "one");
  const caseInsensitive =
    optionalString(input, "case", "sensitive") === "insensitive";
  const escaped = literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const quantifierMap: Record<string, string> = {
    one: "",
    optional: "?",
    "zero-or-more": "*",
    "one-or-more": "+",
    "exactly-3": "{3}",
    "2-to-5": "{2,5}",
  };
  if (!(quantifier in quantifierMap)) throw new Error("Unknown quantifier.");
  const pattern = `${prefix}${escaped}${quantifierMap[quantifier]}${suffix}`;
  const regex = validateRegex(pattern, caseInsensitive ? "i" : "");
  return ok(
    `/${pattern}/${caseInsensitive ? "i" : ""}`,
    "text",
    { source: regex.source },
    {
      assumptions: [
        "The builder escapes the literal text. Prefix and suffix are inserted as regular-expression syntax, so only use trusted fragments.",
      ],
    },
  );
}

export function regexExplain(input: DeveloperInput): DeveloperOutput {
  const pattern = requireString(input, "pattern", "Pattern", 500);
  validateRegex(pattern, "g");
  const lines: string[] = [];
  for (let index = 0; index < pattern.length; index++) {
    const character = pattern[index]!;
    const next = pattern[index + 1];
    if (character === "\\") {
      const pair = `${character}${next ?? ""}`;
      const map: Record<string, string> = {
        "\\d": "a digit (0–9)",
        "\\D": "a non-digit",
        "\\w": "a word character",
        "\\W": "a non-word character",
        "\\s": "whitespace",
        "\\S": "non-whitespace",
        "\\b": "a word boundary",
        "\\B": "a non-boundary",
        "\\n": "a newline",
        "\\t": "a tab",
      };
      lines.push(
        `\`${pair}\` matches ${map[pair] ?? `the literal ${JSON.stringify(next ?? "")}`}.`,
      );
      index += 1;
      continue;
    }
    if (character === "^")
      lines.push("`^` anchors at the start (or line start with m).");
    else if (character === "$")
      lines.push("`$` anchors at the end (or line end with m).");
    else if (character === ".")
      lines.push(
        "`.` matches any character except a line terminator (unless s is set).",
      );
    else if (character === "|")
      lines.push("`|` alternates between the left and right branches.");
    else if (character === "(")
      lines.push(
        next === "?"
          ? "`(?` starts a special group."
          : "`(` starts a capture group.",
      );
    else if (character === ")") lines.push("`)` closes the group.");
    else if (character === "[") {
      const end = pattern.indexOf("]", index + 1);
      if (end > index) {
        lines.push(
          `\`${pattern.slice(index, end + 1)}\` is a character class.`,
        );
        index = end;
      }
    } else if (character === "*")
      lines.push("`*` repeats the previous item zero or more times.");
    else if (character === "+")
      lines.push("`+` repeats the previous item one or more times.");
    else if (character === "?")
      lines.push(
        "`?` makes the previous item optional (or lazy in a quantifier).",
      );
    else if (character === "{") {
      const end = pattern.indexOf("}", index + 1);
      if (end > index) {
        lines.push(
          `\`${pattern.slice(index, end + 1)}\` is a bounded repetition.`,
        );
        index = end;
      }
    } else if (!"[]".includes(character))
      lines.push(
        `\`${character}\` matches the literal ${JSON.stringify(character)}.`,
      );
  }
  return ok(
    lines.join("\n"),
    "markdown",
    { tokens: lines.length },
    {
      assumptions: [
        "Explanations cover common JavaScript regex syntax. Lookarounds, Unicode property escapes and inline flag groups are shown as groups rather than fully explained.",
      ],
    },
  );
}

export async function codeDiff(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const before = requireString(input, "before", "Before");
  const after = requireString(input, "after", "After");
  const { diffLines, createTwoFilesPatch } = await import("diff");
  const changes = diffLines(before, after);
  const added = changes
    .filter((change) => change.added)
    .reduce((total, change) => total + (change.count ?? 0), 0);
  const removed = changes
    .filter((change) => change.removed)
    .reduce((total, change) => total + (change.count ?? 0), 0);
  const unified = createTwoFilesPatch(
    "before",
    "after",
    before,
    after,
    "",
    "",
    { context: 3 },
  );
  return ok(unified, "diff", {
    added,
    removed,
    unchanged: changes
      .filter((change) => !change.added && !change.removed)
      .reduce((total, change) => total + (change.count ?? 0), 0),
  });
}

export function codeLineCounter(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "Source code");
  const lines = source.split(/\r?\n/);
  const blank = lines.filter((line) => !line.trim()).length;
  const comment = lines.filter((line) =>
    /^\s*(\/\/|#|\/\*|\*|<!--|--)/.test(line),
  ).length;
  const code = lines.length - blank - comment;
  return ok(
    `Total: ${lines.length}\nCode: ${code}\nBlank: ${blank}\nComment: ${comment}\nBytes: ${new TextEncoder().encode(source).length}`,
    "text",
    {
      total: lines.length,
      code,
      blank,
      comment,
    },
  );
}

export function stackTrace(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Stack trace");
  const lines = text.split(/\r?\n/);
  const errorLine =
    lines.find((line) =>
      /^[A-Za-z]*Error\b|^Unhandled|^Caused by/.test(line.trim()),
    ) ??
    lines[0] ??
    "";
  const frames = lines
    .map((line, index) => {
      const match = /^\s*at\s+(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?$/.exec(line);
      if (!match) return null;
      const location = match[2]!;
      return {
        index,
        function: match[1] ?? "(anonymous)",
        file: location,
        line: Number(match[3]),
        column: Number(match[4]),
        kind: /node_modules|site-packages|vendor/.test(location)
          ? "dependency"
          : /internal\/|node:internal|\[native code\]/.test(location)
            ? "runtime"
            : "application",
      };
    })
    .filter((frame): frame is NonNullable<typeof frame> => frame !== null);
  const application = frames.filter((frame) => frame.kind === "application");
  const output = [
    `Error: ${errorLine.trim()}`,
    `Frames: ${frames.length} (${application.length} application, ${frames.filter((frame) => frame.kind === "dependency").length} dependency, ${frames.filter((frame) => frame.kind === "runtime").length} runtime)`,
    "",
    "Application frames (most recent first):",
    ...application.map(
      (frame) =>
        `  ${frame.function} at ${frame.file}:${frame.line}:${frame.column}`,
    ),
  ].join("\n");
  return ok(
    output,
    "text",
    { frames: frames.length, application: application.length },
    {
      table: table(
        ["Kind", "Function", "File", "Line"],
        frames
          .slice(0, 100)
          .map((frame) => [frame.kind, frame.function, frame.file, frame.line]),
      ),
    },
  );
}

const CRON_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const CRON_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function cronField(value: string, min: number, max: number): number[] {
  const result = new Set<number>();
  for (const part of value.split(",")) {
    const [rangeRaw, stepRaw] = part.split("/");
    const step = stepRaw === undefined ? 1 : Number(stepRaw);
    if (!Number.isInteger(step) || step < 1)
      throw new Error(`Invalid cron step “${part}”.`);
    let start = min,
      end = max;
    if (rangeRaw !== "*") {
      const range = rangeRaw!.split("-");
      start = Number(range[0]);
      end = range[1] === undefined ? start : Number(range[1]);
    }
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < min ||
      end > max ||
      start > end
    )
      throw new Error(`Cron field “${value}” is outside ${min}–${max}.`);
    for (let item = start; item <= end; item += step) result.add(item);
  }
  return [...result].sort((a, b) => a - b);
}

function parseCron(expression: string) {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5)
    throw new Error(
      "Use five cron fields: minute hour day-of-month month day-of-week.",
    );
  return {
    minute: cronField(parts[0]!, 0, 59),
    hour: cronField(parts[1]!, 0, 23),
    day: cronField(parts[2]!, 1, 31),
    month: cronField(parts[3]!, 1, 12),
    weekday: cronField(parts[4]!, 0, 7).map((day) => (day === 7 ? 0 : day)),
    raw: parts,
  };
}

export function cronBuild(input: DeveloperInput): DeveloperOutput {
  const minute = optionalString(input, "minute", "0");
  const hour = optionalString(input, "hour", "9");
  const day = optionalString(input, "day", "*");
  const month = optionalString(input, "month", "*");
  const weekday = optionalString(input, "weekday", "1-5");
  const expression = `${minute} ${hour} ${day} ${month} ${weekday}`;
  const parsed = parseCron(expression);
  return ok(
    expression,
    "text",
    {
      fields: 5,
      minute: parsed.minute.join(","),
      hour: parsed.hour.join(","),
    },
    {
      assumptions: [
        "Five-field Unix cron. This does not encode timezone; the scheduler's timezone applies.",
      ],
    },
  );
}

export function cronExplain(input: DeveloperInput): DeveloperOutput {
  const expression = requireString(input, "input", "Cron expression", 200);
  const parsed = parseCron(expression);
  const base = new Date(optionalString(input, "after", "2026-01-01T00:00:00Z"));
  if (Number.isNaN(base.getTime()))
    throw new Error("After date must be a valid ISO date.");
  const matches: string[] = [];
  const cursor = new Date(base);
  cursor.setUTCSeconds(0, 0);
  cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  const limit = 525_600 * 5;
  for (let index = 0; index < limit && matches.length < 5; index++) {
    if (
      parsed.minute.includes(cursor.getUTCMinutes()) &&
      parsed.hour.includes(cursor.getUTCHours()) &&
      parsed.day.includes(cursor.getUTCDate()) &&
      parsed.month.includes(cursor.getUTCMonth() + 1) &&
      parsed.weekday.includes(cursor.getUTCDay())
    )
      matches.push(cursor.toISOString());
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  }
  const describe = (values: number[], total: number, names?: string[]) =>
    values.length === total
      ? "every"
      : values.map((value) => names?.[value] ?? value).join(", ");
  const output = [
    `Expression: ${expression}`,
    `Minute: ${describe(parsed.minute, 60)}`,
    `Hour: ${describe(parsed.hour, 24)}`,
    `Day of month: ${describe(parsed.day, 31)}`,
    `Month: ${describe(
      parsed.month,
      12,
      CRON_MONTHS.map((_, index) => String(index + 1)),
    )}`,
    `Weekday: ${describe(parsed.weekday, 7, CRON_DAYS)}`,
    "",
    matches.length
      ? `Next runs (UTC):\n${matches.map((match) => `- ${match}`).join("\n")}`
      : "No runs found in the next five years.",
  ].join("\n");
  return ok(
    output,
    "text",
    { matches: matches.length },
    {
      assumptions: [
        "Day-of-month and day-of-week are combined with AND here. Traditional cron uses OR when both are restricted; check your scheduler.",
        "Next-run times are UTC.",
      ],
    },
  );
}

type Semver = {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
  build: string[];
};
function parseSemver(raw: string): Semver {
  const value = raw.trim().replace(/^v/, "");
  const match =
    /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/.exec(
      value,
    );
  if (!match)
    throw new Error(
      `Invalid semantic version “${raw}”. Use MAJOR.MINOR.PATCH.`,
    );
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : [],
    build: match[5] ? match[5].split(".") : [],
  };
}
function compareSemver(a: Semver, b: Semver): number {
  for (const key of ["major", "minor", "patch"] as const)
    if (a[key] !== b[key]) return a[key] < b[key] ? -1 : 1;
  if (a.prerelease.length === 0 && b.prerelease.length === 0) return 0;
  if (a.prerelease.length === 0) return 1;
  if (b.prerelease.length === 0) return -1;
  for (
    let index = 0;
    index < Math.max(a.prerelease.length, b.prerelease.length);
    index++
  ) {
    const left = a.prerelease[index],
      right = b.prerelease[index];
    if (left === undefined) return -1;
    if (right === undefined) return 1;
    if (left === right) continue;
    const leftNumber = /^\d+$/.test(left),
      rightNumber = /^\d+$/.test(right);
    if (leftNumber && rightNumber) return Number(left) < Number(right) ? -1 : 1;
    if (leftNumber) return -1;
    if (rightNumber) return 1;
    return left < right ? -1 : 1;
  }
  return 0;
}

export function semverCompare(input: DeveloperInput): DeveloperOutput {
  const a = parseSemver(requireString(input, "a", "Version A"));
  const b = parseSemver(requireString(input, "b", "Version B"));
  const result = compareSemver(a, b);
  return ok(
    result === 0 ? "equal" : result < 0 ? "less than" : "greater than",
    "text",
    {
      comparison: result,
      aHigher: result > 0,
      equal: result === 0,
    },
    {
      assumptions: [
        "Build metadata is ignored for precedence, as required by SemVer 2.0.0.",
        "Pre-release versions sort before the corresponding release.",
      ],
    },
  );
}

function satisfies(version: Semver, constraint: string): boolean {
  return constraint.split("||").some((alternative) => {
    const part = alternative.trim();
    if (!part || part === "*" || part === "latest") return true;
    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(part);
    if (hyphen)
      return (
        compareSemver(version, parseSemver(hyphen[1]!)) >= 0 &&
        compareSemver(version, parseSemver(hyphen[2]!)) <= 0
      );
    return part
      .split(/\s+/)
      .filter(Boolean)
      .every((token) => {
        const match = /^(>=|<=|>|<|=|\^|~)?(.+)$/.exec(token);
        if (!match) throw new Error(`Invalid constraint “${token}”.`);
        const operator = match[1] ?? "=";
        const target = parseSemver(match[2]!);
        const comparison = compareSemver(version, target);
        if (operator === ">=") return comparison >= 0;
        if (operator === "<=") return comparison <= 0;
        if (operator === ">") return comparison > 0;
        if (operator === "<") return comparison < 0;
        if (operator === "=") return comparison === 0;
        if (operator === "~")
          return (
            comparison >= 0 &&
            version.major === target.major &&
            version.minor === target.minor
          );
        if (operator === "^")
          return (
            comparison >= 0 &&
            (target.major > 0
              ? version.major === target.major
              : target.minor > 0
                ? version.minor === target.minor && version.major === 0
                : version.patch === target.patch &&
                  version.minor === 0 &&
                  version.major === 0)
          );
        return false;
      });
  });
}

export function dependencyConstraint(input: DeveloperInput): DeveloperOutput {
  const version = parseSemver(requireString(input, "version", "Version"));
  const constraints = requireString(
    input,
    "constraint",
    "Constraint range",
    500,
  );
  const accepted = satisfies(version, constraints);
  return ok(
    accepted
      ? "Version satisfies the constraint."
      : "Version does not satisfy the constraint.",
    "text",
    {
      accepted,
      version: `${version.major}.${version.minor}.${version.patch}`,
    },
    {
      assumptions: [
        "Supports a practical npm-style subset: =, >, >=, <, <=, ^, ~, *, ||, space-separated AND and hyphen ranges.",
      ],
    },
  );
}
