/**
 * Regenerate the `phase5:generated` block in packages/tool-registry/examples.ts
 * by executing each Phase 5 text/file, Phase 6 calculator and Phase 7 converter
 * tool's reference example in Node.
 *
 * Every registry tool must have an entry in exampleOutputs because
 * validateRegistry() parses it against the tool output schema. Running this
 * script keeps those entries real instead of hand-written guesses.
 *
 * Usage: node --experimental-strip-types scripts/generate-example-outputs.mjs
 * Then:  pnpm exec prettier --write packages/tool-registry/examples.ts
 */
import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { registry } from "../packages/tool-registry/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";

const START = "  // phase5:generated:start";
const END = "  // phase5:generated:end";
const EXAMPLES_PATH = new URL(
  "../packages/tool-registry/examples.ts",
  import.meta.url,
);

// Tools that already have hand-written static entries above the generated block.
const STATIC_IDS = new Set([
  "word_counter",
  "text_diff",
  "text_encoding_converter",
  "csv_inspector",
  "archive_zip_creator",
  "archive_zip_inspector",
  "csv_to_json",
  "json_to_csv",
  "percentage_calculator",
  "json_formatter",
  "base64_converter",
  "url_converter",
  "sha256_checksum",
  "uuid_generator",
  "media_metadata_inspector",
]);

const options = { environment: "node", randomUUID };
const entries = [];
const failures = [];
for (const tool of registry) {
  if (
    ![
      "text",
      "files",
      "calculators",
      "converters",
      "developer",
      "generators",
      "finance",
      "daily",
      "video",
      "audio",
    ].includes(tool.category)
  )
    continue;
  if (STATIC_IDS.has(tool.id)) continue;
  const result = await execute(tool.id, tool.example, options);
  if (result.state !== "completed") {
    failures.push(
      `${tool.id}: ${result.state} ${JSON.stringify(result.error ?? null)}`,
    );
    continue;
  }
  const json = JSON.stringify(result.output, null, 2).split("\n").join("\n  ");
  entries.push(`  ${tool.id}: ${json},`);
}

if (failures.length > 0) {
  console.error("Example execution failed for:\n" + failures.join("\n"));
  process.exitCode = 1;
}

const source = await readFile(EXAMPLES_PATH, "utf8");
const start = source.indexOf(START);
const end = source.indexOf(END);
if (start === -1 || end === -1 || end < start)
  throw new Error("Generated block markers not found in examples.ts.");
const next =
  source.slice(0, start + START.length) +
  "\n" +
  entries.join("\n") +
  "\n" +
  source.slice(end);
await writeFile(EXAMPLES_PATH, next);
console.log(
  `Wrote ${entries.length} example outputs (${failures.length} failures).`,
);
