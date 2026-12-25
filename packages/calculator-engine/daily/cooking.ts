/**
 * Cooking and food planning.
 *
 * Recipe scaling reuses the conversion engine's exact rational units for
 * kitchen volumes. Substitutions are common culinary ratios, not allergy or
 * medical advice; expiry dates are estimates, never food-safety guarantees.
 */
import { round, formatNumber } from "./types.ts";
import {
  compareIso,
  daysBetween,
  parseIsoDate,
  weekdayName,
  addDays,
} from "./calendar.ts";
import { parseClock, formatClock } from "./time.ts";
import { convertMeasurement } from "../conversion/core.ts";

export type RecipeIngredient = { name: string; quantity: number; unit: string };

/** Friendly cooking quantities: 1/4, 1/2, 3/4 where they fit, else decimals. */
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) throw new Error("Quantity must be finite.");
  const rounded = Math.round(value * 100) / 100;
  const whole = Math.floor(rounded);
  const fraction = rounded - whole;
  const table: [number, string][] = [
    [0.25, "1/4"],
    [0.5, "1/2"],
    [0.75, "3/4"],
    [0.33, "1/3"],
    [0.67, "2/3"],
  ];
  const match = table.find(([amount]) => Math.abs(fraction - amount) < 0.02);
  if (match) return `${whole > 0 ? `${whole} ` : ""}${match[1]}`;
  return formatNumber(rounded, rounded % 1 === 0 ? 0 : 2);
}

export function scaleRecipe(options: {
  originalServings: number;
  targetServings: number;
  ingredients: readonly RecipeIngredient[];
  originalCookMinutes?: number;
}): {
  factor: number;
  ingredients: {
    name: string;
    quantity: number;
    display: string;
    unit: string;
  }[];
  lines: string[];
  cookMinutesNote: string;
} {
  if (!(options.originalServings > 0) || !(options.targetServings > 0))
    throw new Error("Servings must be positive.");
  if (options.ingredients.length === 0)
    throw new Error("Add at least one ingredient.");
  const factor = options.targetServings / options.originalServings;
  const ingredients = options.ingredients.map((ingredient) => {
    if (!ingredient.name.trim())
      throw new Error("Every ingredient needs a name.");
    if (!(ingredient.quantity >= 0))
      throw new Error("Ingredient quantities must not be negative.");
    const quantity = round(ingredient.quantity * factor, 3);
    return {
      name: ingredient.name,
      quantity,
      display: `${formatQuantity(quantity)}${ingredient.unit ? ` ${ingredient.unit}` : ""}`,
      unit: ingredient.unit,
    };
  });
  return {
    factor: round(factor, 3),
    ingredients,
    lines: ingredients.map(
      (ingredient) => `${ingredient.name}: ${ingredient.display}`,
    ),
    cookMinutesNote:
      options.originalCookMinutes !== undefined
        ? `Keep the cooking time near ${options.originalCookMinutes} minutes: doubling a recipe does not double the time, but check doneness earlier.`
        : "Cook time and pan size do not scale linearly; check doneness rather than multiplying the time.",
  };
}

export type Substitution = {
  ingredient: string;
  reason: string;
  substitute: string;
  ratio: string;
  notes: string;
};

/**
 * Common culinary substitutions with ratios. These are general cooking
 * guidance from standard recipe references, not allergen or medical advice:
 * always check labels when an allergy is involved.
 */
export const SUBSTITUTIONS: readonly Substitution[] = [
  {
    ingredient: "butter",
    reason: "dairy-free",
    substitute: "vegetable oil",
    ratio: "1 cup → 3/4 cup",
    notes: "Use neutral oil for baking.",
  },
  {
    ingredient: "butter",
    reason: "dairy-free",
    substitute: "coconut oil",
    ratio: "1 cup → 3/4 cup",
    notes: "Adds a coconut flavor.",
  },
  {
    ingredient: "milk",
    reason: "dairy-free",
    substitute: "oat milk",
    ratio: "1:1",
    notes: "Works in most baking and sauces.",
  },
  {
    ingredient: "milk",
    reason: "dairy-free",
    substitute: "soy milk",
    ratio: "1:1",
    notes: "Closest protein content for baking.",
  },
  {
    ingredient: "buttermilk",
    reason: "pantry",
    substitute: "milk + lemon juice",
    ratio: "1 cup → 1 cup milk + 1 tbsp lemon juice",
    notes: "Rest five minutes before use.",
  },
  {
    ingredient: "heavy cream",
    reason: "pantry",
    substitute: "milk + butter",
    ratio: "1 cup → 3/4 cup milk + 1/4 cup butter",
    notes: "Will not whip.",
  },
  {
    ingredient: "egg",
    reason: "vegan",
    substitute: "flax egg",
    ratio: "1 egg → 1 tbsp ground flax + 3 tbsp water",
    notes: "Best in muffins and cookies.",
  },
  {
    ingredient: "egg",
    reason: "vegan",
    substitute: "mashed banana",
    ratio: "1 egg → 1/4 cup banana",
    notes: "Adds sweetness; good in pancakes.",
  },
  {
    ingredient: "all-purpose flour",
    reason: "gluten-free",
    substitute: "gluten-free flour blend",
    ratio: "1:1",
    notes: "Choose a blend with xanthan gum for baking.",
  },
  {
    ingredient: "soy sauce",
    reason: "gluten-free",
    substitute: "tamari",
    ratio: "1:1",
    notes: "Check the label for wheat.",
  },
  {
    ingredient: "cornstarch",
    reason: "pantry",
    substitute: "all-purpose flour",
    ratio: "1 tbsp → 2 tbsp flour",
    notes: "Cook longer to remove the flour taste.",
  },
  {
    ingredient: "baking powder",
    reason: "pantry",
    substitute: "baking soda + acid",
    ratio: "1 tsp → 1/4 tsp baking soda + 1/2 tsp vinegar",
    notes: "Use immediately.",
  },
  {
    ingredient: "honey",
    reason: "vegan",
    substitute: "maple syrup",
    ratio: "1:1",
    notes: "Thinner; reduce other liquid slightly.",
  },
  {
    ingredient: "sugar",
    reason: "pantry",
    substitute: "honey",
    ratio: "1 cup → 3/4 cup honey",
    notes: "Reduce liquid by about 2 tbsp and lower oven heat slightly.",
  },
  {
    ingredient: "lemon juice",
    reason: "pantry",
    substitute: "white vinegar",
    ratio: "1:1",
    notes: "Use half for delicate sauces.",
  },
  {
    ingredient: "mayonnaise",
    reason: "pantry",
    substitute: "plain yogurt",
    ratio: "1:1",
    notes: "Lighter flavor in dressings.",
  },
  {
    ingredient: "beef stock",
    reason: "vegetarian",
    substitute: "vegetable stock",
    ratio: "1:1",
    notes: "May need extra seasoning.",
  },
  {
    ingredient: "gelatin",
    reason: "vegetarian",
    substitute: "agar-agar",
    ratio: "1 tsp → 1/2 tsp agar",
    notes: "Agar sets firmer and needs boiling.",
  },
  {
    ingredient: "rice",
    reason: "pantry",
    substitute: "quinoa",
    ratio: "1:1 by volume",
    notes: "Adjust water and time.",
  },
  {
    ingredient: "pasta",
    reason: "gluten-free",
    substitute: "rice noodles",
    ratio: "1:1 by weight",
    notes: "Cook time is shorter.",
  },
];

export function substitutionOptions(options: {
  ingredient: string;
  reason: string;
  amount: number;
  unit: string;
}): {
  options: {
    substitute: string;
    ratio: string;
    notes: string;
    ingredientAmount: string;
  }[];
  known: boolean;
  disclaimer: string;
} {
  const ingredient = options.ingredient.trim().toLowerCase();
  if (!ingredient) throw new Error("Enter an ingredient.");
  if (!(options.amount >= 0)) throw new Error("Amount must not be negative.");
  const reason = options.reason.trim().toLowerCase();
  const matches = SUBSTITUTIONS.filter(
    (entry) =>
      entry.ingredient === ingredient &&
      (reason === "" || reason === "any" || entry.reason === reason),
  );
  const fallback =
    matches.length === 0
      ? SUBSTITUTIONS.filter((entry) => entry.ingredient === ingredient)
      : matches;
  return {
    options: fallback.map((entry) => ({
      substitute: entry.substitute,
      ratio: entry.ratio,
      notes: entry.notes,
      ingredientAmount: `${formatQuantity(options.amount)} ${options.unit} ${entry.ingredient}`,
    })),
    known: fallback.length > 0,
    disclaimer:
      "General cooking guidance only. For allergies or medical diets, verify every label and ask a professional.",
  };
}

/** Aggregate ingredient demand across a set of meals and people. */
export function groceryQuantities(options: {
  meals: readonly { meal: string; people: number }[];
  demands: readonly {
    meal: string;
    ingredient: string;
    perServing: number;
    unit: string;
  }[];
}): {
  items: { ingredient: string; quantity: number; unit: string }[];
  lines: string[];
  totalServings: number;
} {
  if (options.meals.length === 0) throw new Error("Add at least one meal.");
  const servings = new Map<string, number>();
  for (const meal of options.meals) {
    if (!meal.meal.trim()) throw new Error("Every meal needs a name.");
    if (!(meal.people > 0))
      throw new Error(`“${meal.meal}” needs a positive serving count.`);
    servings.set(
      meal.meal.trim().toLowerCase(),
      (servings.get(meal.meal.trim().toLowerCase()) ?? 0) + meal.people,
    );
  }
  const totals = new Map<string, { quantity: number; unit: string }>();
  for (const demand of options.demands) {
    const count = servings.get(demand.meal.trim().toLowerCase());
    if (count === undefined) continue;
    if (!(demand.perServing >= 0))
      throw new Error("Per-serving quantities must not be negative.");
    const key = `${demand.ingredient.trim().toLowerCase()}|${demand.unit.trim().toLowerCase()}`;
    const existing = totals.get(key) ?? {
      quantity: 0,
      unit: demand.unit.trim().toLowerCase(),
    };
    existing.quantity += count * demand.perServing;
    totals.set(key, existing);
  }
  const items = [...totals.entries()].map(([key, value]) => ({
    ingredient: key.split("|")[0]!,
    quantity: round(value.quantity, 3),
    unit: value.unit,
  }));
  return {
    items,
    lines: items.map(
      (item) =>
        `${item.ingredient}: ${formatQuantity(item.quantity)} ${item.unit}`,
    ),
    totalServings: [...servings.values()].reduce(
      (sum, value) => sum + value,
      0,
    ),
  };
}

/** Work backwards from a serve time to start each dish on time. */
export function cookingTimeline(options: {
  serveTime: string;
  dishes: readonly {
    dish: string;
    prepMinutes: number;
    cookMinutes: number;
    restMinutes: number;
  }[];
}): {
  entries: {
    dish: string;
    start: string;
    startSeconds: number;
    notes: string;
  }[];
  lines: string[];
  windowMinutes: number;
  firstStart: string;
} {
  if (options.dishes.length === 0) throw new Error("Add at least one dish.");
  if (options.dishes.length > 20)
    throw new Error("At most 20 dishes are supported.");
  const serve = parseClock(options.serveTime);
  const entries = options.dishes.map((dish) => {
    if (!dish.dish.trim()) throw new Error("Every dish needs a name.");
    for (const [label, value] of [
      ["Prep", dish.prepMinutes],
      ["Cook", dish.cookMinutes],
      ["Rest", dish.restMinutes],
    ] as const)
      if (!(value >= 0))
        throw new Error(`“${dish.dish}” ${label} must not be negative.`);
    const total = dish.prepMinutes + dish.cookMinutes + dish.restMinutes;
    const startSeconds = serve - total * 60;
    return {
      dish: dish.dish,
      start: formatClock(startSeconds, { seconds: false }),
      startSeconds,
      notes: `prep ${dish.prepMinutes}m, cook ${dish.cookMinutes}m, rest ${dish.restMinutes}m`,
    };
  });
  entries.sort((a, b) => a.startSeconds - b.startSeconds);
  return {
    entries,
    lines: entries.map(
      (entry) => `${entry.start}  start ${entry.dish} (${entry.notes})`,
    ),
    windowMinutes:
      Math.max(...entries.map((entry) => serve - entry.startSeconds)) / 60,
    firstStart: entries[0]!.start,
  };
}

export const FOOD_CATEGORIES = [
  "produce",
  "dairy",
  "protein",
  "grains",
  "pantry",
  "frozen",
  "leftovers",
] as const;

export function expiryStatus(options: {
  today: string;
  items: readonly { item: string; expires: string; category?: string }[];
  soonDays?: number;
}): {
  expired: string[];
  expiringSoon: string[];
  fresh: string[];
  sorted: { item: string; daysLeft: number; status: string }[];
  disclaimer: string;
} {
  parseIsoDate(options.today);
  const soon = Math.max(0, options.soonDays ?? 3);
  if (options.items.length === 0) throw new Error("Add at least one item.");
  const sorted = options.items
    .map((entry) => {
      if (!entry.item.trim()) throw new Error("Every item needs a name.");
      parseIsoDate(entry.expires);
      const daysLeft = daysBetween(options.today, entry.expires);
      return {
        item: entry.item,
        daysLeft,
        status:
          daysLeft < 0 ? "expired" : daysLeft <= soon ? "use soon" : "fresh",
      };
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);
  return {
    expired: sorted
      .filter((entry) => entry.status === "expired")
      .map((entry) => entry.item),
    expiringSoon: sorted
      .filter((entry) => entry.status === "use soon")
      .map((entry) => entry.item),
    fresh: sorted
      .filter((entry) => entry.status === "fresh")
      .map((entry) => entry.item),
    sorted,
    disclaimer:
      "Dates are estimates, not a food-safety guarantee. Check smell, texture and storage temperature; discard anything doubtful.",
  };
}

export function pantryStatus(options: {
  items: readonly {
    item: string;
    quantity: number;
    unit: string;
    expires?: string;
  }[];
  lowThreshold: number;
  today: string;
}): {
  low: string[];
  expired: string[];
  ok: string[];
  totalItems: number;
} {
  if (!(options.lowThreshold >= 0))
    throw new Error("Low-stock threshold must not be negative.");
  parseIsoDate(options.today);
  const low: string[] = [];
  const expired: string[] = [];
  const ok: string[] = [];
  for (const entry of options.items) {
    if (!entry.item.trim()) throw new Error("Every item needs a name.");
    if (!(entry.quantity >= 0))
      throw new Error(`“${entry.item}” quantity must not be negative.`);
    if (entry.expires && compareIso(entry.expires, options.today) < 0)
      expired.push(entry.item);
    else if (entry.quantity <= options.lowThreshold)
      low.push(`${entry.item} (${entry.quantity} ${entry.unit})`);
    else ok.push(entry.item);
  }
  return { low, expired, ok, totalItems: options.items.length };
}

/** Convert a kitchen volume using the shared conversion engine. */
export function kitchenVolume(
  value: number,
  from: string,
  to: string,
): {
  value: number;
  display: string;
  exact: string;
} {
  const result = convertMeasurement(value, "volume", from, to);
  return {
    value: result.value as number,
    display: result.display,
    exact: result.exact,
  };
}

/** Group meals by weekday for the weekly planner. */
export function mealPlanDays(options: {
  startDate: string;
  meals: readonly { day: string; meal: string; items: string }[];
}): {
  days: { date: string; weekday: string; meals: string[] }[];
  planned: number;
  empty: string[];
} {
  parseIsoDate(options.startDate);
  const names = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];
  const days = names.map((name, index) => {
    const date = addDays(options.startDate, index);
    const meals = options.meals
      .filter((meal) =>
        meal.day
          .trim()
          .toLowerCase()
          .startsWith(name.slice(0, 3).toLowerCase()),
      )
      .map((meal) => `${meal.meal}: ${meal.items}`);
    return { date, weekday: weekdayName(date) || name, meals };
  });
  return {
    days,
    planned: days.filter((day) => day.meals.length > 0).length,
    empty: days
      .filter((day) => day.meals.length === 0)
      .map((day) => day.weekday),
  };
}
