import { inputNumber, inputString } from "../core/spec.ts";
import {
  familyChoreAssignment,
  familyConflicts,
  giftBudget,
  giftIdeaSummary,
  groupAvailability,
  groupSettlement,
  partyPlan,
  secretSanta,
  weddingBudget,
  weddingChecklist,
} from "../daily/index.ts";
import { CURRENCIES } from "../finance/types.ts";
import {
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

export const dailyFamilySpecs = [
  dailyCalculator({
    id: "family_schedule_planner",
    name: "Family Schedule Planner",
    slug: "family-schedule-planner",
    topic: "family",
    description:
      "Combine every family member's events, spot double-bookings and see how busy each person is.",
    keywords: ["family schedule", "conflicts", "calendar"],
    formula: {
      id: "daily.family_schedule",
      expression: "conflict when next.start < previous.end on the same day",
      assumptions: [
        "Times are on one local clock.",
        "Events for different people never conflict with each other.",
      ],
    },
    fields: [
      textField("weekStart", "Week starts", "2026-12-21", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField(
        "events",
        "Events",
        "Ana|2026-12-21|09:00|11:00|Work\nBen|2026-12-21|10:00|12:00|School run\nAna|2026-12-21|10:30|11:30|Call\nCy|2026-12-22|15:00|16:00|Football",
        {
          hint: "One per line: member | date | start | end | activity.",
        },
      ),
    ],
    outputs: [
      integerOutput("eventCount", "Events"),
      integerOutput("conflictCount", "Conflicts"),
      listOutput("conflicts", "Conflicts"),
      listOutput("busy", "Busy per member"),
    ],
    example: {},
    compute: (input) => {
      const events = inputString(input, "events")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [member, date, start, end, activity] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!member || !date || !start || !end)
            throw new Error("Each event needs “member | date | start | end”.");
          return { member, date, start, end, activity: activity ?? "" };
        });
      const result = familyConflicts(events);
      return {
        eventCount: events.length,
        conflictCount: result.conflicts.length,
        conflicts: result.conflicts.map(
          (conflict) =>
            `${conflict.member} ${conflict.date}: ${conflict.first} ↔ ${conflict.second}`,
        ),
        busy: result.busyPerMember.map(
          (entry) =>
            `${entry.member}: ${entry.events} events · ${entry.minutes} min`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "family_chore_assignment_tool",
    name: "Family Chore Assignment Tool",
    slug: "family-chore-assignment-tool",
    topic: "family",
    description:
      "Assign chores to family members by age eligibility and balance the minutes across everyone.",
    keywords: ["chores", "kids", "family"],
    formula: {
      id: "daily.family_chores",
      expression: "assign to the least-loaded member with age ≥ minimum",
      assumptions: [
        "Minimum ages are your household rules.",
        "Chores with no eligible member are listed separately.",
      ],
    },
    fields: [
      textField("members", "Members", "Ana|12\nBen|9\nCy|6", {
        hint: "One per line: name | age.",
      }),
      textField(
        "chores",
        "Chores",
        "Dishes|15|6|7\nLaundry|30|10|2\nGarden|40|8|1\nCooking|45|14|4",
        {
          hint: "One per line: chore | minutes | minimum age | times per week.",
        },
      ),
    ],
    outputs: [
      integerOutput("totalMinutes", "Total minutes", "min"),
      booleanOutput("balanced", "Balanced"),
      listOutput("assignments", "Assignments"),
      listOutput("ineligible", "Needs an adult"),
    ],
    example: {},
    compute: (input) => {
      const members = inputString(input, "members")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, age] = line.split("|").map((cell) => cell.trim());
          if (!name || !age) throw new Error("Each member needs “name | age”.");
          return { name, age: Number(age) };
        });
      const chores = inputString(input, "chores")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [chore, minutes, minAge, times] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!chore || !minutes || !minAge || !times)
            throw new Error(
              "Each chore needs “chore | minutes | min age | times”.",
            );
          return {
            chore,
            minutes: Number(minutes),
            minAge: Number(minAge),
            timesPerWeek: Number(times),
          };
        });
      const result = familyChoreAssignment({ members, chores });
      return {
        totalMinutes: result.totalMinutes,
        balanced: result.balanced,
        assignments: result.assignments.map(
          (entry) =>
            `${entry.name} (${entry.age}): ${entry.hours} h · ${entry.tasks.join(", ") || "none"}`,
        ),
        ineligible: result.ineligible,
      };
    },
  }),

  dailyCalculator({
    id: "gift_idea_organizer",
    name: "Gift Idea Organizer",
    slug: "gift-idea-organizer",
    topic: "family",
    description:
      "Keep gift ideas per person with prices and status, and see the cheapest and best idea for each.",
    keywords: ["gifts", "ideas", "organizer"],
    formula: {
      id: "daily.gift_ideas",
      expression: "planned = Σ idea prices",
      assumptions: [
        "Prices are estimates you enter.",
        "Status like “bought” is yours.",
      ],
    },
    fields: [
      textField("people", "People", "Maya|50\nSam|40\nAli|30", {
        hint: "One per line: name | budget.",
      }),
      textField(
        "ideas",
        "Ideas",
        "Maya|Ceramic mug|22|shortlist\nMaya|Book|15|bought\nSam|Headphones|45|shortlist\nAli|Scarf|18|idea",
        {
          hint: "One per line: person | idea | price | status.",
        },
      ),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("totalPlanned", "Total planned"),
      moneyOutput("totalBudget", "Total budget"),
      listOutput("perPerson", "Per person"),
    ],
    example: {},
    compute: (input) => {
      const people = inputString(input, "people")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, budget] = line.split("|").map((cell) => cell.trim());
          if (!name || !budget)
            throw new Error("Each person needs “name | budget”.");
          return { name, budget: Number(budget) };
        });
      const ideas = inputString(input, "ideas")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [person, idea, price, status] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!person || !idea || !price)
            throw new Error("Each idea needs “person | idea | price”.");
          return {
            person,
            idea,
            price: Number(price),
            status: status ?? "idea",
          };
        });
      const result = giftIdeaSummary({ people, ideas });
      return {
        totalPlanned: result.totalPlanned,
        totalBudget: result.totalBudget,
        perPerson: result.perPerson.map(
          (entry) =>
            `${entry.name}: ${entry.ideas} ideas · cheapest ${entry.cheapest} · best ${entry.bestIdea} (budget ${entry.budget})`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "gift_budget_planner",
    name: "Gift Budget Planner",
    slug: "gift-budget-planner",
    topic: "family",
    description:
      "Split a gift budget across people automatically, or set allocations, and track what is left.",
    keywords: ["gift budget", "christmas", "holidays"],
    formula: {
      id: "daily.gift_budget",
      expression:
        "auto allocation = unallocated / people without an allocation",
      assumptions: ["Spending is yours; no shops are contacted."],
    },
    fields: [
      numberField("totalBudget", "Total gift budget", 300, {
        min: 0.01,
        max: 1e9,
        step: 0.01,
      }),
      textField("people", "People", "Maya||60\nSam||0\nAli|80|25\nJo||0", {
        hint: "One per line: name | optional allocation | spent so far.",
      }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("allocated", "Allocated"),
      moneyOutput("spent", "Spent"),
      moneyOutput("remaining", "Remaining budget"),
      listOutput("perPerson", "Per person"),
    ],
    example: {},
    compute: (input) => {
      const people = inputString(input, "people")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, allocation, spent] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name) throw new Error("Each person needs a name.");
          return {
            name,
            allocation: allocation ? Number(allocation) : undefined,
            spent: spent ? Number(spent) : 0,
          };
        });
      const result = giftBudget({
        totalBudget: inputNumber(input, "totalBudget"),
        people,
      });
      return {
        allocated: result.allocated,
        spent: result.spent,
        remaining: result.remaining,
        perPerson: result.perPerson.map(
          (entry) =>
            `${entry.name}: ${entry.allocation} allocated · ${entry.spent} spent · ${entry.remaining} left`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "party_planner",
    name: "Party Planner",
    slug: "party-planner",
    topic: "family",
    description:
      "Estimate drinks, ice, mains, sides and desserts per guest, plus cost per head, for a party.",
    keywords: ["party", "hosting", "guests"],
    formula: {
      id: "daily.party",
      expression:
        "drinks = guests × ceil(2 + (hours − 1)); perGuest = budget / guests",
      assumptions: [
        "Two drinks in the first hour, one per hour after.",
        "Portions are planning estimates, not dietary advice.",
      ],
    },
    fields: [
      numberField("guests", "Guests", 12, { min: 1, max: 500, step: 1 }),
      numberField("hours", "Hours", 4, { min: 1, max: 24, step: 0.5 }),
      numberField("budget", "Budget", 180, { min: 0.01, max: 1e9 }),
      textField("meal", "Food style", "dinner", {
        rows: 1,
        hint: "snacks, dinner or dessert",
      }),
      textField("date", "Date", "2027-02-14", { rows: 1, hint: "YYYY-MM-DD" }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      integerOutput("drinks", "Drinks"),
      numberOutput("iceKg", "Ice", "kg"),
      integerOutput("mains", "Main portions"),
      integerOutput("sides", "Side portions"),
      integerOutput("desserts", "Dessert portions"),
      moneyOutput("perGuest", "Cost per guest"),
      listOutput("shopping", "Shopping estimate"),
    ],
    example: {},
    compute: (input) => {
      const mealText = inputString(input, "meal").trim().toLowerCase();
      const meal = ["snacks", "dinner", "dessert"].includes(mealText)
        ? mealText
        : "dinner";
      const result = partyPlan({
        guests: inputNumber(input, "guests"),
        hours: inputNumber(input, "hours"),
        budget: inputNumber(input, "budget"),
        meal: meal as "snacks" | "dinner" | "dessert",
      });
      return {
        drinks: result.drinks,
        iceKg: result.iceKg,
        mains: result.mains,
        sides: result.sides,
        desserts: result.desserts,
        perGuest: result.perGuest,
        shopping: result.lines,
      };
    },
  }),

  dailyCalculator({
    id: "wedding_planning_checklist",
    name: "Wedding Planning Checklist",
    slug: "wedding-planning-checklist",
    topic: "family",
    description:
      "Generate a dated wedding checklist from a year out to the final week, with overdue flags.",
    keywords: ["wedding", "checklist", "planning"],
    formula: {
      id: "daily.wedding_checklist",
      expression: "due = weddingDate + offsetDays",
      assumptions: [
        "A general template; venues and cultures have their own requirements.",
        "No vendor is booked or contacted.",
      ],
    },
    fields: [
      textField("weddingDate", "Wedding date", "2027-09-18", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
    ],
    outputs: [
      integerOutput("monthsLeft", "Months left"),
      integerOutput("taskCount", "Tasks"),
      integerOutput("overdue", "Overdue"),
      textOutput("nextTask", "Next task"),
      listOutput("lines", "Checklist"),
    ],
    example: {},
    compute: (input) => {
      const result = weddingChecklist({
        weddingDate: inputString(input, "weddingDate"),
        today: inputString(input, "today"),
      });
      return {
        monthsLeft: result.monthsLeft,
        taskCount: result.total,
        overdue: result.overdue,
        nextTask: result.next,
        lines: result.lines,
      };
    },
  }),

  dailyCalculator({
    id: "wedding_budget_planner",
    name: "Wedding Budget Planner",
    slug: "wedding-budget-planner",
    topic: "family",
    description:
      "Compare a total wedding budget against a standard category split, track actual spend and cost per guest.",
    keywords: ["wedding budget", "cost per guest", "planning"],
    formula: {
      id: "daily.wedding_budget",
      expression: "recommended = total × category%; remaining = total − actual",
      assumptions: [
        "The split is a planning heuristic, not a market quote.",
        "Actual amounts are yours.",
      ],
    },
    fields: [
      numberField("totalBudget", "Total budget", 20000, {
        min: 0.01,
        max: 1e9,
        step: 0.01,
      }),
      numberField("guestCount", "Guests", 80, { min: 1, max: 2000, step: 1 }),
      textField(
        "categories",
        "Actual spending",
        "Venue and catering|9500\nPhotography|2200\nAttire and beauty|1400\nFlowers and decor|900\nMusic and entertainment|1200\nRings|800",
        {
          hint: "One per line: category | actual amount.",
        },
      ),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("totalActual", "Actual total"),
      moneyOutput("remaining", "Remaining"),
      moneyOutput("perGuest", "Per guest"),
      booleanOutput("overBudget", "Over budget"),
      listOutput("recommended", "Recommended split"),
    ],
    example: {},
    compute: (input) => {
      const categories = inputString(input, "categories")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [category, actual] = line.split("|").map((cell) => cell.trim());
          if (!category || !actual)
            throw new Error("Each category needs “category | amount”.");
          return { category, actual: Number(actual) };
        });
      const result = weddingBudget({
        totalBudget: inputNumber(input, "totalBudget"),
        guestCount: inputNumber(input, "guestCount"),
        categories,
      });
      return {
        totalActual: result.totalActual,
        remaining: result.remaining,
        perGuest: result.perGuest,
        overBudget: result.overBudget,
        recommended: result.recommended.map(
          (entry) => `${entry.category}: ${entry.amount} (${entry.pct}%)`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "group_expense_organizer",
    name: "Group Expense Organizer",
    slug: "group-expense-organizer",
    topic: "family",
    description:
      "Split shared expenses among a group and get the fewest transfers to settle up.",
    keywords: ["split bills", "group expenses", "settle up"],
    formula: {
      id: "daily.group_expenses",
      expression: "balance = paid − share",
      assumptions: [
        "Expenses are split equally among the people sharing each one.",
        "Transfers are suggestions, not payments.",
      ],
    },
    fields: [
      textField("participants", "Participants", "Ana, Ben, Cy", {
        rows: 1,
        hint: "Comma separated.",
      }),
      textField(
        "expenses",
        "Expenses",
        "Ana|90|Ana+Ben+Cy\nBen|45|Ben+Cy\nCy|20|Ana+Cy",
        {
          hint: "One per line: payer | amount | shared by (names joined with +).",
        },
      ),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("total", "Total spent"),
      integerOutput("transferCount", "Transfers needed"),
      listOutput("balances", "Balances"),
      listOutput("transfers", "Settle up"),
    ],
    example: {},
    compute: (input) => {
      const participants = inputString(input, "participants")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);
      const expenses = inputString(input, "expenses")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [payer, amount, shared] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!payer || !amount || !shared)
            throw new Error("Each expense needs “payer | amount | shared by”.");
          return {
            payer,
            amount: Number(amount),
            sharedBy: shared
              .split("+")
              .map((name) => name.trim())
              .filter(Boolean),
          };
        });
      const result = groupSettlement({ participants, expenses });
      return {
        total: result.total,
        transferCount: result.transfers.length,
        balances: result.balances.map(
          (entry) =>
            `${entry.name}: paid ${entry.paid} · share ${entry.share} · ${entry.balance >= 0 ? "+" : ""}${entry.balance}`,
        ),
        transfers: result.transfers.map(
          (transfer) => `${transfer.from} → ${transfer.to}: ${transfer.amount}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "group_availability_planner",
    name: "Group Availability Planner",
    slug: "group-availability-planner",
    topic: "family",
    description:
      "Find the dates when everyone in a group is free from a list of candidates and their busy days.",
    keywords: ["availability", "group", "find a date"],
    formula: {
      id: "daily.group_availability",
      expression: "free = candidates − union(busy)",
      assumptions: [
        "Each date is either free or busy for a member.",
        "No calendars are accessed; you enter busy dates.",
      ],
    },
    fields: [
      textField(
        "dates",
        "Candidate dates",
        "2027-01-10, 2027-01-17, 2027-01-24",
        {
          hint: "Comma or line separated YYYY-MM-DD.",
        },
      ),
      textField("members", "Members", "Ana|2027-01-10\nBen|2027-01-24\nCy|", {
        hint: "One per line: name | busy dates (comma separated).",
      }),
    ],
    outputs: [
      integerOutput("candidateCount", "Candidate dates"),
      integerOutput("freeCount", "Dates everyone can make"),
      listOutput("freeDates", "Best dates"),
      listOutput("perMember", "Free per member"),
    ],
    example: {},
    compute: (input) => {
      const dates = inputString(input, "dates")
        .split(/[\n,;]+/)
        .map((date) => date.trim())
        .filter(Boolean);
      const members = inputString(input, "members")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, busy] = line.split("|").map((cell) => cell.trim());
          if (!name) throw new Error("Each member needs a name.");
          return {
            name,
            busy: (busy ?? "")
              .split(/[,;]+/)
              .map((date) => date.trim())
              .filter(Boolean),
          };
        });
      const result = groupAvailability({ dates, members });
      return {
        candidateCount: new Set(dates).size,
        freeCount: result.freeDates.length,
        freeDates: result.bestDates,
        perMember: result.perMember.map(
          (entry) => `${entry.name}: free on ${entry.free}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "secret_santa_assignment_tool",
    name: "Secret Santa Assignment Tool",
    slug: "secret-santa-assignment-tool",
    topic: "family",
    description:
      "Draw Secret Santa pairs that never self-assign and respect exclusion rules, reproducibly from a seed.",
    keywords: ["secret santa", "gift exchange", "draw"],
    formula: {
      id: "daily.secret_santa",
      expression: "shuffle(seed) until no giver = receiver and no exclusions",
      assumptions: [
        "The shuffle is reproducible but not cryptographically secure.",
        "Exclusions are optional and mutual exclusion must be entered for both people.",
      ],
    },
    fields: [
      textField("participants", "Participants", "Ana|Ben\nBen|Ana\nCy|\nDee|", {
        hint: "One per line: name | people they must not draw (comma separated).",
      }),
      numberField("seed", "Seed", 2026, { min: 0, max: 999999999, step: 1 }),
    ],
    outputs: [
      integerOutput("participantCount", "Participants"),
      integerOutput("attempts", "Shuffle attempts"),
      booleanOutput("valid", "Valid assignment"),
      listOutput("pairs", "Pairs"),
    ],
    example: {},
    compute: (input) => {
      const participants = inputString(input, "participants")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, exclude] = line.split("|").map((cell) => cell.trim());
          if (!name) throw new Error("Each participant needs a name.");
          return {
            name,
            exclude: (exclude ?? "")
              .split(/[,;]+/)
              .map((entry) => entry.trim())
              .filter(Boolean),
          };
        });
      const result = secretSanta({
        participants,
        seed: inputNumber(input, "seed"),
      });
      return {
        participantCount: participants.length,
        attempts: result.attempts,
        valid: result.valid,
        pairs: result.pairs.map((pair) => `${pair.giver} → ${pair.receiver}`),
      };
    },
  }),
];
