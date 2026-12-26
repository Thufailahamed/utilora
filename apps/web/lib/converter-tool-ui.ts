import {
  CONVERTER_GROUPS,
  converterUiForTool,
  exampleForCapability,
} from "@utilora/calculator-engine/conversion";
import type { ToolUiConfig } from "./tool-ui";

function groupConfig(group: (typeof CONVERTER_GROUPS)[number]): ToolUiConfig {
  const capabilities = converterUiForTool(group.toolId);
  const examples = capabilities.slice(0, 3).map((capability) => {
    const request = exampleForCapability(
      // The capability is in this tool by construction.
      {
        id: capability.id,
        group: group.id,
        label: capability.label,
        converter: capability.converter,
        from: capability.defaultFrom,
        to: capability.defaultTo,
        context: [],
        toolId: group.toolId,
        groupSlug: group.slug,
      },
    );
    return {
      label: capability.label,
      inputs: request as unknown as Record<string, unknown>,
    };
  });
  return {
    layout: "converter",
    inputTitle: `${group.name} conversion`,
    inputDescription: group.description,
    resultTitle: "Converted result",
    runLabel: "Convert",
    modeFields: ["capability"],
    fieldUi: {
      value: {
        hint: "Enter a number, or text for base, timestamp and coordinate conversions.",
      },
      from: { hint: "Type to search the supported units." },
      to: { hint: "Type to search the supported units." },
    },
    examples,
    howTo: [
      "Choose a conversion, or start from a searchable unit pair.",
      "Enter the value and any context the conversion needs, such as density, molar mass, PPI or a date.",
      "The result updates instantly. Open the formula, steps and conversion table to check it.",
    ],
    limitations: [
      "Unit factors and assumptions are listed below each result. Context-dependent conversions never guess a missing density, molar mass, PPI or rate.",
      "US customary and imperial units with the same name are different sizes and are labelled separately.",
      "Currency rates are network-dependent and show the provider and rate date; they are not trading quotes.",
      "Very large or very small results may be displayed in scientific notation.",
    ],
    privacy:
      group.id === "L"
        ? "Conversions run in your browser. Currency conversion contacts the exchange-rate provider only when you run it; no API key is exposed. Explicitly supplied rates stay local."
        : "Conversions run entirely in your browser. Values, units and context are not sent to ZappyKit.",
    faqs: [
      {
        q: "Why do I need a density, molar mass or PPI?",
        a: "Some conversions cross different physical dimensions. A volume can only become a mass when density is known, and pixels only become centimetres when PPI is known. The converter asks instead of inventing a value.",
      },
      {
        q: "Are US and imperial gallons the same?",
        a: "No. One US gallon is 3.785411784 L and one imperial gallon is 4.54609 L. They are separate units in this converter.",
      },
      {
        q: "Can I use this through the API or MCP?",
        a: "Yes. Each converter is a published registry tool, so it is available through the REST API, MCP servers, SDKs and CLI subject to the usual authentication and quotas.",
      },
    ],
    converter: {
      group: group.id,
      groupName: group.name,
      capabilities,
    },
  };
}

const advanced: Record<string, ToolUiConfig> = {
  convert_units: {
    layout: "text",
    inputTitle: "Universal conversion",
    inputDescription:
      "Type a conversion in plain language, such as 100 cm to inches, 5 feet 10 inches to cm, 250 MB to GB or 3 cups of flour to grams.",
    resultTitle: "Converted result",
    runLabel: "Convert",
    modeFields: [],
    fieldUi: {
      query: {
        hint: "Examples: 25 Celsius to Fahrenheit · 1 acre to perches · 255 decimal to hex",
      },
    },
    examples: [
      {
        label: "100 cm to inches",
        inputs: {
          query: "100 cm to inches",
          precision: 6,
          notation: "auto",
          locale: "en-US",
        },
      },
      {
        label: "5 feet 10 inches to cm",
        inputs: {
          query: "5 feet 10 inches to cm",
          precision: 6,
          notation: "auto",
          locale: "en-US",
        },
      },
      {
        label: "3 cups of flour to grams",
        inputs: {
          query: "3 cups of flour to grams",
          precision: 6,
          notation: "auto",
          locale: "en-US",
        },
      },
    ],
    howTo: [
      "Type a value with its unit, the word to (or in), and the target unit.",
      "Use a named ingredient for cooking conversions, for example 3 cups of flour to grams.",
      "Run the conversion. The parser is deterministic and does not call an AI service.",
    ],
    limitations: [
      "The parser understands unit names, symbols and common aliases. Ambiguous bare words may need a unit symbol.",
      "Context-dependent conversions still require a known ingredient density or a dedicated converter.",
    ],
    privacy:
      "Parsing and conversion run in your browser. The text is not sent to ZappyKit.",
    faqs: [
      {
        q: "Does this use an AI model?",
        a: "No. The expression parser is deterministic and local; no AI API is needed for ordinary conversion expressions.",
      },
      {
        q: "Can I convert a list?",
        a: "Use the batch converter for a list of values, or the multi-unit converter to turn one value into several units.",
      },
    ],
  },
  convert_multiple_units: {
    layout: "text",
    inputTitle: "Multi-unit conversion",
    inputDescription:
      "Convert one value into several compatible units at once.",
    resultTitle: "Converted values",
    runLabel: "Convert to all units",
    modeFields: [],
    fieldUi: {
      targets: { hint: "Comma-separated unit ids, for example m,mi,ft" },
    },
    examples: [
      {
        label: "1 km to m, mi and ft",
        inputs: {
          value: 1,
          from: "km",
          targets: "m,mi,ft",
          precision: 6,
          locale: "en-US",
        },
      },
    ],
    howTo: [
      "Enter the value and source unit.",
      "List target units separated by commas.",
      "Run once to see every compatible result.",
    ],
    limitations: [
      "All targets must belong to the same measurement family as the source.",
      "At most 20 targets and 500 batch values are accepted.",
    ],
    privacy: "Runs locally in your browser.",
    faqs: [
      {
        q: "Can I mix length and mass?",
        a: "No. Incompatible dimensions are rejected rather than guessed.",
      },
    ],
  },
  batch_convert_units: {
    layout: "text",
    inputTitle: "Batch conversion",
    inputDescription:
      "Convert many values with one capability and export the results as CSV.",
    resultTitle: "Batch results",
    runLabel: "Convert batch",
    modeFields: [],
    fieldUi: {
      values: { rows: 6, hint: "One value per line, or comma-separated." },
    },
    examples: [
      {
        label: "Kilometres to miles",
        inputs: {
          capability: "a_length",
          values: "1\n2\n5\n10",
          from: "km",
          to: "mi",
          precision: 6,
        },
      },
    ],
    howTo: [
      "Choose a capability id.",
      "Paste values, one per line or comma-separated.",
      "Convert and copy or download the CSV.",
    ],
    limitations: [
      "Up to 500 values per run.",
      "Invalid rows are reported separately and do not stop valid rows.",
    ],
    privacy: "Runs locally in your browser.",
    faqs: [
      {
        q: "Is CSV formula injection handled?",
        a: "CSV cells are neutralised when they begin with a spreadsheet formula character.",
      },
    ],
  },
  conversion_table: {
    layout: "text",
    inputTitle: "Conversion table",
    inputDescription:
      "Generate a table over a numeric range with a fixed step.",
    resultTitle: "Conversion table",
    runLabel: "Generate table",
    modeFields: [],
    fieldUi: {},
    examples: [
      {
        label: "Celsius to Fahrenheit, 0–100 by 20",
        inputs: {
          capability: "a_temperature",
          start: 0,
          end: 100,
          step: 20,
          from: "C",
          to: "F",
          precision: 3,
        },
      },
    ],
    howTo: [
      "Choose a capability.",
      "Set start, end and step.",
      "Generate and export the CSV.",
    ],
    limitations: [
      "Up to 500 rows per table.",
      "The step must move from start toward end.",
    ],
    privacy: "Runs locally in your browser.",
    faqs: [
      {
        q: "Can I use negative ranges?",
        a: "Yes, as long as the step moves toward the end value.",
      },
    ],
  },
  unit_registry: {
    layout: "text",
    inputTitle: "Unit registry",
    inputDescription:
      "List supported units, inspect a definition or retrieve a conversion factor.",
    resultTitle: "Registry result",
    runLabel: "Look up",
    modeFields: ["mode"],
    fieldUi: {
      quantity: { hint: "For example length, volume or pressure." },
      unit: { hint: "For example mi, galUS or psi." },
    },
    examples: [
      {
        label: "Mile definition",
        inputs: { mode: "define", quantity: "length", unit: "mi" },
      },
      { label: "Length units", inputs: { mode: "list", quantity: "length" } },
    ],
    howTo: [
      "Choose list, define or factor.",
      "Optionally narrow to a quantity and unit.",
      "Run the lookup.",
    ],
    limitations: ["The registry exposes published units only."],
    privacy: "Runs locally in your browser.",
    faqs: [
      {
        q: "Why are factors shown as fractions?",
        a: "Exact rational factors are preserved instead of being rounded to a binary float.",
      },
    ],
  },
};

export const converterToolUi: Record<string, ToolUiConfig> = {
  ...Object.fromEntries(
    CONVERTER_GROUPS.map((group) => [group.toolId, groupConfig(group)]),
  ),
  ...advanced,
};

// Keep the serialisable catalog honest if a group is added later.
if (Object.keys(converterToolUi).length !== CONVERTER_GROUPS.length + 5)
  throw new Error(
    "Converter UI catalog is out of sync with the converter tools.",
  );
