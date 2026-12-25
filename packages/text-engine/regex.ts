/**
 * Bounded regular-expression helpers.
 *
 * JavaScript regular expressions can backtrack catastrophically. These
 * helpers reject common ReDoS shapes, cap input and output sizes and cap the
 * number of replacements. They do not claim to make arbitrary regexes safe:
 * untrusted long inputs should still run inside a cancellable worker.
 */

export type RegexSafety = { safe: boolean; reason?: string };

/**
 * Heuristic ReDoS guard. JavaScript cannot pre-empt a running regex, so this
 * rejects common catastrophic patterns and pairs with a bounded input size.
 * For untrusted long inputs, run the regex inside a cancellable worker.
 */
export function validateSafeRegex(pattern: string): RegexSafety {
  if (pattern.length > 200)
    return { safe: false, reason: "Pattern is longer than 200 characters." };
  if (/\(\?(?:[=!]|<[=!])/.test(pattern))
    return { safe: false, reason: "Lookaround assertions are not supported." };
  if (/\\[1-9]/.test(pattern))
    return { safe: false, reason: "Backreferences are not supported." };
  // Nested quantifiers such as (a+)+, (.*)*, (a|aa)+, (?:x+)+.
  if (/\((?:[^()\\]|\\.)*[+*](?:[^()\\]|\\.)*\)[+*{]/.test(pattern))
    return {
      safe: false,
      reason: "Nested quantifiers can cause catastrophic backtracking.",
    };
  if (
    /\((?:[^()\\]|\\.)*\|(?:[^()\\]|\\.)*\)[+*{]/.test(pattern) &&
    /[+*]/.test(pattern)
  )
    return {
      safe: false,
      reason:
        "Repeated alternation groups can cause catastrophic backtracking.",
    };
  if (/\{\d{4,}(?:,\d*)?\}/.test(pattern))
    return { safe: false, reason: "Quantifier count is too large." };
  if (/(?:\.\*){2,}|(?:\.\+){2,}/.test(pattern))
    return {
      safe: false,
      reason: "Stacked unbounded wildcards are not allowed.",
    };
  return { safe: true };
}

const ALLOWED_FLAGS = /[gimsuy]/;

function assertFlags(flags: string) {
  if (![...flags].every((flag) => ALLOWED_FLAGS.test(flag)))
    throw new Error("Unsupported regular expression flags.");
  if (new Set(flags).size !== flags.length)
    throw new Error("Duplicate regular expression flags.");
}

export function runSafeRegex(
  pattern: string,
  flags: string,
  input: string,
  options: { maxInputLength?: number } = {},
) {
  const safety = validateSafeRegex(pattern);
  if (!safety.safe)
    throw new Error(safety.reason ?? "Unsafe regular expression.");
  assertFlags(flags);
  const allowedFlags = flags.replace(/[^gimsuy]/g, "");
  const maxInput = options.maxInputLength ?? 50_000;
  if (input.length > maxInput)
    throw new Error(`Input exceeds the ${maxInput} character regex limit.`);
  const regex = new RegExp(pattern, allowedFlags);
  const matches = [...input.matchAll(regex)].slice(0, 1000).map((match) => ({
    match: match[0],
    index: match.index ?? 0,
    groups: match.slice(1, 10),
  }));
  return { valid: true, count: matches.length, matches };
}

export type SafeReplaceOptions = {
  maxInputLength?: number;
  maxReplacements?: number;
  maxOutputLength?: number;
};

export type SafeReplaceResult = {
  result: string;
  replacements: number;
};

export function replaceSafeRegex(
  pattern: string,
  flags: string,
  input: string,
  replacement: string,
  options: SafeReplaceOptions = {},
): SafeReplaceResult {
  const safety = validateSafeRegex(pattern);
  if (!safety.safe)
    throw new Error(safety.reason ?? "Unsafe regular expression.");
  assertFlags(flags);
  const maxInput = options.maxInputLength ?? 50_000;
  if (input.length > maxInput)
    throw new Error(`Input exceeds the ${maxInput} character regex limit.`);
  const globalFlags = flags.includes("g") ? flags : `${flags}g`;
  const counter = new RegExp(pattern, globalFlags);
  const replacements = [...input.matchAll(counter)].length;
  if (replacements > (options.maxReplacements ?? 10_000))
    throw new Error("Too many matches; narrow the pattern or input.");
  const result = input.replace(new RegExp(pattern, globalFlags), replacement);
  if (result.length > (options.maxOutputLength ?? 1_000_000))
    throw new Error("Replacement output exceeds the size limit.");
  return { result, replacements };
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
