import type { GeneratorWorkflowUi } from "./generator-workflow-ui";

/**
 * Daily workflow UI metadata. Inputs omitted here keep the workflow engine's
 * documented defaults, so the runner stays small while the contract stays full.
 */
export const DAILY_WORKFLOW_UI: Record<string, GeneratorWorkflowUi> = {
  "daily-appliance-electricity": {
    title: "Appliance cost → electricity bill",
    description:
      "Add up your appliances' running cost, then turn the energy use into a complete bill with a standing charge and tax.",
    runLabel: "Estimate my bill",
    inputs: [
      {
        key: "appliances",
        label: "Appliances",
        kind: "textarea",
        defaultValue: "Fridge|150|24\nWasher|2000|1\nTV|120|3\nHeater|1500|2",
        hint: "One per line: name | watts | hours per day.",
      },
      { key: "days", label: "Days", kind: "number", defaultValue: 30 },
      {
        key: "tariffPerKwh",
        label: "Tariff per kWh",
        kind: "number",
        defaultValue: 0.28,
      },
      {
        key: "standingCharge",
        label: "Standing charge",
        kind: "number",
        defaultValue: 17.05,
      },
      { key: "taxPct", label: "Tax %", kind: "number", defaultValue: 5 },
      {
        key: "currency",
        label: "Currency code",
        kind: "text",
        defaultValue: "USD",
      },
    ],
    outputs: [
      { key: "totalKwh", label: "Energy used (kWh)", kind: "text" },
      { key: "applianceCost", label: "Appliance cost", kind: "text" },
      { key: "billTotal", label: "Estimated bill", kind: "text" },
      { key: "effectivePerKwh", label: "Effective per kWh", kind: "text" },
    ],
  },
  "daily-commute-cost": {
    title: "Fuel → commute comparison",
    description:
      "Price a trip's fuel, then compare a year of driving with transit, including parking and fixed car costs.",
    runLabel: "Compare my commute",
    inputs: [
      {
        key: "distanceKm",
        label: "Distance one way (km)",
        kind: "number",
        defaultValue: 18,
      },
      {
        key: "consumption",
        label: "Car consumption (L/100 km)",
        kind: "number",
        defaultValue: 7.1,
      },
      {
        key: "fuelEconomy",
        label: "Car economy (km per litre)",
        kind: "number",
        defaultValue: 14,
      },
      {
        key: "fuelPrice",
        label: "Fuel price per litre",
        kind: "number",
        defaultValue: 1.8,
      },
      {
        key: "daysPerWeek",
        label: "Commute days per week",
        kind: "number",
        defaultValue: 5,
      },
      {
        key: "parkingPerDay",
        label: "Parking per day",
        kind: "number",
        defaultValue: 6,
      },
      {
        key: "transitPerDay",
        label: "Transit per day",
        kind: "number",
        defaultValue: 7,
      },
    ],
    outputs: [
      { key: "tripFuelCost", label: "One-trip fuel", kind: "text" },
      { key: "carPerYear", label: "Car per year", kind: "text" },
      { key: "transitPerYear", label: "Transit per year", kind: "text" },
      { key: "cheaper", label: "Cheaper", kind: "text" },
      { key: "yearlyDifference", label: "Yearly difference", kind: "text" },
    ],
  },
  "daily-salary-budget-savings": {
    title: "Salary → budget → savings goal",
    description:
      "Estimate monthly pay from an annual salary, budget it, and see how the surplus shortens your savings goal.",
    runLabel: "Plan my savings",
    inputs: [
      {
        key: "annualSalary",
        label: "Annual salary",
        kind: "number",
        defaultValue: 72000,
      },
      { key: "housing", label: "Housing", kind: "number", defaultValue: 1800 },
      {
        key: "savings",
        label: "Already budgeted savings",
        kind: "number",
        defaultValue: 800,
      },
      {
        key: "goal",
        label: "Savings goal",
        kind: "number",
        defaultValue: 25000,
      },
      {
        key: "currentSavings",
        label: "Current savings",
        kind: "number",
        defaultValue: 5000,
      },
      {
        key: "annualRatePct",
        label: "Return %",
        kind: "number",
        defaultValue: 3,
      },
      {
        key: "currency",
        label: "Currency code",
        kind: "text",
        defaultValue: "USD",
      },
    ],
    outputs: [
      { key: "monthlyIncome", label: "Monthly income", kind: "text" },
      { key: "monthlySurplus", label: "Monthly surplus", kind: "text" },
      { key: "savingsRate", label: "Savings rate", kind: "text" },
      { key: "monthsToGoal", label: "Months to goal", kind: "text" },
      { key: "goalReached", label: "Goal reached", kind: "text" },
    ],
  },
  "daily-event-plan": {
    title: "Event → guest list → party quantities",
    description:
      "Plan the event, confirm seats from the RSVP list, then size drinks, mains and cost per guest.",
    runLabel: "Plan the party",
    inputs: [
      {
        key: "eventName",
        label: "Event name",
        kind: "text",
        defaultValue: "Birthday party",
      },
      {
        key: "eventDate",
        label: "Event date",
        kind: "text",
        defaultValue: "2027-01-16",
      },
      {
        key: "guestList",
        label: "Guest list",
        kind: "textarea",
        defaultValue:
          "Maya|confirmed|2|vegetarian\nSam|confirmed|1|\nAli|pending|2|halal\nJo|declined|2|",
      },
      {
        key: "guestCount",
        label: "Invited guests",
        kind: "number",
        defaultValue: 20,
      },
      { key: "budget", label: "Budget", kind: "number", defaultValue: 400 },
      { key: "hours", label: "Party hours", kind: "number", defaultValue: 4 },
    ],
    outputs: [
      { key: "daysUntil", label: "Days until", kind: "text" },
      { key: "seatsUsed", label: "Seats used", kind: "text" },
      { key: "drinks", label: "Drinks", kind: "text" },
      { key: "mains", label: "Main portions", kind: "text" },
      { key: "costPerGuest", label: "Cost per guest", kind: "text" },
    ],
  },
  "daily-wedding-plan": {
    title: "Guest list → wedding budget → checklist",
    description:
      "Confirm seats, check cost per guest against the budget, and generate the dated wedding checklist.",
    runLabel: "Plan the wedding",
    inputs: [
      {
        key: "weddingDate",
        label: "Wedding date",
        kind: "text",
        defaultValue: "2027-09-18",
      },
      {
        key: "guestList",
        label: "Guest list",
        kind: "textarea",
        defaultValue:
          "Maya|confirmed|2|\nSam|confirmed|1|\nAli|pending|2|halal",
      },
      {
        key: "capacity",
        label: "Venue capacity",
        kind: "number",
        defaultValue: 80,
      },
      {
        key: "totalBudget",
        label: "Total budget",
        kind: "number",
        defaultValue: 20000,
      },
      {
        key: "categories",
        label: "Spending by category",
        kind: "textarea",
        defaultValue:
          "Venue and catering|9500\nPhotography|2200\nAttire and beauty|1400\nFlowers and decor|900",
      },
      {
        key: "currency",
        label: "Currency code",
        kind: "text",
        defaultValue: "USD",
      },
    ],
    outputs: [
      { key: "seatsUsed", label: "Seats used", kind: "text" },
      { key: "costPerGuest", label: "Cost per guest", kind: "text" },
      { key: "budgetRemaining", label: "Budget remaining", kind: "text" },
      { key: "monthsLeft", label: "Months left", kind: "text" },
      { key: "nextTask", label: "Next task", kind: "text" },
    ],
  },
  "daily-trip-packing": {
    title: "Packing → travel budget → luggage",
    description:
      "Generate the packing list, budget the trip and check the bag against the airline limit.",
    runLabel: "Prepare the trip",
    inputs: [
      { key: "days", label: "Days", kind: "number", defaultValue: 7 },
      {
        key: "travelers",
        label: "Travellers",
        kind: "number",
        defaultValue: 2,
      },
      {
        key: "categories",
        label: "Trip costs",
        kind: "textarea",
        defaultValue:
          "Flights|620\nAccommodation|540\nFood|280\nActivities|150\nLocal transport|90",
      },
      {
        key: "limitKg",
        label: "Bag limit (kg)",
        kind: "number",
        defaultValue: 23,
      },
      {
        key: "luggageItems",
        label: "Bag contents",
        kind: "textarea",
        defaultValue:
          "Suitcase|3.2|1\nClothes|4.5|1\nShoes|0.9|2\nToiletries|1.2|1",
      },
    ],
    outputs: [
      { key: "packingItems", label: "Packing items", kind: "text" },
      { key: "tripTotal", label: "Trip total", kind: "text" },
      { key: "perDay", label: "Per day", kind: "text" },
      { key: "luggageKg", label: "Bag weight (kg)", kind: "text" },
      { key: "overLimit", label: "Over limit", kind: "text" },
    ],
  },
  "daily-meal-cost": {
    title: "Grocery quantities → meal cost → budget",
    description:
      "Aggregate the ingredients for your meals, cost them per serving and check the shop against a budget.",
    runLabel: "Cost my meals",
    inputs: [
      {
        key: "meals",
        label: "Meals",
        kind: "textarea",
        defaultValue: "Tacos|4\nSoup|6\nTacos|2",
        hint: "One per line: meal | people.",
      },
      {
        key: "demands",
        label: "Ingredient demands",
        kind: "textarea",
        defaultValue:
          "Tacos|tortillas|2|pieces\nTacos|cheese|30|g\nSoup|lentils|80|g\nSoup|stock|250|ml",
      },
      {
        key: "ingredients",
        label: "Ingredient costs",
        kind: "textarea",
        defaultValue:
          "Tortillas|2.5|10|10\nCheese|5|200|120\nLentils|2.2|500|480\nStock|1.5|2000|1500",
      },
      {
        key: "shoppingItems",
        label: "Shopping list",
        kind: "textarea",
        defaultValue:
          "Tortillas|2.5|Bakery\nCheese|5|Dairy\nLentils|2.2|Pantry",
      },
    ],
    outputs: [
      { key: "totalServings", label: "Servings", kind: "text" },
      { key: "mealTotal", label: "Meal total", kind: "text" },
      { key: "perServing", label: "Per serving", kind: "text" },
      { key: "budgetUsedPct", label: "Budget used %", kind: "text" },
    ],
  },
  "daily-focus-report": {
    title: "Daily plan → Pomodoro → score",
    description:
      "Plan the day, generate the focus schedule and score how the plan, focus and habits line up.",
    runLabel: "Score my day",
    inputs: [
      {
        key: "items",
        label: "Day plan",
        kind: "textarea",
        defaultValue: "Deep work|90\nEmail and admin|30\nWalk|40\nLunch|45",
      },
      {
        key: "startTime",
        label: "Start time",
        kind: "text",
        defaultValue: "08:30",
      },
      {
        key: "workMinutes",
        label: "Focus block (min)",
        kind: "number",
        defaultValue: 25,
      },
      {
        key: "totalWorkCycles",
        label: "Focus cycles",
        kind: "number",
        defaultValue: 4,
      },
      {
        key: "tasksCompleted",
        label: "Tasks completed",
        kind: "number",
        defaultValue: 3,
      },
      {
        key: "habitsDone",
        label: "Habits done",
        kind: "number",
        defaultValue: 2,
      },
      {
        key: "habitsTotal",
        label: "Habits planned",
        kind: "number",
        defaultValue: 4,
      },
    ],
    outputs: [
      { key: "plannedMinutes", label: "Planned minutes", kind: "text" },
      { key: "dayEnds", label: "Day ends", kind: "text" },
      { key: "focusMinutes", label: "Focus minutes", kind: "text" },
      { key: "sessionEnds", label: "Focus ends", kind: "text" },
      { key: "overallPct", label: "Overall score", kind: "text" },
      { key: "insight", label: "Insight", kind: "text" },
    ],
  },
};
