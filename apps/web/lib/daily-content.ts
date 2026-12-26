/**
 * Hub content for ZappyKit Daily: collections, education and quick timers.
 * Kept free of engine imports so category pages stay light.
 */

/* ------------------------------ hub collections ----------------------------- */

export type DailyCollection = {
  id: string;
  label: string;
  description: string;
  toolIds: string[];
};

export const DAILY_COLLECTIONS: DailyCollection[] = [
  {
    id: "focus",
    label: "Focus & time",
    description: "Timers, stopwatches and a clean work session.",
    toolIds: [
      "pomodoro_timer",
      "online_stopwatch",
      "focus_session_tracker",
      "time_blocking_planner",
      "presentation_timer",
    ],
  },
  {
    id: "week",
    label: "The week ahead",
    description: "Plan the days, the meals and the chores.",
    toolIds: [
      "weekly_planner",
      "weekly_meal_planner",
      "cleaning_schedule_planner",
      "household_chore_planner",
      "todo_list",
    ],
  },
  {
    id: "money",
    label: "Everyday money",
    description: "Shopping, subscriptions and group expenses.",
    toolIds: [
      "shopping_list",
      "unit_price_comparison",
      "subscription_tracker",
      "group_expense_organizer",
      "gift_budget_planner",
    ],
  },
  {
    id: "travel",
    label: "Travel kit",
    description: "Pack, budget, plan and weigh.",
    toolIds: [
      "travel_packing_checklist",
      "travel_budget_planner",
      "trip_itinerary_builder",
      "luggage_weight_planner",
      "road_trip_planner",
    ],
  },
  {
    id: "home",
    label: "Home admin",
    description: "Inventory, maintenance and utilities.",
    toolIds: [
      "household_inventory_tracker",
      "home_maintenance_planner",
      "electricity_consumption_calculator",
      "appliance_running_cost_calculator",
      "moving_house_checklist",
    ],
  },
];

export const DAILY_EDUCATION: {
  title: string;
  body: string;
  minutes: number;
}[] = [
  {
    title: "Why timestamp-based timers survive background tabs",
    body: "Browsers throttle timers in background tabs, sometimes to once a minute. Instead of counting ticks, ZappyKit records the end timestamp and computes remaining time from the clock every time it renders. A throttled tab simply shows the right time when it wakes up.",
    minutes: 3,
  },
  {
    title: "Your lists never leave this device",
    body: "Planners, journals, shopping lists and family details are stored in this browser's local storage. There is no sync by default, no account required, and clearing a list is a single confirmed action. Export a JSON backup before clearing browser data.",
    minutes: 2,
  },
  {
    title: "Estimates are not guarantees",
    body: "Electricity bills depend on your tariff and appliances. Expiry dates are estimates. Weighted decisions reflect the weights you give. ZappyKit labels estimates clearly and shows the formula so you can check the assumptions.",
    minutes: 2,
  },
  {
    title: "Plan in blocks, not lists",
    body: "A to-do list says what; a time-blocked day says when. Give every task a length and a start time, keep a buffer between blocks, and let the daily planner show the real end of your day before you commit.",
    minutes: 4,
  },
];

export function dailyToolsForCollection(collectionId: string): string[] {
  return (
    DAILY_COLLECTIONS.find((collection) => collection.id === collectionId)
      ?.toolIds ?? []
  );
}

/** Timer presets for the hub's quick-access row. */
export const QUICK_TIMERS = [
  { label: "5 min", seconds: 300 },
  { label: "10 min", seconds: 600 },
  { label: "25 min", seconds: 1500 },
  { label: "45 min", seconds: 2700 },
];
