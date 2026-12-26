import { CALCULATORS } from "@utilora/calculator-engine/catalog";
import type { ToolUiConfig } from "./tool-ui";

/**
 * Website presentation for calculators. Every entry is derived from the
 * canonical engine spec so copy, examples and result labels cannot drift from
 * the formula implementation.
 */
function shortName(name: string) {
  return name.replace(/\s+(Calculator|Checker)$/i, "");
}

const OPTION_LABELS: Record<string, Record<string, string>> = {
  filingStatus: {
    single: "Single",
    married_jointly: "Married filing jointly",
    married_separately: "Married filing separately",
    head_of_household: "Head of household",
  },
  deductionMode: {
    standard: "Standard deduction",
    itemized: "Itemized deductions",
  },
  jurisdiction: {
    "us-federal-2025": "United States federal (2025)",
    "us-federal-2026": "United States federal (2026)",
    custom: "Custom brackets",
  },
  compounding: {
    annually: "Annually",
    semiannually: "Semiannually",
    quarterly: "Quarterly",
    monthly: "Monthly",
    weekly: "Weekly",
    daily: "Daily",
    continuous: "Continuous",
  },
  contributionFrequency: {
    monthly: "Monthly",
    quarterly: "Quarterly",
    annually: "Annually",
  },
  timing: { end: "End of period", begin: "Beginning of period" },
  mode: {
    payment: "Solve by monthly payment",
    months: "Solve by target months",
    add: "Add VAT",
    remove: "Remove VAT",
  },
  fireType: { lean: "Lean FIRE", regular: "Regular FIRE", fat: "Fat FIRE" },
  frequency: {
    monthly: "Monthly",
    quarterly: "Quarterly",
    semiannually: "Semiannually",
    annually: "Annually",
  },
  increaseMode: { percent: "Percentage", amount: "Amount" },
  climate: { hot: "Hot", mild: "Mild", cold: "Cold", mixed: "Mixed" },
  tripType: {
    city: "City break",
    beach: "Beach",
    business: "Business",
    outdoors: "Outdoors",
    family: "Family",
  },
  meal: { snacks: "Snacks", dinner: "Dinner", dessert: "Dessert" },
  mood: { great: "Great", good: "Good", ok: "Okay", low: "Low", bad: "Bad" },
  format: { "24-hour": "24-hour", "12-hour": "12-hour" },
  repeat: {
    once: "Once",
    daily: "Every day",
    weekdays: "Weekdays",
    weekends: "Weekends",
  },
  cycle: {
    weekly: "Weekly",
    monthly: "Monthly",
    quarterly: "Quarterly",
    yearly: "Yearly",
  },
  status: {
    queued: "Queued",
    reading: "Reading",
    finished: "Finished",
    paused: "Paused",
    confirmed: "Confirmed",
    pending: "Pending",
    declined: "Declined",
    idea: "Idea",
    shortlist: "Shortlist",
    bought: "Bought",
    wrapped: "Wrapped",
    given: "Given",
    watching: "Watching",
    dropped: "Dropped",
    todo: "To do",
    done: "Done",
  },
  type: {
    movie: "Movie",
    tv: "TV series",
    Event: "Event",
    Goal: "Goal",
    Reminder: "Reminder",
    Bill: "Bill",
    focus: "Focus",
    meeting: "Meeting",
    admin: "Admin",
    rest: "Rest",
    task: "Task",
    buffer: "Buffer",
  },
  scheme: {
    "by-type": "By file type",
    "by-date": "By date",
    "by-size": "By size",
  },
  distanceUnit: { km: "Kilometres", mi: "Miles" },
  efficiencyUnit: {
    "km-per-liter": "km per litre",
    "mpg-us": "MPG (US)",
    "mpg-uk": "MPG (UK)",
    "liters-per-100km": "L/100 km",
  },
  reason: {
    any: "Any reason",
    "dairy-free": "Dairy-free",
    vegan: "Vegan",
    "gluten-free": "Gluten-free",
    vegetarian: "Vegetarian",
    pantry: "What is in the pantry",
  },
};

function buildConfig(spec: (typeof CALCULATORS)[number]): ToolUiConfig {
  const name = shortName(spec.name);
  const candidateLabel = `Calculate ${name.toLowerCase()}`;
  // Long action labels overflow narrow phones; the heading and fields
  // already identify the calculator, so fall back to a short verb.
  const runLabel = candidateLabel.length <= 32 ? candidateLabel : "Calculate";
  const assumptions = spec.formula.assumptions ?? [];
  const fieldList = spec.fields.map((field) => field.label.toLowerCase());
  const optionLabels: Record<string, Record<string, string>> = {};
  for (const field of spec.fields) {
    const labels = OPTION_LABELS[field.key];
    if (labels && field.kind === "select") {
      const matching = Object.fromEntries(
        (field.options ?? [])
          .filter((option) => labels[option])
          .map((option) => [option, labels[option]!]),
      );
      if (Object.keys(matching).length > 0) optionLabels[field.key] = matching;
    }
  }
  return {
    layout: "calculator",
    inputTitle: `${name} details`,
    inputDescription: spec.description,
    resultTitle: "Result",
    runLabel,
    modeFields: spec.fields
      .filter(
        (field) => field.kind === "select" && (field.options?.length ?? 0) <= 4,
      )
      .map((field) => field.key),
    fieldUi: Object.fromEntries(
      spec.fields.map((field) => [
        field.key,
        {
          ...(field.hint ? { hint: field.hint } : {}),
          ...(field.kind === "text" ? { rows: field.rows ?? 3 } : {}),
          ...(field.kind === "number" && field.min !== undefined
            ? { min: field.min }
            : {}),
          ...(field.kind === "number" && field.max !== undefined
            ? { max: field.max }
            : {}),
          ...(field.kind === "number" && field.step !== undefined
            ? { step: field.step }
            : {}),
        },
      ]),
    ),
    ...(Object.keys(optionLabels).length > 0 ? { optionLabels } : {}),
    examples: [{ label: "Load example", inputs: { ...spec.example } }],
    howTo: [
      `Enter ${fieldList.join(", ")}.`,
      "Adjust any options if your problem uses different units or modes.",
      `Select ${runLabel} to see the result, the formula and its assumptions.`,
    ],
    limitations: [
      ...assumptions,
      "The display rounds results for readability; the stored value keeps double precision.",
      spec.division === "finance"
        ? "Financial results are estimates for planning and education, not personalized advice, approvals or guaranteed outcomes."
        : "This is an educational calculation, not professional advice.",
    ],
    privacy:
      "This calculation runs entirely in your browser. The values you enter are not sent to ZappyKit.",
    faqs: [
      {
        q: "What formula is used?",
        a: `${spec.formula.expression}.${spec.formula.variables ? ` ${spec.formula.variables}.` : ""}`,
      },
      {
        q: "What assumptions does it make?",
        a: assumptions.length
          ? assumptions.join(" ")
          : "No assumptions beyond finite numeric input and the documented field limits.",
      },
      {
        q: "How precise is the result?",
        a: "Calculations use IEEE-754 double precision. Very large or very small values can lose precision, so the display rounds for readability.",
      },
      {
        q: "Can I use this through the API or MCP?",
        a: "Yes. The same calculator contract is published through the REST API, local and remote MCP servers, the SDKs and the CLI.",
      },
    ],
    calculator: {
      outputs: spec.outputs.map((output) => ({
        key: output.key,
        label: output.label,
        kind: output.kind,
        ...(output.unit ? { unit: output.unit } : {}),
        ...(output.format ? { format: output.format } : {}),
        ...(output.chart ? { chart: output.chart } : {}),
      })),
      formula: spec.formula.expression,
      assumptions: [...assumptions],
      ...(spec.fields.some((field) => field.key === "currency")
        ? { currencyField: "currency" }
        : {}),
      ...(spec.division === "finance" ? { finance: true } : {}),
    },
  };
}

export const calculatorToolUi: Record<string, ToolUiConfig> =
  Object.fromEntries(CALCULATORS.map((spec) => [spec.id, buildConfig(spec)]));
