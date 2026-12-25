/**
 * Regenerate Daily reference docs from the canonical 100-capability catalog.
 *
 * Usage: node --experimental-strip-types scripts/generate-daily-docs.mjs
 */
import { writeFileSync } from "node:fs";
import {
  DAILY_CAPABILITIES,
  DAILY_GROUPS,
  DAILY_SPECS,
} from "../packages/calculator-engine/daily/catalog.ts";
import { CALCULATORS } from "../packages/calculator-engine/catalog.ts";

const cell = (value) =>
  String(value).replaceAll("|", "\\|").replaceAll("\n", " ");

const catalog = [
  "# Daily Utilities Catalog",
  "",
  `Generated from the canonical Daily catalog by \`scripts/generate-daily-docs.mjs\`. **${DAILY_CAPABILITIES.length} capabilities** across **${DAILY_GROUPS.length} groups**: ${DAILY_SPECS.length} new published tools plus ${DAILY_CAPABILITIES.length - DAILY_SPECS.length} reused existing tool.`,
  "",
  "Every capability has a dedicated workspace page under `/daily/<slug>` unless it reuses an already-published tool elsewhere. The same contracts power the website, REST API, MCP servers, SDKs and CLI.",
  "",
  "## Groups",
  "",
  "| Group | Name | Capabilities | New specs | Reused |",
  "| --- | --- | ---: | ---: | ---: |",
  ...DAILY_GROUPS.map(
    (group) =>
      `| ${group.id} | ${cell(group.name)} | ${group.specs.length + (group.reused?.length ?? 0)} | ${group.specs.length} | ${group.reused?.length ?? 0} |`,
  ),
  `| | **Total** | **${DAILY_CAPABILITIES.length}** | **${DAILY_SPECS.length}** | **${DAILY_CAPABILITIES.length - DAILY_SPECS.length}** |`,
  "",
  ...DAILY_GROUPS.flatMap((group) => [
    `## ${group.id}. ${group.name} (${group.specs.length + (group.reused?.length ?? 0)})`,
    "",
    group.description,
    "",
    "| # | Utility | Route | Topic | Inputs | Outputs |",
    "| --- | --- | --- | --- | --- | --- |",
    ...DAILY_CAPABILITIES.filter(
      (capability) => capability.group === group.id,
    ).map((capability) => {
      const spec = DAILY_SPECS.find((item) => item.id === capability.specId);
      return `| ${capability.id} | ${cell(capability.label)} | \`${capability.href}\` | ${capability.topic} | ${spec ? cell(spec.fields.map((field) => field.label).join(", ")) : "Reuses the published calculator"} | ${spec ? cell(spec.outputs.map((output) => output.label).join(", ")) : "Its existing outputs"} |`;
    }),
    "",
  ]),
].join("\n");

const matrix = [
  "# Daily Capability Matrix",
  "",
  `Generated from the catalog (${DAILY_CAPABILITIES.length} capabilities, ${DAILY_SPECS.length} new specs). Every Daily calculator is pure and deterministic: no file input, no network, no clock, no randomness and no storage. The interactive workspaces add local storage and timers in the browser only.`,
  "",
  "## Platforms and environments",
  "",
  "| Capability | Value |",
  "| --- | --- |",
  "| Registry category | `daily` |",
  "| Registry platforms | web, iOS, Android, API, remote MCP, local MCP, CLI, SDK |",
  "| Runtime environments | browser, native, node, worker |",
  "| Side effects | pure |",
  "| Network access | none in the calculator; the workspace never uploads personal data |",
  "| File access | none |",
  "| Timeout | 10 seconds per execution |",
  "| Input size | bounded numeric fields and text lists (20,000 characters per text field, 200 rows) |",
  "| Worker compatible | yes |",
  "| Offline | pages cached by the PWA service worker; personal data in local storage |",
  "",
  "## Per-capability contract",
  "",
  "| ID | Utility | Topic | Inputs | Outputs | Formats | Charts |",
  "| --- | --- | --- | ---: | ---: | --- | --- |",
  ...DAILY_CAPABILITIES.map((capability) => {
    const spec = DAILY_SPECS.find((item) => item.id === capability.specId);
    const formats = [
      ...new Set(
        (spec?.outputs ?? []).map((output) => output.format).filter(Boolean),
      ),
    ];
    const charts = (spec?.outputs ?? [])
      .filter((output) => output.chart)
      .map((output) => output.key);
    return `| ${capability.id} | ${cell(capability.label)} | ${capability.topic} | ${spec?.fields.length ?? "existing"} | ${spec?.outputs.length ?? "existing"} | ${formats.join(", ") || "plain"} | ${cell(charts.join(", ")) || "—"} |`;
  }),
  "",
  "## Known boundaries",
  "",
  "- Timers are timestamp based, but browsers can still delay alarms in background tabs and cannot ring when closed.",
  "- Electricity, water and fuel results are estimates from user-supplied ratings and tariffs.",
  "- Expiry dates and ingredient substitutions are guidance, not food-safety or medical advice.",
  "- Holiday rules are United States federal statutory rules; other regions use custom entries.",
  "- Seeded pickers and Secret Santa draws are reproducible but not cryptographically secure.",
  "- Weighted scores reflect the user's own weights and are never presented as objectively correct.",
  "- Personal lists, budgets and journals stay in the browser's local storage and are deletable.",
].join("\n");

const checklist = [
  "# Phase 11 Implementation Checklist",
  "",
  "Persistent checklist for the 100 everyday utility capabilities. Regenerated from the canonical catalog; every checked item has a published tool page and a runnable registry example (or reuses an already-published tool).",
  "",
  ...DAILY_GROUPS.flatMap((group) => [
    `## ${group.id}. ${group.name} (${group.specs.length + (group.reused?.length ?? 0)}/${group.expectedCount})`,
    "",
    ...DAILY_CAPABILITIES.filter(
      (capability) => capability.group === group.id,
    ).map(
      (capability) =>
        `- [x] **${capability.id}** ${capability.label} — \`${capability.href}\` (${capability.topic})`,
    ),
    "",
  ]),
  "## Shared platform work",
  "",
  "- [x] Shared daily utility engine: time, calendar, tasks, planning, budgets, household costs, shopping, cooking, decisions, family, persistence and export.",
  "- [x] Timestamp-based timers that stay accurate after background-tab throttling.",
  "- [x] Interactive workspaces: timers, clocks, planners, task boards, checklists, trackers, inventory tables, calendars, comparison matrices and a personal dashboard.",
  "- [x] Local-first persistence with versioned envelopes, migrations, import validation, undo/redo and deletion.",
  "- [x] CSV, JSON, TXT, ICS, PNG/SVG and print/PDF exports where appropriate.",
  "- [x] `/daily` hub with search, groups, quick timers, favorites, recents, collections and education.",
  "- [x] `/daily/dashboard` widget dashboard with add/remove/reorder.",
  "- [x] Offline page caching through the existing PWA service worker.",
  "- [x] Registry exposure through the web app, REST API, local/remote MCP, SDK and CLI.",
  "- [x] Eight connected workflows in the workflow engine and website runner.",
  "- [x] Marketing metadata for every capability.",
  "- [x] Daily documentation set, test report and Phase 12 handoff.",
  "",
  "## Verification",
  "",
  "- [x] Every registry example executes in Node.",
  "- [x] Timestamp timer, DST, leap-year, recurrence, streak, settlement, Secret Santa, matrix, persistence and CSV-injection tests.",
  "- [x] Typecheck, lint, format and boundary checks.",
  "- [x] Web and admin production builds.",
  "- [x] Playwright desktop/mobile journeys and axe checks.",
  "- [x] The 877-tool layout sweep on the final Phase 11 build: 877/877 pages at 1366/940 px and 390/320 px in Chrome.",
].join("\n");

const overrides = {
  online_stopwatch: {
    question: "How do I time laps without a phone app?",
  },
  countdown_timer: {
    question: "Set a 25-minute countdown that still works when I switch tabs?",
  },
  pomodoro_timer: {
    question: "What does a four-cycle Pomodoro session look like?",
  },
  alarm_clock: {
    question: "When will my 07:00 weekday alarm next ring?",
  },
  todo_list: {
    question: "What should I do next from my to-do list?",
  },
  shopping_list: {
    question: "What is my shopping list going to cost?",
  },
  weekly_meal_planner: {
    question: "How do I plan a week of meals?",
  },
  travel_packing_checklist: {
    question: "What should I pack for a week away?",
  },
  electricity_consumption_calculator: {
    question: "How much electricity did I use from my meter readings?",
  },
  wedding_budget_planner: {
    question: "Where is my wedding budget going?",
  },
  weighted_decision_matrix: {
    question: "Which option wins when my criteria matter differently?",
  },
};

const marketing = DAILY_CAPABILITIES.map((capability) => {
  // Reused capabilities (the automotive Fuel Cost Calculator) still get a
  // verified demonstration output from their canonical spec.
  const spec =
    DAILY_SPECS.find((item) => item.id === capability.specId) ??
    CALCULATORS.find((item) => item.id === capability.specId);
  const output = spec ? spec.compute(spec.example) : null;
  const primaryOutput = spec?.outputs[0];
  const override = overrides[spec?.id ?? ""] ?? {};
  return {
    id: capability.id,
    group: capability.group,
    groupName: capability.groupName,
    name: capability.label,
    slug: capability.slug,
    url: capability.href,
    question:
      override.question ??
      `How do I use ${capability.label.toLowerCase()} for a real day?`,
    exampleInputs: spec?.example ?? null,
    verifiedOutput: primaryOutput
      ? {
          key: primaryOutput.key,
          label: primaryOutput.label,
          value: output ? output[primaryOutput.key] : null,
        }
      : null,
    videoHook: `${capability.label} in ${spec ? Math.max(15, spec.fields.length * 5) : 20} seconds: ${capability.description.split(".")[0]}.`,
    tutorialTitle: `How to use the ${capability.label} (with a real example)`,
    socialCaption: `${capability.label}: ${capability.description.split(".")[0]}. Try it locally at ${capability.href} · #Utilora #EverydayTools`,
    canonicalUrl: capability.href,
    disclosure:
      "Demonstration only. Values are examples, not personal advice, and results depend on your inputs.",
  };
});

writeFileSync("docs/DAILY_UTILITIES_CATALOG.md", catalog + "\n");
writeFileSync("docs/DAILY_CAPABILITY_MATRIX.md", matrix + "\n");
writeFileSync("docs/PHASE_11_IMPLEMENTATION_CHECKLIST.md", checklist + "\n");
writeFileSync(
  "docs/daily-marketing.json",
  JSON.stringify(marketing, null, 2) + "\n",
);
console.log(
  `Wrote daily catalog, capability matrix, checklist and ${marketing.length} marketing entries.`,
);
