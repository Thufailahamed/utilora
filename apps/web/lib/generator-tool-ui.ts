import {
  GENERATOR_GROUPS,
  generatorCapabilitiesForTool,
  type GeneratorCapabilityUi,
} from "@utilora/text-engine/generator";
import type { ToolUiConfig } from "./tool-ui";

function capabilityUi(
  capability: ReturnType<typeof generatorCapabilitiesForTool>[number],
): GeneratorCapabilityUi {
  return {
    id: capability.id,
    label: capability.label,
    description: capability.description,
    fields: [...capability.fields],
    example: { ...capability.example },
    assumptions: [...capability.assumptions],
    formats: [...capability.formats],
  };
}

const groupLimitations: Record<string, string[]> = {
  A: [
    "Always scan an exported QR or barcode with the target reader before printing.",
    "Retail barcodes need a registered GS1 company prefix. Generating a pattern does not register a product identifier.",
    "Logos and low-contrast colours can stop QR scanners; keep a wide quiet zone and use error correction H with logos.",
  ],
  B: [
    "Generated passwords, PINs and tokens are shown once and are not saved. Copy them into a password manager.",
    "Seeded random values are reproducible and must never be used for passwords or tokens.",
    "Entropy estimates assume an attacker knows the generation settings.",
  ],
  C: [
    "Generated visuals are original procedural SVG. Check colour contrast and legibility in the final context.",
    "PNG export of visual assets happens in your browser; the engine output is SVG plus CSS/JSON where relevant.",
    "Generated monograms and brand marks are starting points, not trademark-cleared identities.",
  ],
  D: [
    "Business, brand and domain name availability and trademark status are not verified.",
    "Lorem ipsum and random text are placeholders, not meaningful copy.",
    "Character names are fictional and may coincide with real people.",
  ],
  E: [
    "All generated records are synthetic. They are not real people, addresses or contact details.",
    "Emails use reserved example domains and phone-style values use fictional ranges.",
    "Schema and SQL outputs are starting points. Review constraints, indexes and escaping before using them in production.",
  ],
  F: [
    "These are general templates, not legal, tax or accounting advice. Local rules differ and totals are arithmetic on your inputs.",
    "Draft documents stay editable and are clearly marked. Review every document before issuing it.",
    "PDF export is generated from the printable HTML by the shared PDF engine; complex layouts may paginate differently.",
  ],
  G: [
    "Puzzles are validated before output, but a teacher should still review a worksheet before printing.",
    "Sudoku difficulty is based on the number of givens, not on a human solving-technique rating.",
    "Answer keys are generated from the same questions and match the worksheet.",
  ],
  H: [
    "Seeded picks are reproducible and are not cryptographically secure.",
    "Tournament simulations and team splits are random aids, not fair-play or scheduling guarantees.",
    "Dice and coins are modelled as fair unless a modifier is part of the notation.",
  ],
};

const groupHowTo: Record<string, string[]> = {
  A: [
    "Choose a QR or barcode capability.",
    "Enter the content or payload fields, then adjust size, colours and error correction.",
    "Generate, scan the preview with a phone, and download SVG or PNG.",
  ],
  B: [
    "Choose a password, identifier or randomiser.",
    "Configure length, character sets or seeds.",
    "Generate, then copy the value into your password manager or test fixture.",
  ],
  C: [
    "Choose a visual generator.",
    "Pick colours, sizes and a seed, then watch the live preview.",
    "Download the SVG, CSS or JSON for your design.",
  ],
  D: [
    "Choose a text or naming generator.",
    "Set counts, style and a seed for reproducible output.",
    "Copy or download the generated list.",
  ],
  E: [
    "Choose a mock-data capability.",
    "Describe fields as name:type pairs and choose a record count and seed.",
    "Inspect the table, then export JSON, CSV, XML, SQL or HTML.",
  ],
  F: [
    "Choose a document type and fill in company, client and line items.",
    "Adjust tax, discount, currency and notes while checking the live preview.",
    "Download the printable HTML or PDF, or print directly.",
  ],
  G: [
    "Choose a worksheet or puzzle.",
    "Configure difficulty, word lists or counts and keep a seed for a repeatable sheet.",
    "Preview the printable page, then download the HTML/PDF with or without answers.",
  ],
  H: [
    "Choose a picker, team, wheel, dice or printable.",
    "Enter your list or options and keep or clear the seed.",
    "Generate and share the result or download the printable export.",
  ],
};

function groupConfig(group: (typeof GENERATOR_GROUPS)[number]): ToolUiConfig {
  const capabilities = generatorCapabilitiesForTool(group.toolId).map(
    capabilityUi,
  );
  return {
    layout: "generator",
    inputTitle: `${group.name} generator`,
    inputDescription: group.description,
    resultTitle: "Generated result",
    runLabel: "Generate",
    modeFields: ["capability"],
    fieldUi: {},
    examples: capabilities.slice(0, 3).map((capability) => ({
      label: capability.label,
      inputs: { capability: capability.id, ...capability.example },
    })),
    howTo: groupHowTo[group.id] ?? [],
    limitations: groupLimitations[group.id] ?? [],
    privacy:
      "Generation runs in your browser. Generated passwords, tokens, documents and datasets are not attached to analytics or saved automatically. Downloads and saved settings are explicit actions on this device.",
    faqs: [
      {
        q: "Can I reproduce the same output later?",
        a: "For generators with a seed field, yes: the same settings and seed produce the same output. Password, token and identifier generators deliberately ignore seeds and use secure randomness.",
      },
      {
        q: "Can I use this through MCP, the API, the SDK or the CLI?",
        a: "Yes. The eight generator groups are canonical registry tools, so authenticated API, MCP, SDK and CLI clients use the same typed contracts as this page. Generated secrets and documents are returned only to the caller and are not logged.",
      },
      {
        q: "Is the output ready for production?",
        a: "Treat generated codes, documents, datasets and puzzles as drafts. Scan codes, review documents and validate data before publishing or printing.",
      },
    ],
    generator: {
      group: group.id,
      groupName: group.name,
      capabilities,
    },
  };
}

export const generatorToolUi: Record<string, ToolUiConfig> = Object.fromEntries(
  GENERATOR_GROUPS.map((group) => [group.toolId, groupConfig(group)]),
);
