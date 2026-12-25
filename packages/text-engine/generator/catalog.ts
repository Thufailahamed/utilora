/** Canonical Phase 9 generator capability catalog. */
import type {
  GeneratorCapability,
  GeneratorGroup,
  GeneratorInput,
  GeneratorOutput,
} from "./types.ts";
import { CODES_CAPABILITIES } from "./capabilities/codes.ts";
import { RANDOM_CAPABILITIES } from "./capabilities/random.ts";
import { DESIGN_CAPABILITIES } from "./capabilities/design.ts";
import { TEXT_CAPABILITIES } from "./capabilities/text.ts";
import { DATA_CAPABILITIES } from "./capabilities/data.ts";
import { DOCUMENT_CAPABILITIES } from "./capabilities/documents.ts";
import { EDUCATION_CAPABILITIES } from "./capabilities/education.ts";
import { EVERYDAY_CAPABILITIES } from "./capabilities/everyday.ts";

export const GENERATOR_GROUPS: readonly GeneratorGroup[] = [
  {
    id: "A",
    name: "QR codes and barcodes",
    shortName: "Codes",
    toolId: "generator_codes",
    slug: "codes",
    description:
      "Generate QR codes for links, Wi-Fi, contacts, events and messages, plus Code 128, EAN-13, UPC-A and Code 39 barcodes.",
    topic: "codes",
  },
  {
    id: "B",
    name: "Passwords, identifiers and randomisation",
    shortName: "Random",
    toolId: "generator_random",
    slug: "random",
    description:
      "Create secure passwords, passphrases, PINs, UUIDs, ULIDs, API tokens and random values.",
    topic: "random",
  },
  {
    id: "C",
    name: "Design and visual assets",
    shortName: "Design",
    toolId: "generator_design",
    slug: "design",
    description:
      "Build colour palettes, gradients, mesh gradients, SVG patterns, blobs, avatars, monograms and icons.",
    topic: "design",
  },
  {
    id: "D",
    name: "Text and naming",
    shortName: "Text",
    toolId: "generator_text",
    slug: "naming",
    description:
      "Generate lorem ipsum, random words, sentences and paragraphs, usernames, business, brand, project and domain names and character names.",
    topic: "naming",
  },
  {
    id: "E",
    name: "Developer and mock data",
    shortName: "Data",
    toolId: "generator_data",
    slug: "mock-data",
    description:
      "Generate mock JSON, CSV, XML and SQL, synthetic profiles, test datasets, placeholder images and API responses.",
    topic: "mock-data",
  },
  {
    id: "F",
    name: "Business and documents",
    shortName: "Documents",
    toolId: "generator_documents",
    slug: "documents",
    description:
      "Draft invoices, quotations, receipts, letters, agendas, minutes, proposals, certificates and business cards.",
    topic: "documents",
  },
  {
    id: "G",
    name: "Education and productivity",
    shortName: "Education",
    toolId: "generator_education",
    slug: "education",
    description:
      "Create flashcards, multiplication and arithmetic worksheets, spelling practice, word searches, crosswords, Sudoku, timetables, study schedules and checklists.",
    topic: "education",
  },
  {
    id: "H",
    name: "Everyday and creative",
    shortName: "Everyday",
    toolId: "generator_everyday",
    slug: "everyday",
    description:
      "Pick names, split teams, seed tournament brackets, spin wheels, roll dice, flip coins, make decisions, seat guests and print calendars and habit trackers.",
    topic: "everyday",
  },
];

const byGroup: Record<GeneratorGroup["id"], CapabilityDraft[]> = {
  A: CODES_CAPABILITIES,
  B: RANDOM_CAPABILITIES,
  C: DESIGN_CAPABILITIES,
  D: TEXT_CAPABILITIES,
  E: DATA_CAPABILITIES,
  F: DOCUMENT_CAPABILITIES,
  G: EDUCATION_CAPABILITIES,
  H: EVERYDAY_CAPABILITIES,
};

type CapabilityDraft = Omit<GeneratorCapability, "group" | "toolId">;

export const GENERATOR_CAPABILITIES: readonly GeneratorCapability[] =
  GENERATOR_GROUPS.flatMap((group) =>
    byGroup[group.id].map((draft) => ({
      ...draft,
      group: group.id,
      toolId: group.toolId,
    })),
  );

export function assertGeneratorCatalog(): void {
  if (GENERATOR_CAPABILITIES.length !== 100)
    throw new Error(
      `The generator catalog must contain 100 capabilities (found ${GENERATOR_CAPABILITIES.length}).`,
    );
  const ids = new Set<string>();
  for (const capability of GENERATOR_CAPABILITIES) {
    if (ids.has(capability.id))
      throw new Error(`Duplicate generator capability id "${capability.id}".`);
    ids.add(capability.id);
    if (!GENERATOR_GROUPS.some((group) => group.toolId === capability.toolId))
      throw new Error(`Capability ${capability.id} has an unknown tool.`);
    const fieldKeys = new Set<string>();
    for (const field of capability.fields) {
      if (fieldKeys.has(field.key))
        throw new Error(
          `Capability ${capability.id} repeats field "${field.key}".`,
        );
      fieldKeys.add(field.key);
    }
  }
}

export function getGeneratorCapability(id: string): GeneratorCapability {
  const capability = GENERATOR_CAPABILITIES.find((item) => item.id === id);
  if (!capability) throw new Error(`Unknown generator capability "${id}".`);
  return capability;
}

export function generatorCapabilitiesForTool(
  toolId: string,
): GeneratorCapability[] {
  return GENERATOR_CAPABILITIES.filter((item) => item.toolId === toolId);
}

export async function runGeneratorCapability(
  id: string,
  input: GeneratorInput,
): Promise<GeneratorOutput> {
  const capability = getGeneratorCapability(id);
  const output = await capability.handler(input);
  if (!output || typeof output.output !== "string")
    throw new Error(`Capability ${id} returned an invalid result.`);
  return output;
}

export const GENERATOR_TOOL_IDS = GENERATOR_GROUPS.map((group) => group.toolId);
