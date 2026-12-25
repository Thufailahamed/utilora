import { inputNumber, inputString } from "../core/spec.ts";
import {
  applianceRunningCost,
  choreAssignment,
  cleaningRotation,
  electricityBill,
  electricityConsumption,
  maintenanceSchedule,
  movingChecklist,
  round,
  waterUsage,
} from "../daily/index.ts";
import { CURRENCIES } from "../finance/types.ts";
import {
  ESTIMATE_DISCLAIMER,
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

export const dailyHouseholdSpecs = [
  dailyCalculator({
    id: "household_inventory_tracker",
    name: "Household Inventory Tracker",
    slug: "household-inventory-tracker",
    topic: "household",
    description:
      "Value a household inventory by room, find the most valuable items and set a contents-insurance target.",
    keywords: ["home inventory", "insurance", "possessions"],
    formula: {
      id: "daily.household_inventory",
      expression:
        "value = Σ quantity × unit value; coverage = value × (1 + buffer)",
      assumptions: [
        "Values are replacement estimates you enter.",
        "Nothing is uploaded; the page stores lists locally.",
      ],
    },
    fields: [
      textField(
        "items",
        "Items",
        "Sofa|Living room|1|800|2019\nTV|Living room|1|600|2022\nLaptop|Office|1|1200|2024\nFridge|Kitchen|1|900|2018\nDrill|Garage|1|120|2015",
        {
          hint: "One per line: item | room | quantity | value | purchased year.",
        },
      ),
      numberField("currentYear", "Current year", 2026, {
        min: 2000,
        max: 2100,
        step: 1,
      }),
      numberField("coverageBufferPct", "Insurance buffer", 15, {
        min: 0,
        max: 100,
      }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      integerOutput("itemCount", "Items"),
      moneyOutput("totalValue", "Total value"),
      moneyOutput("coverageTarget", "Coverage target"),
      textOutput("mostValuable", "Most valuable"),
      numberOutput("averageAge", "Average age", "years"),
      listOutput("byRoom", "Value by room"),
    ],
    example: {},
    compute: (input) => {
      const currentYear = inputNumber(input, "currentYear");
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [item, room, quantity, value, purchased] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!item || !quantity || !value)
            throw new Error(
              "Each item needs “item | room | quantity | value”.",
            );
          const year = Number(purchased ?? currentYear);
          if (year > currentYear)
            throw new Error(`“${item}” has a purchase year in the future.`);
          return {
            item,
            room: room || "Other",
            quantity: Number(quantity),
            value: Number(value),
            age: currentYear - year,
          };
        });
      if (items.length === 0) throw new Error("Add at least one item.");
      const byRoom = new Map<string, number>();
      for (const item of items)
        byRoom.set(
          item.room,
          (byRoom.get(item.room) ?? 0) + item.quantity * item.value,
        );
      const totalValue = items.reduce(
        (sum, item) => sum + item.quantity * item.value,
        0,
      );
      return {
        itemCount: items.length,
        totalValue: round(totalValue, 2),
        coverageTarget: round(
          totalValue * (1 + inputNumber(input, "coverageBufferPct") / 100),
          2,
        ),
        mostValuable: [...items].sort(
          (a, b) => b.quantity * b.value - a.quantity * a.value,
        )[0]!.item,
        averageAge: round(
          items.reduce((sum, item) => sum + item.age, 0) / items.length,
          1,
        ),
        byRoom: [...byRoom.entries()].map(
          ([room, value]) => `${room}: ${round(value, 2)}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "home_maintenance_planner",
    name: "Home Maintenance Planner",
    slug: "home-maintenance-planner",
    topic: "household",
    description:
      "Turn recurring home tasks into next-due dates, sorted by urgency, with overdue items flagged.",
    keywords: ["home maintenance", "seasonal", "reminders"],
    formula: {
      id: "daily.home_maintenance",
      expression: "nextDue = lastDone + frequency",
      assumptions: [
        "Frequencies are yours; seasonal and safety checks still need local rules.",
        ESTIMATE_DISCLAIMER,
      ],
    },
    fields: [
      textField("startDate", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField(
        "tasks",
        "Tasks",
        "Smoke alarm test|1|2026-11-01\nGutter clean|6|2026-06-15\nHVAC filter|3|2026-10-01\nFridge coil clean|12|2025-12-01",
        {
          hint: "One per line: task | every N months | last done.",
        },
      ),
    ],
    outputs: [
      integerOutput("taskCount", "Tasks"),
      integerOutput("overdue", "Overdue"),
      textOutput("nextTask", "Next due"),
      listOutput("plan", "Plan"),
    ],
    example: {},
    compute: (input) => {
      const tasks = inputString(input, "tasks")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [task, frequency, lastDone] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!task || !frequency || !lastDone)
            throw new Error("Each task needs “task | months | last done”.");
          return { task, frequencyMonths: Number(frequency), lastDone };
        });
      const result = maintenanceSchedule({
        startDate: inputString(input, "startDate"),
        tasks,
      });
      return {
        taskCount: result.plan.length,
        overdue: result.overdue,
        nextTask: result.plan[0]
          ? `${result.plan[0].task} (${result.plan[0].nextDue})`
          : "None",
        plan: result.plan.map(
          (task) =>
            `${task.overdue ? "OVERDUE " : ""}${task.nextDue} · ${task.task}${task.daysUntil >= 0 ? ` (in ${task.daysUntil} days)` : ` (${-task.daysUntil} days late)`}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "cleaning_schedule_planner",
    name: "Cleaning Schedule Planner",
    slug: "cleaning-schedule-planner",
    topic: "household",
    description:
      "Spread rooms and their weekly cleaning frequency across the days you want to clean, balancing minutes.",
    keywords: ["cleaning", "chores", "schedule"],
    formula: {
      id: "daily.cleaning",
      expression: "assign each room instance to the lightest day",
      assumptions: [
        "Frequencies are per week.",
        "Minutes per clean are yours.",
      ],
    },
    fields: [
      textField(
        "rooms",
        "Rooms",
        "Kitchen|25|5\nBathroom|15|3\nLiving room|20|2\nBedroom|15|1",
        {
          hint: "One per line: room | minutes | times per week.",
        },
      ),
      numberField("daysPerWeek", "Cleaning days per week", 4, {
        min: 1,
        max: 7,
        step: 1,
      }),
      textField("startDate", "Starting", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
    ],
    outputs: [
      integerOutput("weeklyMinutes", "Weekly minutes", "min"),
      numberOutput("averagePerDay", "Average per day", "min"),
      listOutput("schedule", "Schedule"),
    ],
    example: {},
    compute: (input) => {
      const rooms = inputString(input, "rooms")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [room, minutes, times] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!room || !minutes || !times)
            throw new Error("Each room needs “room | minutes | times”.");
          return {
            room,
            minutes: Number(minutes),
            timesPerWeek: Number(times),
          };
        });
      const result = cleaningRotation({
        rooms,
        daysPerWeek: inputNumber(input, "daysPerWeek"),
        startDate: inputString(input, "startDate"),
      });
      return {
        weeklyMinutes: result.weeklyMinutes,
        averagePerDay: result.averagePerDay,
        schedule: result.schedule.map(
          (day) => `${day.date}: ${day.minutes} min · ${day.tasks.join(", ")}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "moving_house_checklist",
    name: "Moving House Checklist",
    slug: "moving-house-checklist",
    topic: "household",
    description:
      "Generate a dated moving checklist from eight weeks before to after the move, with box estimates and overdue flags.",
    keywords: ["moving", "checklist", "house"],
    formula: {
      id: "daily.moving",
      expression: "due = moveDate + offsetDays",
      assumptions: [
        "Tasks and offsets are a general template.",
        "Your lease, country and movers add requirements.",
      ],
    },
    fields: [
      textField("moveDate", "Move date", "2027-03-15", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      numberField("bedrooms", "Bedrooms", 2, { min: 0, max: 10, step: 1 }),
      numberField("distanceKm", "Distance", 12, { min: 0, max: 20000 }),
    ],
    outputs: [
      integerOutput("weeksLeft", "Weeks left"),
      integerOutput("taskCount", "Tasks"),
      integerOutput("overdue", "Overdue"),
      integerOutput("packingBoxEstimate", "Boxes to buy"),
      textOutput("nextTask", "Next task"),
      textOutput("moverNote", "Mover note"),
      listOutput("lines", "Checklist"),
    ],
    example: {},
    compute: (input) => {
      const result = movingChecklist({
        moveDate: inputString(input, "moveDate"),
        today: inputString(input, "today"),
        bedrooms: inputNumber(input, "bedrooms"),
        distanceKm: inputNumber(input, "distanceKm"),
      });
      return {
        weeksLeft: result.weeksLeft,
        taskCount: result.total,
        overdue: result.overdue,
        packingBoxEstimate: result.packingBoxEstimate,
        nextTask: result.next,
        moverNote: result.moverNote,
        lines: result.lines,
      };
    },
  }),

  dailyCalculator({
    id: "electricity_consumption_calculator",
    name: "Electricity Consumption Calculator",
    slug: "electricity-consumption-calculator",
    topic: "household",
    description:
      "Enter two meter readings to get kWh used, daily and projected monthly use, and the bill for that period.",
    keywords: ["electricity", "kwh", "meter reading"],
    formula: {
      id: "daily.electricity_consumption",
      expression: "kWh = current − previous; monthly = daily × 30",
      assumptions: [
        "Readings are cumulative kWh from your meter.",
        "Tariffs are yours; no utility data is fetched.",
      ],
    },
    fields: [
      numberField("previousReading", "Previous reading (kWh)", 18240, {
        min: 0,
        max: 1e9,
      }),
      numberField("currentReading", "Current reading (kWh)", 18592, {
        min: 0,
        max: 1e9,
      }),
      numberField("days", "Days between readings", 31, {
        min: 1,
        max: 400,
        step: 1,
      }),
      numberField("tariffPerKwh", "Tariff per kWh", 0.28, {
        min: 0,
        max: 100,
        step: 0.001,
      }),
      numberField("standingChargePerDay", "Standing charge per day", 0.55, {
        min: 0,
        max: 100,
        step: 0.01,
      }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      numberOutput("kwhUsed", "kWh used", "kWh"),
      numberOutput("dailyKwh", "Daily use", "kWh"),
      numberOutput("projectedMonthlyKwh", "Projected month", "kWh"),
      moneyOutput("energyCost", "Energy cost"),
      moneyOutput("standingCharge", "Standing charge"),
      moneyOutput("estimatedBill", "Estimated bill"),
      numberOutput("annualKwh", "Projected year", "kWh"),
    ],
    example: {},
    compute: (input) => {
      const result = electricityConsumption({
        previousReading: inputNumber(input, "previousReading"),
        currentReading: inputNumber(input, "currentReading"),
        days: inputNumber(input, "days"),
        tariffPerKwh: inputNumber(input, "tariffPerKwh"),
        standingChargePerDay: inputNumber(input, "standingChargePerDay"),
      });
      return {
        kwhUsed: result.kwhUsed,
        dailyKwh: result.dailyKwh,
        projectedMonthlyKwh: result.projectedMonthlyKwh,
        energyCost: result.energyCost,
        standingCharge: result.standingCharge,
        estimatedBill: result.estimatedBill,
        annualKwh: result.annualKwh,
      };
    },
  }),

  dailyCalculator({
    id: "electricity_cost_calculator",
    name: "Electricity Cost Calculator",
    slug: "electricity-cost-calculator",
    topic: "household",
    description:
      "Break a power bill into energy, fixed charge and tax, and see the effective cost per kWh.",
    keywords: ["electricity bill", "cost", "kwh"],
    formula: {
      id: "daily.electricity_cost",
      expression: "total = kWh·tariff + standing + tax",
      assumptions: [
        "One flat tariff; time-of-use rates are not modelled.",
        ESTIMATE_DISCLAIMER,
      ],
    },
    fields: [
      numberField("kwh", "Usage (kWh)", 352, { min: 0, max: 1e9 }),
      numberField("tariffPerKwh", "Tariff per kWh", 0.28, {
        min: 0,
        max: 100,
        step: 0.001,
      }),
      numberField("standingCharge", "Standing charge", 17.05, {
        min: 0,
        max: 1e6,
        step: 0.01,
      }),
      numberField("taxPct", "Tax", 5, { min: 0, max: 100, step: 0.1 }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("energyCost", "Energy cost"),
      moneyOutput("tax", "Tax"),
      moneyOutput("total", "Total bill"),
      moneyOutput("effectivePerKwh", "Effective per kWh"),
    ],
    example: {},
    compute: (input) => {
      const result = electricityBill({
        kwh: inputNumber(input, "kwh"),
        tariffPerKwh: inputNumber(input, "tariffPerKwh"),
        standingCharge: inputNumber(input, "standingCharge"),
        taxPct: inputNumber(input, "taxPct"),
      });
      return {
        energyCost: result.energyCost,
        tax: result.tax,
        total: result.total,
        effectivePerKwh: result.effectivePerKwh,
      };
    },
  }),

  dailyCalculator({
    id: "water_consumption_calculator",
    name: "Water Consumption Calculator",
    slug: "water-consumption-calculator",
    topic: "household",
    description:
      "Add up water use from fixtures and appliances, then see daily, per-person and monthly cost.",
    keywords: ["water", "usage", "utility"],
    formula: {
      id: "daily.water",
      expression: "daily litres = Σ flow × minutes; cost = m³ × tariff",
      assumptions: [
        "Flow rates are typical values you can adjust.",
        "1 m³ = 1,000 litres.",
        ESTIMATE_DISCLAIMER,
      ],
    },
    fields: [
      textField(
        "fixtures",
        "Water uses",
        "Shower|9|8\nToilet|6|5\nKitchen tap|6|10\nLaundry|45|1",
        {
          hint: "One per line: fixture | litres per minute | minutes per day.",
        },
      ),
      numberField("people", "People at home", 3, { min: 1, max: 30, step: 1 }),
      numberField("tariffPerM3", "Tariff per m³", 2.5, {
        min: 0,
        max: 1000,
        step: 0.01,
      }),
      numberField("days", "Days per month", 30, { min: 1, max: 366 }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      numberOutput("dailyLiters", "Daily litres", "L"),
      numberOutput("perPersonLiters", "Per person", "L"),
      numberOutput("monthlyM3", "Monthly volume", "m³"),
      moneyOutput("monthlyCost", "Monthly cost"),
      moneyOutput("yearlyCost", "Yearly cost"),
    ],
    example: {},
    compute: (input) => {
      const fixtures = inputString(input, "fixtures")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [fixture, flow, minutes] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!fixture || !flow || !minutes)
            throw new Error("Each use needs “fixture | litres/min | minutes”.");
          return Number(flow) * Number(minutes);
        });
      const dailyLiters = fixtures.reduce((sum, value) => sum + value, 0);
      const result = waterUsage({
        litersPerDay: dailyLiters,
        people: inputNumber(input, "people"),
        tariffPerM3: inputNumber(input, "tariffPerM3"),
        days: inputNumber(input, "days"),
      });
      return {
        dailyLiters: result.dailyLiters,
        perPersonLiters: result.perPersonLiters,
        monthlyM3: result.monthlyM3,
        monthlyCost: result.monthlyCost,
        yearlyCost: result.yearlyCost,
      };
    },
  }),

  dailyCalculator({
    id: "appliance_running_cost_calculator",
    name: "Appliance Running Cost Calculator",
    slug: "appliance-running-cost-calculator",
    topic: "household",
    description:
      "Estimate what each appliance costs to run from its wattage, daily hours and your tariff.",
    keywords: ["appliance cost", "watts", "electricity"],
    formula: {
      id: "daily.appliance_cost",
      expression: "kWh = watts / 1000 × hours × days",
      assumptions: [
        "Wattage is the appliance's rated or measured average power.",
        "Standby and duty cycles are not modelled unless you enter average wattage.",
        ESTIMATE_DISCLAIMER,
      ],
    },
    fields: [
      textField(
        "appliances",
        "Appliances",
        "Fridge|150|24\nWasher|2000|1\nTV|120|3\nHeater|1500|2",
        {
          hint: "One per line: name | watts | hours per day.",
        },
      ),
      numberField("days", "Days", 30, { min: 1, max: 365, step: 1 }),
      numberField("tariffPerKwh", "Tariff per kWh", 0.28, {
        min: 0,
        max: 100,
        step: 0.001,
      }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      numberOutput("totalKwh", "Total kWh", "kWh"),
      moneyOutput("totalCost", "Total cost"),
      moneyOutput("monthlyCost", "Monthly cost"),
      listOutput("perAppliance", "Per appliance"),
    ],
    example: {},
    compute: (input) => {
      const appliances = inputString(input, "appliances")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, watts, hours] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !watts || !hours)
            throw new Error("Each appliance needs “name | watts | hours”.");
          return { name, watts: Number(watts), hoursPerDay: Number(hours) };
        });
      const result = applianceRunningCost({
        appliances,
        days: inputNumber(input, "days"),
        tariffPerKwh: inputNumber(input, "tariffPerKwh"),
      });
      return {
        totalKwh: result.totalKwh,
        totalCost: result.totalCost,
        monthlyCost: result.monthlyCost,
        perAppliance: result.perAppliance.map(
          (entry) => `${entry.name}: ${entry.kwh} kWh · ${entry.cost}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "household_chore_planner",
    name: "Household Chore Planner",
    slug: "household-chore-planner",
    topic: "household",
    description:
      "Assign weekly chores fairly by each person's capacity, then see per-person hours and whether the split is balanced.",
    keywords: ["chores", "family", "fair split"],
    formula: {
      id: "daily.chores",
      expression:
        "assign each chore to the person with the most remaining capacity",
      assumptions: [
        "Capacities and chore times are yours.",
        "Over-capacity chores are listed as unassigned.",
      ],
    },
    fields: [
      textField("people", "People", "Ana|4\nBen|3\nCy|2", {
        hint: "One per line: name | capacity hours per week.",
      }),
      textField(
        "chores",
        "Chores",
        "Cooking|45|7\nDishes|20|7\nLaundry|40|3\nBathroom|30|1\nGarden|60|1",
        {
          hint: "One per line: chore | minutes | times per week.",
        },
      ),
    ],
    outputs: [
      integerOutput("totalMinutes", "Total minutes", "min"),
      booleanOutput("balanced", "Balanced"),
      textOutput("busiest", "Busiest person"),
      textOutput("lightest", "Lightest person"),
      listOutput("assignments", "Assignments"),
      listOutput("unassigned", "Over capacity"),
    ],
    example: {},
    compute: (input) => {
      const people = inputString(input, "people")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, capacity] = line.split("|").map((cell) => cell.trim());
          if (!name || !capacity)
            throw new Error("Each person needs “name | hours”.");
          return { name, capacityHours: Number(capacity) };
        });
      const chores = inputString(input, "chores")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [chore, minutes, times] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!chore || !minutes || !times)
            throw new Error("Each chore needs “chore | minutes | times”.");
          return {
            chore,
            minutes: Number(minutes),
            timesPerWeek: Number(times),
          };
        });
      const result = choreAssignment({ people, chores });
      return {
        totalMinutes: result.totalMinutes,
        balanced: result.balanced,
        busiest: result.busiest,
        lightest: result.lightest,
        assignments: result.assignments.map(
          (entry) =>
            `${entry.name}: ${entry.hours} h (${entry.pctOfTotal}%) · ${entry.tasks.length} chores`,
        ),
        unassigned: result.unassigned,
      };
    },
  }),

  dailyCalculator({
    id: "room_organization_planner",
    name: "Room Organization Planner",
    slug: "room-organization-planner",
    topic: "household",
    description:
      "Break a room into zones, sort them by priority and estimate the time and sessions needed to clear each.",
    keywords: ["organize", "declutter", "room"],
    formula: {
      id: "daily.room_organization",
      expression:
        "zoneMinutes = items × minutesEach; sessions = ceil(total / available)",
      assumptions: [
        "Minutes per item are estimates you set.",
        "Decluttering decisions stay yours.",
      ],
    },
    fields: [
      textField("room", "Room", "Home office"),
      textField(
        "zones",
        "Zones",
        "Desk surface|25|4|high\nShelves|40|3|medium\nCables|15|10|high\nFloor corner|12|5|low",
        {
          hint: "One per line: zone | items | minutes each | priority.",
        },
      ),
      numberField("minutesPerDay", "Minutes available per day", 45, {
        min: 5,
        max: 600,
      }),
    ],
    outputs: [
      integerOutput("totalItems", "Items to sort"),
      integerOutput("totalMinutes", "Total minutes", "min"),
      integerOutput("sessions", "Sessions needed"),
      listOutput("order", "Priority order"),
      listOutput("zones", "Zones"),
    ],
    example: {},
    compute: (input) => {
      const zones = inputString(input, "zones")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [zone, items, minutesEach, priority] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!zone || !items || !minutesEach)
            throw new Error("Each zone needs “zone | items | minutes each”.");
          const level = (priority ?? "medium").toLowerCase();
          if (!["high", "medium", "low"].includes(level))
            throw new Error("Priority must be high, medium or low.");
          return {
            zone,
            items: Number(items),
            minutesEach: Number(minutesEach),
            priority: level,
          };
        });
      const totalMinutes = zones.reduce(
        (sum, zone) => sum + zone.items * zone.minutesEach,
        0,
      );
      const rank = { high: 0, medium: 1, low: 2 } as const;
      const sorted = [...zones].sort(
        (a, b) =>
          rank[a.priority as keyof typeof rank] -
            rank[b.priority as keyof typeof rank] || b.items - a.items,
      );
      const minutesPerDay = inputNumber(input, "minutesPerDay");
      if (!(minutesPerDay > 0))
        throw new Error("Minutes per day must be positive.");
      return {
        totalItems: zones.reduce((sum, zone) => sum + zone.items, 0),
        totalMinutes,
        sessions: Math.ceil(totalMinutes / minutesPerDay),
        order: sorted.map((zone) => `${zone.zone} (${zone.priority})`),
        zones: zones.map(
          (zone) =>
            `${zone.zone}: ${zone.items} items × ${zone.minutesEach} min = ${zone.items * zone.minutesEach} min`,
        ),
      };
    },
  }),
];
