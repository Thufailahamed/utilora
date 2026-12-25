import { inputNumber, inputString } from "../core/spec.ts";
import {
  cookingTimeline,
  expiryStatus,
  groceryQuantities,
  mealCost,
  mealPlanDays,
  multiTimerPlan,
  pantryStatus,
  parseDuration,
  scaleRecipe,
  SUBSTITUTIONS,
  substitutionOptions,
  round,
  formatDuration,
} from "../daily/index.ts";
import {
  FOOD_DISCLAIMER,
  booleanOutput,
  dailyCalculator,
  integerOutput,
  listOutput,
  moneyOutput,
  numberField,
  numberOutput,
  selectField,
  textField,
  textOutput,
} from "./daily-shared.ts";
import { CURRENCIES } from "../finance/types.ts";

const INGREDIENT_OPTIONS = [
  ...new Set(SUBSTITUTIONS.map((entry) => entry.ingredient)),
].sort();

export const dailyCookingSpecs = [
  dailyCalculator({
    id: "weekly_meal_planner",
    name: "Weekly Meal Planner",
    slug: "weekly-meal-planner",
    topic: "cooking",
    description:
      "Fill a Monday-to-Sunday meal plan, see which days are empty and list meals by day. The page saves and prints plans.",
    keywords: ["meal plan", "weekly menu", "meal prep"],
    formula: {
      id: "daily.meal_planner",
      expression: "day meals = entries matching the weekday",
      assumptions: [
        "Days are matched by their first three letters.",
        "Templates are general, not dietary advice.",
      ],
    },
    fields: [
      textField("startDate", "Week starts", "2026-12-21", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      numberField("householdSize", "Servings per meal", 2, { min: 1, max: 20 }),
      textField(
        "meals",
        "Meals",
        "Mon|Dinner|Lentil soup\nTue|Dinner|Tacos\nWed|Dinner|Pasta\nThu|Dinner|Rice bowls",
        {
          hint: "One per line: day | meal | items.",
        },
      ),
    ],
    outputs: [
      integerOutput("plannedDays", "Days planned"),
      listOutput("emptyDays", "Empty days"),
      integerOutput("mealCount", "Meals"),
      integerOutput("servings", "Total servings"),
      listOutput("days", "Plan"),
    ],
    example: {},
    compute: (input) => {
      const meals = inputString(input, "meals")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [day, meal, items] = line.split("|").map((cell) => cell.trim());
          if (!day || !meal || !items)
            throw new Error("Each meal needs “day | meal | items”.");
          return { day, meal, items };
        });
      const plan = mealPlanDays({
        startDate: inputString(input, "startDate"),
        meals,
      });
      const household = inputNumber(input, "householdSize");
      return {
        plannedDays: plan.planned,
        emptyDays: plan.empty,
        mealCount: meals.length,
        servings: meals.length * household,
        days: plan.days.map(
          (day) =>
            `${day.weekday} ${day.date}: ${day.meals.join(" · ") || "nothing planned"}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "recipe_organizer",
    name: "Recipe Organizer",
    slug: "recipe-organizer",
    topic: "cooking",
    description:
      "Organize recipes by category, spot quick options and see average cooking time. The page stores your collection locally.",
    keywords: ["recipes", "cookbook", "organizer"],
    formula: {
      id: "daily.recipe_organizer",
      expression: "average = Σ minutes / recipes",
      assumptions: ["Times are your estimates.", "Categories are yours."],
    },
    fields: [
      textField(
        "recipes",
        "Recipes",
        "Lentil soup|4|35|dinner|vegetarian\nPancakes|4|20|breakfast|quick\nTacos|2|25|dinner|family\nSmoothie|2|5|breakfast|quick",
        {
          hint: "One per line: name | servings | minutes | category | tags.",
        },
      ),
      numberField("quickMinutes", "Quick means under", 20, {
        min: 1,
        max: 240,
      }),
    ],
    outputs: [
      integerOutput("recipeCount", "Recipes"),
      numberOutput("averageMinutes", "Average minutes", "min"),
      integerOutput("quickCount", "Quick recipes"),
      textOutput("longest", "Longest recipe"),
      listOutput("byCategory", "By category"),
    ],
    example: {},
    compute: (input) => {
      const quickLimit = inputNumber(input, "quickMinutes");
      const recipes = inputString(input, "recipes")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, servings, minutes, category, tags] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !minutes)
            throw new Error("Each recipe needs “name | servings | minutes”.");
          return {
            name,
            servings: Number(servings ?? 1),
            minutes: Number(minutes),
            category: category || "uncategorized",
            tags: (tags ?? "")
              .split(/[,;]+/)
              .map((tag) => tag.trim())
              .filter(Boolean),
          };
        });
      if (recipes.length === 0) throw new Error("Add at least one recipe.");
      const byCategory = new Map<string, string[]>();
      for (const recipe of recipes)
        byCategory.set(recipe.category, [
          ...(byCategory.get(recipe.category) ?? []),
          recipe.name,
        ]);
      return {
        recipeCount: recipes.length,
        averageMinutes: round(
          recipes.reduce((sum, recipe) => sum + recipe.minutes, 0) /
            recipes.length,
          1,
        ),
        quickCount: recipes.filter((recipe) => recipe.minutes <= quickLimit)
          .length,
        longest: [...recipes].sort((a, b) => b.minutes - a.minutes)[0]!.name,
        byCategory: [...byCategory.entries()].map(
          ([category, names]) => `${category}: ${names.join(", ")}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "recipe_serving_adjuster",
    name: "Recipe Serving Adjuster",
    slug: "recipe-serving-adjuster",
    topic: "cooking",
    description:
      "Scale a recipe up or down to your serving count with friendly fractions and a reminder about cooking time.",
    keywords: ["recipe scale", "servings", "cooking"],
    formula: {
      id: "daily.recipe_scale",
      expression: "factor = target / original; quantity × factor",
      assumptions: [
        "Scaling is linear.",
        "Cook time and pan size do not scale linearly.",
        FOOD_DISCLAIMER,
      ],
    },
    fields: [
      numberField("originalServings", "Original servings", 4, {
        min: 1,
        max: 100,
      }),
      numberField("targetServings", "Target servings", 6, { min: 1, max: 200 }),
      numberField("cookMinutes", "Original cook time (min)", 30, {
        min: 0,
        max: 1440,
      }),
      textField(
        "ingredients",
        "Ingredients",
        "Onion|1|large\nOlive oil|2|tbsp\nLentils|200|g\nStock|800|ml",
        {
          hint: "One per line: ingredient | quantity | unit.",
        },
      ),
    ],
    outputs: [
      numberOutput("factor", "Scale factor", "×"),
      integerOutput("targetServings", "Target servings"),
      textOutput("cookNote", "Cooking time"),
      listOutput("ingredients", "Scaled ingredients"),
    ],
    example: {},
    compute: (input) => {
      const ingredients = inputString(input, "ingredients")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, quantity, unit] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !quantity)
            throw new Error("Each ingredient needs “name | quantity | unit”.");
          return { name, quantity: Number(quantity), unit: unit ?? "" };
        });
      const cookMinutes = inputNumber(input, "cookMinutes");
      const result = scaleRecipe({
        originalServings: inputNumber(input, "originalServings"),
        targetServings: inputNumber(input, "targetServings"),
        ingredients,
        originalCookMinutes: cookMinutes,
      });
      return {
        factor: result.factor,
        targetServings: Math.round(inputNumber(input, "targetServings")),
        cookNote: result.cookMinutesNote,
        ingredients: result.lines,
      };
    },
  }),

  dailyCalculator({
    id: "ingredient_substitution_reference",
    name: "Ingredient Substitution Reference",
    slug: "ingredient-substitution-reference",
    topic: "cooking",
    description:
      "Find common substitutions for an ingredient with ratios and notes, filtered by why you need one.",
    keywords: ["substitute", "ingredient swap", "vegan"],
    formula: {
      id: "daily.substitutions",
      expression: "match ingredient and reason",
      assumptions: [
        "Ratios are common culinary guidance from standard recipe practice.",
        "Allergy or medical diets need label checks and professional advice.",
      ],
    },
    fields: [
      selectField("ingredient", "Ingredient", "butter", INGREDIENT_OPTIONS),
      selectField("reason", "Why", "any", [
        "any",
        "dairy-free",
        "vegan",
        "gluten-free",
        "vegetarian",
        "pantry",
      ]),
      numberField("amount", "Amount", 1, { min: 0, max: 10000, step: 0.25 }),
      textField("unit", "Unit", "cup", { rows: 1 }),
    ],
    outputs: [
      integerOutput("optionCount", "Options"),
      booleanOutput("known", "Ingredient covered"),
      listOutput("options", "Substitutions"),
      textOutput("disclaimer", "Safety note"),
    ],
    example: {},
    compute: (input) => {
      const result = substitutionOptions({
        ingredient: inputString(input, "ingredient"),
        reason: inputString(input, "reason"),
        amount: inputNumber(input, "amount"),
        unit: inputString(input, "unit"),
      });
      return {
        optionCount: result.options.length,
        known: result.known,
        options: result.options.map(
          (option) =>
            `${option.substitute} · ${option.ratio} · ${option.notes}`,
        ),
        disclaimer: result.disclaimer,
      };
    },
  }),

  dailyCalculator({
    id: "kitchen_timer",
    name: "Kitchen Timer",
    slug: "kitchen-timer",
    topic: "cooking",
    description:
      "Run several cooking timers together, see which finishes first and the total kitchen time. The page rings each alarm.",
    keywords: ["kitchen timer", "cooking timer", "multiple timers"],
    formula: {
      id: "daily.kitchen_timer",
      expression: "remaining = endTimestamp − now",
      assumptions: [
        "Timers are timestamp-based so a background tab cannot drift them.",
        "Browser alarms are best-effort.",
        FOOD_DISCLAIMER,
      ],
    },
    fields: [
      textField("timers", "Timers", "Eggs|6:30\nRice|18\nOven|25", {
        hint: "One per line: label | duration (mm:ss, minutes, 1h30).",
      }),
    ],
    outputs: [
      integerOutput("timerCount", "Timers"),
      textOutput("nextAlert", "Next alert"),
      textOutput("totalLabel", "Total kitchen time"),
      listOutput("timers", "Timers"),
    ],
    example: {},
    compute: (input) => {
      const timers = inputString(input, "timers")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label, duration] = line.split("|").map((cell) => cell.trim());
          if (!label || !duration)
            throw new Error("Each timer needs “label | duration”.");
          return { label, seconds: parseDuration(duration) };
        });
      const plan = multiTimerPlan(timers);
      return {
        timerCount: timers.length,
        nextAlert: plan.order[0] ?? "None",
        totalLabel: formatDuration(plan.totalSeconds),
        timers: timers.map(
          (timer) => `${timer.label}: ${formatDuration(timer.seconds)}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "cooking_schedule_planner",
    name: "Cooking Schedule Planner",
    slug: "cooking-schedule-planner",
    topic: "cooking",
    description:
      "Work backwards from serve time: when to start each dish so everything lands together.",
    keywords: ["cooking schedule", "dinner timing", "serve time"],
    formula: {
      id: "daily.cooking_schedule",
      expression: "start = serve − (prep + cook + rest)",
      assumptions: [
        "Dishes are independent; equipment conflicts are not modelled.",
        "Times are yours.",
      ],
    },
    fields: [
      textField("serveTime", "Serve at", "18:30", { rows: 1, hint: "HH:MM" }),
      textField(
        "dishes",
        "Dishes",
        "Roast chicken|15|60|10\nPotatoes|10|35|0\nGravy|5|10|0",
        {
          hint: "One per line: dish | prep minutes | cook minutes | rest minutes.",
        },
      ),
    ],
    outputs: [
      textOutput("firstStart", "Start first at"),
      numberOutput("windowMinutes", "Kitchen window", "min"),
      listOutput("entries", "Start times"),
    ],
    example: {},
    compute: (input) => {
      const dishes = inputString(input, "dishes")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [dish, prep, cook, rest] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!dish || !prep || !cook)
            throw new Error("Each dish needs “dish | prep | cook | rest”.");
          return {
            dish,
            prepMinutes: Number(prep),
            cookMinutes: Number(cook),
            restMinutes: Number(rest ?? 0),
          };
        });
      const result = cookingTimeline({
        serveTime: inputString(input, "serveTime"),
        dishes,
      });
      return {
        firstStart: result.firstStart,
        windowMinutes: round(result.windowMinutes, 0),
        entries: result.lines,
      };
    },
  }),

  dailyCalculator({
    id: "grocery_quantity_planner",
    name: "Grocery Quantity Planner",
    slug: "grocery-quantity-planner",
    topic: "cooking",
    description:
      "Aggregate ingredient quantities across meals and serving counts into one grocery list.",
    keywords: ["grocery quantities", "meal prep", "shopping"],
    formula: {
      id: "daily.grocery_quantities",
      expression: "quantity = Σ servings(meal) × perServing",
      assumptions: [
        "Per-serving amounts are yours.",
        "Same ingredient and unit lines are merged.",
      ],
    },
    fields: [
      textField("meals", "Meals", "Tacos|4\nSoup|6\nTacos|2", {
        hint: "One per line: meal | people served.",
      }),
      textField(
        "demands",
        "Ingredient demands",
        "Tacos|tortillas|2|pieces\nTacos|cheese|30|g\nSoup|lentils|80|g\nSoup|stock|250|ml",
        {
          hint: "One per line: meal | ingredient | per serving | unit.",
        },
      ),
    ],
    outputs: [
      integerOutput("totalServings", "Total servings"),
      integerOutput("ingredientLines", "Ingredient lines"),
      listOutput("lines", "Grocery quantities"),
    ],
    example: {},
    compute: (input) => {
      const meals = inputString(input, "meals")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [meal, people] = line.split("|").map((cell) => cell.trim());
          if (!meal || !people)
            throw new Error("Each meal needs “meal | people”.");
          return { meal, people: Number(people) };
        });
      const demands = inputString(input, "demands")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [meal, ingredient, perServing, unit] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!meal || !ingredient || !perServing)
            throw new Error(
              "Each demand needs “meal | ingredient | amount | unit”.",
            );
          return {
            meal,
            ingredient,
            perServing: Number(perServing),
            unit: unit ?? "unit",
          };
        });
      const result = groceryQuantities({ meals, demands });
      return {
        totalServings: result.totalServings,
        ingredientLines: result.items.length,
        lines: result.lines,
      };
    },
  }),

  dailyCalculator({
    id: "meal_cost_calculator",
    name: "Meal Cost Calculator",
    slug: "meal-cost-calculator",
    topic: "cooking",
    description:
      "Cost a meal from package prices and the amount actually used, with cost per serving.",
    keywords: ["meal cost", "recipe cost", "budget cooking"],
    formula: {
      id: "daily.meal_cost",
      expression: "cost = packagePrice × used / packageQty",
      assumptions: [
        "A line cannot use more than one package; split it instead.",
        "Prices are yours.",
      ],
    },
    fields: [
      numberField("servings", "Servings", 4, { min: 1, max: 100 }),
      textField(
        "ingredients",
        "Ingredients",
        "Pasta|2.2|500|350\nTomato sauce|3.5|400|250\nCheese|5|200|80",
        {
          hint: "One per line: ingredient | package price | package size | amount used.",
        },
      ),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("total", "Total cost"),
      moneyOutput("perServing", "Per serving"),
      listOutput("lines", "Ingredient costs"),
    ],
    example: {},
    compute: (input) => {
      const ingredients = inputString(input, "ingredients")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, packagePrice, packageQty, usedQty] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !packagePrice || !packageQty || !usedQty)
            throw new Error(
              "Each ingredient needs “name | price | size | used”.",
            );
          return {
            name,
            packagePrice: Number(packagePrice),
            packageQty: Number(packageQty),
            usedQty: Number(usedQty),
          };
        });
      const result = mealCost({
        servings: inputNumber(input, "servings"),
        ingredients,
      });
      return {
        total: result.total,
        perServing: result.perServing,
        lines: result.lines.map((line) => `${line.name}: ${line.cost}`),
      };
    },
  }),

  dailyCalculator({
    id: "pantry_inventory_tracker",
    name: "Pantry Inventory Tracker",
    slug: "pantry-inventory-tracker",
    topic: "cooking",
    description:
      "Track pantry stock, flag low items and expired dates, and keep a use-first list. Stored locally on the page.",
    keywords: ["pantry", "inventory", "stock"],
    formula: {
      id: "daily.pantry",
      expression: "low when quantity ≤ threshold",
      assumptions: ["Dates are estimates you enter.", FOOD_DISCLAIMER],
    },
    fields: [
      textField(
        "items",
        "Items",
        "Rice|1.5|kg|2027-08-01\nOlive oil|0.2|L|2027-02-01\nOats|2|kg|2026-11-30\nHoney|0.5|kg|",
        {
          hint: "One per line: item | quantity | unit | expires (optional).",
        },
      ),
      numberField("lowThreshold", "Low-stock threshold", 0.5, {
        min: 0,
        max: 1e6,
        step: 0.1,
      }),
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
    ],
    outputs: [
      integerOutput("totalItems", "Items"),
      integerOutput("lowCount", "Low stock"),
      integerOutput("expiredCount", "Expired"),
      listOutput("low", "Low stock"),
      listOutput("expired", "Expired"),
    ],
    example: {},
    compute: (input) => {
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [item, quantity, unit, expires] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!item || !quantity)
            throw new Error("Each item needs “item | quantity | unit”.");
          return {
            item,
            quantity: Number(quantity),
            unit: unit ?? "",
            expires: expires || undefined,
          };
        });
      const result = pantryStatus({
        items,
        lowThreshold: inputNumber(input, "lowThreshold"),
        today: inputString(input, "today"),
      });
      return {
        totalItems: result.totalItems,
        lowCount: result.low.length,
        expiredCount: result.expired.length,
        low: result.low,
        expired: result.expired,
      };
    },
  }),

  dailyCalculator({
    id: "food_expiry_tracker",
    name: "Food Expiry Tracker",
    slug: "food-expiry-tracker",
    topic: "cooking",
    description:
      "Sort food by expiry date, see what has expired and what needs using soon. Not a food-safety guarantee.",
    keywords: ["expiry", "food waste", "use first"],
    formula: {
      id: "daily.expiry",
      expression: "daysLeft = expires − today",
      assumptions: [
        "Dates are printed or estimated dates you enter.",
        FOOD_DISCLAIMER,
      ],
    },
    fields: [
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField(
        "items",
        "Food",
        "Milk|2026-12-25|dairy\nSpinach|2026-12-24|produce\nYogurt|2026-12-30|dairy\nLeftovers|2026-12-22|leftovers",
        {
          hint: "One per line: item | expires | category.",
        },
      ),
      numberField("soonDays", "Use-soon window (days)", 3, {
        min: 0,
        max: 30,
        step: 1,
      }),
    ],
    outputs: [
      integerOutput("expiredCount", "Expired"),
      integerOutput("soonCount", "Use soon"),
      integerOutput("freshCount", "Fresh"),
      listOutput("expired", "Expired"),
      listOutput("useSoon", "Use soon"),
      textOutput("disclaimer", "Safety note"),
    ],
    example: {},
    compute: (input) => {
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [item, expires, category] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!item || !expires)
            throw new Error("Each food item needs “item | expires”.");
          return { item, expires, category: category ?? "" };
        });
      const result = expiryStatus({
        today: inputString(input, "today"),
        items,
        soonDays: inputNumber(input, "soonDays"),
      });
      return {
        expiredCount: result.expired.length,
        soonCount: result.expiringSoon.length,
        freshCount: result.fresh.length,
        expired: result.expired,
        useSoon: result.expiringSoon,
        disclaimer: result.disclaimer,
      };
    },
  }),
];
