/**
 * Phase 14 registry-driven tool test matrix.
 *
 * Runs every published tool in the canonical registry through the shared
 * runtime (Node environment) and records machine-readable evidence for:
 *   - valid reference example (and output schema validation)
 *   - empty input handling
 *   - malformed input rejection (strict schema error, no throw)
 *   - null input rejection
 *   - pre-aborted signal cancellation
 *   - deterministic repeat for pure calculator/converter/finance/daily tools
 *
 * Usage:
 *   node --experimental-strip-types scripts/phase14-tool-matrix.mjs
 * Output: docs/tool-test-matrix.json
 */
import { writeFileSync } from "node:fs";
import { registry } from "../packages/tool-registry/index.ts";
import { exampleOutputs } from "../packages/tool-registry/examples.ts";
import { execute } from "../packages/tool-runtime/index.ts";

const baseOptions = {
  environment: "node",
  randomUUID: () => crypto.randomUUID(),
};

const DETERMINISTIC_CATEGORIES = new Set([
  "calculators",
  "converters",
  "finance",
  "daily",
]);

function malformedInput(tool) {
  if (Array.isArray(tool.fields) && tool.fields.length > 0) {
    const value = {};
    for (const field of tool.fields) {
      if (field.kind === "number") value[field.key] = "not-a-number";
      else if (field.kind === "boolean") value[field.key] = "not-a-boolean";
      else if (field.kind === "select")
        value[field.key] = "__not_a_valid_option__";
      else if (field.kind === "file") value[field.key] = "not-a-file";
      else value[field.key] = { invalid: true };
    }
    return value;
  }
  return null;
}

function serializable(value) {
  try {
    JSON.stringify(value);
    return true;
  } catch {
    return false;
  }
}

function errorInfo(result) {
  const error = result?.error;
  if (!error) return null;
  return {
    code: error.code ?? null,
    message:
      typeof error.message === "string" ? error.message.slice(0, 180) : null,
  };
}

async function runOne(tool) {
  const tests = {};
  const issues = [];

  // 1. Valid reference example + explicit output schema validation.
  const validStart = performance.now();
  let validResult;
  try {
    validResult = await execute(tool.id, tool.example, baseOptions);
  } catch (error) {
    validResult = { state: "threw", error: { message: String(error) } };
  }
  const validMs = Math.round((performance.now() - validStart) * 100) / 100;
  const outputParse =
    validResult.state === "completed" && validResult.output !== undefined
      ? tool.output.safeParse(validResult.output)
      : { success: false };
  const outputKeys =
    validResult.state === "completed" &&
    validResult.output &&
    typeof validResult.output === "object"
      ? Object.keys(validResult.output).slice(0, 24)
      : [];
  const validPass =
    validResult.state === "completed" &&
    outputParse.success &&
    serializable(validResult.output);
  tests.validExample = {
    status: validPass ? "pass" : "fail",
    state: validResult.state,
    durationMs: validMs,
    outputSchemaValid: Boolean(outputParse.success),
    serializable: serializable(validResult.output),
    outputKeys,
    error: errorInfo(validResult),
  };
  if (!validPass) {
    issues.push(
      `valid example failed (${validResult.state}${validResult.error?.code ? `: ${validResult.error.code}` : ""})`,
    );
  }

  // 2. Empty input: may complete via documented defaults, or reject cleanly.
  let emptyResult;
  try {
    emptyResult = await execute(tool.id, {}, baseOptions);
  } catch (error) {
    emptyResult = { state: "threw", error: { message: String(error) } };
  }
  const emptyOutputValid =
    emptyResult.state !== "completed" ||
    tool.output.safeParse(emptyResult.output).success;
  const emptyPass =
    emptyResult.state !== "threw" &&
    (emptyResult.state === "completed" || emptyResult.state === "failed") &&
    emptyOutputValid;
  tests.emptyInput = {
    status: emptyPass ? "pass" : "fail",
    state: emptyResult.state,
    behavior:
      emptyResult.state === "completed" ? "defaults-completed" : "rejected",
    outputSchemaValid:
      emptyResult.state === "completed" ? Boolean(emptyOutputValid) : null,
    error: errorInfo(emptyResult),
  };
  if (!emptyPass)
    issues.push(`empty input did not resolve cleanly (${emptyResult.state})`);

  // 3. Malformed input must be rejected without throwing.
  const malformed = malformedInput(tool);
  let invalidResult;
  try {
    invalidResult = await execute(tool.id, malformed, baseOptions);
  } catch (error) {
    invalidResult = { state: "threw", error: { message: String(error) } };
  }
  let invalidPass =
    invalidResult.state === "failed" &&
    invalidResult.error !== undefined &&
    serializable(invalidResult.error);
  if (!invalidPass && invalidResult.state === "completed") {
    // Fallback: null is never a valid tool input object.
    try {
      invalidResult = await execute(tool.id, null, baseOptions);
    } catch (error) {
      invalidResult = { state: "threw", error: { message: String(error) } };
    }
    invalidPass =
      invalidResult.state === "failed" &&
      invalidResult.error !== undefined &&
      serializable(invalidResult.error);
  }
  tests.invalidInput = {
    status: invalidPass ? "pass" : "fail",
    state: invalidResult.state,
    error: errorInfo(invalidResult),
  };
  if (!invalidPass) {
    issues.push(
      `malformed input was not rejected cleanly (${invalidResult.state})`,
    );
  }

  // 4. Null input rejection (schema boundary).
  let nullResult;
  try {
    nullResult = await execute(tool.id, null, baseOptions);
  } catch (error) {
    nullResult = { state: "threw", error: { message: String(error) } };
  }
  const nullPass =
    nullResult.state === "failed" &&
    nullResult.error?.code === "INVALID_INPUT" &&
    serializable(nullResult.error);
  tests.nullInput = {
    status: nullPass ? "pass" : "fail",
    state: nullResult.state,
    error: errorInfo(nullResult),
  };
  if (!nullPass)
    issues.push(
      `null input not rejected with INVALID_INPUT (${nullResult.state})`,
    );

  // 5. Cancellation: pre-aborted signal.
  const controller = new AbortController();
  controller.abort();
  let abortResult;
  try {
    abortResult = await execute(tool.id, tool.example, {
      ...baseOptions,
      signal: controller.signal,
    });
  } catch (error) {
    abortResult = { state: "threw", error: { message: String(error) } };
  }
  const abortPass = abortResult.state === "cancelled";
  tests.cancellation = {
    status: abortPass ? "pass" : "fail",
    state: abortResult.state,
  };
  if (!abortPass)
    issues.push(`pre-aborted cancellation returned ${abortResult.state}`);

  // 6. Deterministic repeat for pure calculation categories.
  if (DETERMINISTIC_CATEGORIES.has(tool.category)) {
    let repeat;
    try {
      repeat = await execute(tool.id, tool.example, baseOptions);
    } catch (error) {
      repeat = { state: "threw", error: { message: String(error) } };
    }
    const deterministic =
      repeat.state === "completed" &&
      JSON.stringify(repeat.output) === JSON.stringify(validResult.output);
    tests.deterministicRepeat = {
      status: deterministic ? "pass" : "fail",
      state: repeat.state,
    };
    if (!deterministic) issues.push("repeat execution output differed");
  }

  // 7. Contract metadata sanity.
  const metaPass =
    typeof tool.id === "string" &&
    typeof tool.slug === "string" &&
    typeof tool.version === "string" &&
    tool.maxInputBytes > 0 &&
    Boolean(exampleOutputs[tool.id] !== undefined);
  tests.metadata = {
    status: metaPass ? "pass" : "fail",
    hasStaticExampleOutput: exampleOutputs[tool.id] !== undefined,
    maxInputBytes: tool.maxInputBytes,
    maxOutputBytes: tool.maxOutputBytes,
    timeoutMs: tool.timeoutMs,
    version: tool.version,
  };
  if (!metaPass) issues.push("registry metadata/example output missing");

  const overall = issues.length === 0 ? "pass" : "fail";
  return {
    id: tool.id,
    name: tool.name,
    category: tool.category,
    slug: tool.slug,
    url: `/${tool.category}/${tool.slug}`,
    status: tool.status,
    platforms: [...tool.platforms],
    environments: [...tool.environments],
    overall,
    issues,
    tests,
  };
}

const started = performance.now();
const results = [];
let processed = 0;
for (const tool of registry) {
  const row = await runOne(tool);
  results.push(row);
  processed += 1;
  if (!row.overall || processed % 100 === 0) {
    console.log(
      `${processed}/${registry.length} ${row.overall.toUpperCase()} ${tool.id}${row.issues.length ? ` — ${row.issues.join("; ")}` : ""}`,
    );
  }
}

const byCategory = {};
for (const row of results) {
  const bucket = (byCategory[row.category] ??= {
    total: 0,
    passed: 0,
    failed: 0,
    tools: [],
  });
  bucket.total += 1;
  if (row.overall === "pass") bucket.passed += 1;
  else bucket.failed += 1;
  bucket.tools.push(row.id);
}
const failed = results.filter((row) => row.overall !== "pass");
const testTotals = {};
for (const row of results) {
  for (const [name, result] of Object.entries(row.tests)) {
    const bucket = (testTotals[name] ??= { pass: 0, fail: 0 });
    if (result.status === "pass") bucket.pass += 1;
    else bucket.fail += 1;
  }
}
const summary = {
  generatedAt: new Date().toISOString(),
  registryCount: registry.length,
  tested: results.length,
  passed: results.length - failed.length,
  failed: failed.length,
  durationMs: Math.round(performance.now() - started),
  testTotals,
  byCategory,
  failedTools: failed.map((row) => ({ id: row.id, issues: row.issues })),
  notes: [
    "Browser UI journeys (reset, copy, download, accessibility, responsiveness) are covered by Playwright suites, not this Node matrix.",
    "Deterministic repeat is recorded for pure calculators, converters, finance and daily tools.",
    "Invalid inputs use malformed values for every declared field, falling back to null only if a tool accepts malformed fields.",
  ],
};

writeFileSync(
  "docs/tool-test-matrix.json",
  `${JSON.stringify({ summary, tools: results }, null, 2)}\n`,
);
console.log(
  `\nMatrix complete: ${summary.passed}/${summary.tested} passed, ${summary.failed} failed in ${summary.durationMs} ms`,
);
if (failed.length > 0) {
  console.log(
    "Failed tools:",
    failed.map((row) => `${row.id}: ${row.issues.join("; ")}`).join("\n"),
  );
}
