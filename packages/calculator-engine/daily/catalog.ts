import type { CalculatorSpec } from "../core/spec.ts";
import { dailyTimeSpecs } from "../groups/daily-time.ts";
import { dailyProductivitySpecs } from "../groups/daily-productivity.ts";
import { dailyCalendarSpecs } from "../groups/daily-calendar.ts";
import { dailyTravelSpecs } from "../groups/daily-travel.ts";
import { dailyShoppingSpecs } from "../groups/daily-shopping.ts";
import { dailyHouseholdSpecs } from "../groups/daily-household.ts";
import { dailyCookingSpecs } from "../groups/daily-cooking.ts";
import { dailyFamilySpecs } from "../groups/daily-family.ts";
import { dailyDecisionSpecs } from "../groups/daily-decisions.ts";
import { dailyDigitalSpecs } from "../groups/daily-digital.ts";

export type DailyReusedCapability = {
  specId: string;
  label: string;
  href: string;
  /** 0-based position inside the group, matching the product brief order. */
  position: number;
};

export type DailyGroup = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  expectedCount: number;
  specs: readonly CalculatorSpec[];
  /**
   * Capabilities already published elsewhere that this group reuses instead of
   * duplicating (for example the automotive Fuel Cost Calculator).
   */
  reused?: readonly DailyReusedCapability[];
};

/**
 * The 100-capability Daily catalog in the A–J order of the product brief.
 * The hub, registry, API, MCP, SDK and CLI all read this one list.
 */
export const DAILY_GROUPS: readonly DailyGroup[] = [
  {
    id: "A",
    name: "Time and clock utilities",
    shortName: "Time",
    description: "Stopwatches, timers, alarms, clocks and work-time math.",
    expectedCount: 15,
    specs: dailyTimeSpecs,
  },
  {
    id: "B",
    name: "Productivity and organization",
    shortName: "Productivity",
    description: "Planners, boards, habits, goals, focus and dashboards.",
    expectedCount: 15,
    specs: dailyProductivitySpecs,
  },
  {
    id: "C",
    name: "Calendar and event planning",
    shortName: "Calendar",
    description: "Calendars, birthdays, events, holidays, recurrence and ICS.",
    expectedCount: 10,
    specs: dailyCalendarSpecs,
  },
  {
    id: "D",
    name: "Travel and transportation",
    shortName: "Travel",
    description: "Trips, packing, budgets, fuel, mileage, parking and luggage.",
    expectedCount: 10,
    specs: dailyTravelSpecs,
    reused: [
      {
        specId: "fuel_cost_calculator",
        label: "Fuel Cost Calculator",
        href: "/calculators/fuel-cost",
        position: 4,
      },
    ],
  },
  {
    id: "E",
    name: "Shopping and consumer utilities",
    shortName: "Shopping",
    description:
      "Lists, unit prices, discounts, coupons, subscriptions and TCO.",
    expectedCount: 10,
    specs: dailyShoppingSpecs,
  },
  {
    id: "F",
    name: "Household and home management",
    shortName: "Household",
    description: "Inventory, maintenance, cleaning, moving and utility costs.",
    expectedCount: 10,
    specs: dailyHouseholdSpecs,
  },
  {
    id: "G",
    name: "Cooking and food planning",
    shortName: "Cooking",
    description:
      "Meal plans, recipes, substitutions, groceries, pantry and expiry.",
    expectedCount: 10,
    specs: dailyCookingSpecs,
  },
  {
    id: "H",
    name: "Family and social organization",
    shortName: "Family",
    description: "Schedules, chores, gifts, parties, weddings and group money.",
    expectedCount: 10,
    specs: dailyFamilySpecs,
  },
  {
    id: "I",
    name: "Decision-making utilities",
    shortName: "Decisions",
    description: "Weighted matrices, pros and cons, pickers and rankings.",
    expectedCount: 5,
    specs: dailyDecisionSpecs,
  },
  {
    id: "J",
    name: "Personal digital organization",
    shortName: "Digital",
    description: "Bookmarks, reading, watchlists, collections and file plans.",
    expectedCount: 5,
    specs: dailyDigitalSpecs,
  },
];

export const DAILY_SPECS: readonly CalculatorSpec[] = DAILY_GROUPS.flatMap(
  (group) => group.specs,
);

export type DailyCapability = {
  id: string;
  group: string;
  groupName: string;
  groupShortName: string;
  label: string;
  description: string;
  topic: string;
  specId: string;
  slug: string;
  href: string;
};

export const DAILY_CAPABILITIES: readonly DailyCapability[] =
  DAILY_GROUPS.flatMap((group) => {
    const reused = new Map(
      (group.reused ?? []).map((entry) => [entry.position, entry]),
    );
    const capabilities: DailyCapability[] = [];
    let specIndex = 0;
    for (let position = 0; position < group.expectedCount; position += 1) {
      const shared = reused.get(position);
      if (shared) {
        capabilities.push({
          id: `${group.id}${position + 1}`,
          group: group.id,
          groupName: group.name,
          groupShortName: group.shortName,
          label: shared.label,
          description:
            "Already published in the Utilora calculator directory; reused here instead of duplicated.",
          topic: "travel",
          specId: shared.specId,
          slug: shared.href.split("/").pop() ?? shared.specId,
          href: shared.href,
        });
        continue;
      }
      const spec = group.specs[specIndex];
      if (!spec)
        throw new Error(
          `Daily group ${group.id} is missing a capability at position ${position + 1}.`,
        );
      specIndex += 1;
      capabilities.push({
        id: `${group.id}${position + 1}`,
        group: group.id,
        groupName: group.name,
        groupShortName: group.shortName,
        label: spec.name,
        description: spec.description,
        topic: spec.topic,
        specId: spec.id,
        slug: spec.slug,
        href: `/daily/${spec.slug}`,
      });
    }
    return capabilities;
  });

export const DAILY_BY_ID: ReadonlyMap<string, CalculatorSpec> = new Map(
  DAILY_SPECS.map((spec) => [spec.id, spec]),
);
export const DAILY_BY_SLUG: ReadonlyMap<string, CalculatorSpec> = new Map(
  DAILY_SPECS.map((spec) => [spec.slug, spec]),
);

export function assertDailyCatalog(): number {
  const ids = new Set<string>();
  const slugs = new Set<string>();
  for (const group of DAILY_GROUPS) {
    const reused = group.reused?.length ?? 0;
    if (group.specs.length + reused !== group.expectedCount)
      throw new Error(
        `Daily group ${group.id} has ${group.specs.length + reused} capabilities; expected ${group.expectedCount}.`,
      );
    for (const spec of group.specs) {
      if (ids.has(spec.id))
        throw new Error(`Duplicate daily calculator id “${spec.id}”.`);
      if (slugs.has(spec.slug))
        throw new Error(`Duplicate daily calculator slug “${spec.slug}”.`);
      ids.add(spec.id);
      slugs.add(spec.slug);
    }
  }
  if (DAILY_CAPABILITIES.length !== 100)
    throw new Error(
      `Daily catalog has ${DAILY_CAPABILITIES.length} capabilities; expected 100.`,
    );
  return DAILY_CAPABILITIES.length;
}

export function dailyCapabilityBySpecId(id: string) {
  return DAILY_CAPABILITIES.find((capability) => capability.specId === id);
}

export function dailyGroupOf(specId: string) {
  return DAILY_GROUPS.find((group) =>
    group.specs.some((spec) => spec.id === specId),
  );
}
