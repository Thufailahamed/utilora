import { inputBoolean, inputNumber, inputString } from "../core/spec.ts";
import {
  addDays,
  budgetProgress,
  commuteComparison,
  expenseRollup,
  fuelCost,
  luggageWeight,
  packingList,
  parkingCost,
  parseClock,
  formatClock,
  round,
  CLIMATES,
  TRIP_TYPES,
} from "../daily/index.ts";
import { CURRENCIES } from "../finance/types.ts";
import {
  booleanField,
  booleanOutput,
  dailyCalculator,
  integerOutput,
  listOutput,
  moneyOutput,
  numberField,
  numberOutput,
  percentOutput,
  selectField,
  textField,
  textOutput,
} from "./daily-shared.ts";

export const dailyTravelSpecs = [
  dailyCalculator({
    id: "road_trip_planner",
    name: "Road Trip Planner",
    slug: "road-trip-planner",
    topic: "travel",
    description:
      "Plan a multi-stop road trip: cumulative distance and driving time, arrival times and estimated fuel cost.",
    keywords: ["road trip", "route", "fuel"],
    formula: {
      id: "daily.road_trip",
      expression: "total = Σ leg distance; fuel = total / efficiency × price",
      assumptions: [
        "Distances and driving times are yours; no live traffic or routing is used.",
        "Fuel price is the one you enter.",
      ],
    },
    fields: [
      textField(
        "stops",
        "Stops",
        "Home|0|0|0\nCoast town|180|2.5|4\nMountain lodge|260|3.5|24\nHome|420|6|0",
        {
          hint: "One per line: place | distance km | drive hours | stay hours.",
        },
      ),
      textField("startDate", "Start date", "2027-04-10", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField("startTime", "Start time", "08:00", { rows: 1, hint: "HH:MM" }),
      numberField("fuelEfficiency", "Fuel efficiency", 15, {
        min: 0.1,
        max: 100,
        step: 0.1,
        hint: "km per litre",
      }),
      numberField("fuelPrice", "Fuel price per litre", 1.8, {
        min: 0,
        max: 100,
        step: 0.01,
      }),
    ],
    outputs: [
      integerOutput("totalKm", "Total distance", "km"),
      numberOutput("drivingHours", "Driving time", "h"),
      numberOutput("stayHours", "Stay time", "h"),
      numberOutput("fuelLitres", "Fuel needed", "L"),
      moneyOutput("fuelCost", "Estimated fuel cost"),
      integerOutput("days", "Days"),
      listOutput("legs", "Legs"),
    ],
    example: {},
    compute: (input) => {
      const rows = inputString(input, "stops")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [place, distance, drive, stay] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!place) throw new Error("Every stop needs a name.");
          return {
            place,
            distance: Number(distance ?? 0),
            drive: Number(drive ?? 0),
            stay: Number(stay ?? 0),
          };
        });
      if (rows.length < 2) throw new Error("Add at least two stops.");
      const totalKm = rows.reduce((sum, row) => sum + row.distance, 0);
      const drivingHours = rows.reduce((sum, row) => sum + row.drive, 0);
      const stayHours = rows.reduce((sum, row) => sum + row.stay, 0);
      const fuel = fuelCost({
        distanceKm: totalKm,
        efficiency: inputNumber(input, "fuelEfficiency"),
        efficiencyUnit: "km-per-liter",
        fuelPricePerLiter: inputNumber(input, "fuelPrice"),
        roundTrip: false,
      });
      const startDate = inputString(input, "startDate");
      let clock = parseClock(inputString(input, "startTime"));
      const legs = rows.map((row, index) => {
        clock += (row.drive + row.stay) * 3600;
        const dayOffset = Math.floor(clock / 86_400);
        const label =
          index === 0
            ? `${row.place}: depart ${formatClock(clock - (row.drive + row.stay) * 3600, { seconds: false })}`
            : `${row.place}: arrive ~${formatClock(clock, { seconds: false })} on ${addDays(startDate, dayOffset)} (+${row.distance} km, stay ${row.stay} h)`;
        return label;
      });
      return {
        totalKm: Math.round(totalKm),
        drivingHours: round(drivingHours, 1),
        stayHours: round(stayHours, 1),
        fuelLitres: fuel.liters,
        fuelCost: fuel.cost,
        days: Math.max(1, Math.ceil((drivingHours + stayHours) / 24)),
        legs,
      };
    },
  }),

  dailyCalculator({
    id: "travel_packing_checklist",
    name: "Travel Packing Checklist",
    slug: "travel-packing-checklist",
    topic: "travel",
    description:
      "Generate a packing checklist from trip length, climate, trip type and laundry plans. Print or save it locally.",
    keywords: ["packing", "checklist", "travel"],
    formula: {
      id: "daily.packing",
      expression: "outfits = min(days, laundryEvery) + 1",
      assumptions: [
        "Items are a starting draft based on explicit rules.",
        "Airline limits and personal needs still apply.",
      ],
    },
    fields: [
      numberField("days", "Trip length (days)", 7, {
        min: 1,
        max: 60,
        step: 1,
      }),
      selectField("climate", "Climate", "mild", CLIMATES),
      selectField("tripType", "Trip type", "city", TRIP_TYPES),
      numberField("travelers", "Travellers", 2, { min: 1, max: 12, step: 1 }),
      booleanField("laundry", "Laundry available", false),
      booleanField("carryOnOnly", "Carry-on only", true),
    ],
    outputs: [
      integerOutput("itemCount", "Checklist items"),
      integerOutput("groups", "Groups"),
      listOutput("clothing", "Clothing"),
      listOutput("extras", "Extras and documents"),
    ],
    example: {},
    compute: (input) => {
      const plan = packingList({
        days: inputNumber(input, "days"),
        climate: inputString(input, "climate") as (typeof CLIMATES)[number],
        tripType: inputString(input, "tripType") as (typeof TRIP_TYPES)[number],
        travelers: inputNumber(input, "travelers"),
        laundry: inputBoolean(input, "laundry"),
        carryOnOnly: inputBoolean(input, "carryOnOnly"),
      });
      return {
        itemCount: plan.itemCount,
        groups: plan.groups.length,
        clothing:
          plan.groups.find((group) => group.group === "Clothing")?.items ?? [],
        extras: [
          ...(plan.groups.find((group) => group.group === "Documents")?.items ??
            []),
          ...(plan.groups.find((group) => group.group === "Extras")?.items ??
            []),
        ],
      };
    },
  }),

  dailyCalculator({
    id: "travel_budget_planner",
    name: "Travel Budget Planner",
    slug: "travel-budget-planner",
    topic: "travel",
    description:
      "Add up flights, stays and spending categories, then see cost per day, per traveller and with a buffer.",
    keywords: ["travel budget", "trip cost", "holiday"],
    formula: {
      id: "daily.travel_budget",
      expression: "total = Σ categories × (1 + buffer%)",
      assumptions: [
        "All amounts are in one currency you choose.",
        "No live prices or exchange rates are used.",
      ],
    },
    fields: [
      numberField("days", "Trip days", 7, { min: 1, max: 365, step: 1 }),
      numberField("travelers", "Travellers", 2, { min: 1, max: 20, step: 1 }),
      selectField("currency", "Currency", "USD", CURRENCIES),
      textField(
        "categories",
        "Costs",
        "Flights|620\nAccommodation|540\nFood|280\nActivities|150\nLocal transport|90",
        {
          hint: "One per line: category | amount.",
        },
      ),
      numberField("bufferPct", "Buffer", 10, { min: 0, max: 100 }),
    ],
    outputs: [
      moneyOutput("subtotal", "Subtotal"),
      moneyOutput("total", "Total with buffer"),
      moneyOutput("perTraveller", "Per traveller"),
      moneyOutput("perDay", "Per day"),
      textOutput("largestCategory", "Largest category"),
      listOutput("byCategory", "By category"),
    ],
    example: {},
    compute: (input) => {
      const days = inputNumber(input, "days");
      const travelers = inputNumber(input, "travelers");
      if (!(days > 0)) throw new Error("Trip days must be positive.");
      if (!(travelers > 0)) throw new Error("Travellers must be positive.");
      const rows = inputString(input, "categories")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [category, amount] = line.split("|").map((cell) => cell.trim());
          if (!category || !amount)
            throw new Error("Each cost needs “category | amount”.");
          return { category, amount: Number(amount) };
        });
      const rollup = expenseRollup(rows);
      const buffer = inputNumber(input, "bufferPct");
      const total = round(rollup.total * (1 + buffer / 100), 2);
      return {
        subtotal: rollup.total,
        total,
        perTraveller: round(total / travelers, 2),
        perDay: round(total / days, 2),
        largestCategory: rollup.byCategory[0]?.category ?? "None",
        byCategory: rollup.byCategory.map(
          (entry) => `${entry.category}: ${entry.amount} (${entry.pct}%)`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "trip_itinerary_builder",
    name: "Trip Itinerary Builder",
    slug: "trip-itinerary-builder",
    topic: "travel",
    description:
      "Turn day-by-day activities into a sorted, printable itinerary and flag time conflicts on the same day.",
    keywords: ["itinerary", "trip plan", "schedule"],
    formula: {
      id: "daily.itinerary",
      expression: "overlap = next.start < previous.end",
      assumptions: [
        "Times are local to each day.",
        "Durations are yours; no travel time is invented.",
      ],
    },
    fields: [
      textField("startDate", "Trip starts", "2027-04-10", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      textField(
        "items",
        "Activities",
        "1|08:00|Breakfast|60|Café\n1|10:00|Museum|120|Old town\n2|09:30|Hike|180|Trail head\n2|11:00|Lunch|60|Village",
        {
          hint: "One per line: day number | time | activity | minutes | location.",
        },
      ),
    ],
    outputs: [
      integerOutput("activityCount", "Activities"),
      integerOutput("days", "Days"),
      numberOutput("activityHours", "Total activity time", "h"),
      listOutput("conflicts", "Conflicts"),
      listOutput("lines", "Itinerary"),
    ],
    example: {},
    compute: (input) => {
      const rows = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [day, time, activity, minutes, location] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!day || !time || !activity || !minutes)
            throw new Error(
              "Each activity needs “day | time | activity | minutes”.",
            );
          return {
            day: Number(day),
            time,
            activity,
            minutes: Number(minutes),
            location: location ?? "",
            start: parseClock(time),
          };
        })
        .sort((a, b) => a.day - b.day || a.start - b.start);
      const startDate = inputString(input, "startDate");
      const conflicts: string[] = [];
      for (let index = 1; index < rows.length; index += 1) {
        const previous = rows[index - 1]!;
        const current = rows[index]!;
        if (
          previous.day === current.day &&
          current.start < previous.start + previous.minutes * 60
        )
          conflicts.push(
            `Day ${current.day}: “${current.activity}” overlaps “${previous.activity}”`,
          );
      }
      if (rows.length === 0) throw new Error("Add at least one activity.");
      const maxDay = Math.max(...rows.map((row) => row.day));
      return {
        activityCount: rows.length,
        days: maxDay,
        activityHours: round(
          rows.reduce((sum, row) => sum + row.minutes, 0) / 60,
          1,
        ),
        conflicts,
        lines: rows.map(
          (row) =>
            `Day ${row.day} (${addDays(startDate, row.day - 1)}) ${row.time} · ${row.activity} (${row.minutes}m)${row.location ? ` @ ${row.location}` : ""}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "travel_expense_tracker",
    name: "Travel Expense Tracker",
    slug: "travel-expense-tracker",
    topic: "travel",
    description:
      "Track trip expenses by category, see the daily average and whether you are over budget.",
    keywords: ["travel expenses", "budget", "spending"],
    formula: {
      id: "daily.travel_expenses",
      expression: "remaining = budget − Σ expenses",
      assumptions: [
        "Dates in the log define the trip span.",
        "All amounts are in one currency.",
      ],
    },
    fields: [
      textField(
        "expenses",
        "Expenses",
        "2027-04-10|Transport|85\n2027-04-10|Food|32\n2027-04-11|Stay|120\n2027-04-12|Activities|60",
        {
          hint: "One per line: YYYY-MM-DD | category | amount.",
        },
      ),
      numberField("budget", "Trip budget", 500, { min: 0, max: 1e9 }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("total", "Total spent"),
      moneyOutput("remaining", "Remaining"),
      percentOutput("pctUsed", "Budget used"),
      booleanOutput("overBudget", "Over budget"),
      moneyOutput("dailyAverage", "Daily average"),
      listOutput("byCategory", "By category"),
    ],
    example: {},
    compute: (input) => {
      const rows = inputString(input, "expenses")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [date, category, amount] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!date || !category || !amount)
            throw new Error("Each expense needs “date | category | amount”.");
          return { date, category, amount: Number(amount) };
        });
      const rollup = expenseRollup(
        rows.map((row) => ({ category: row.category, amount: row.amount })),
      );
      const progress = budgetProgress({
        budget: inputNumber(input, "budget"),
        spent: rollup.total,
      });
      const dates = [...new Set(rows.map((row) => row.date))].sort();
      const first = Date.parse(`${dates[0]}T00:00:00Z`);
      const last = Date.parse(`${dates[dates.length - 1]}T00:00:00Z`);
      const span = Math.max(1, Math.round((last - first) / 86_400_000) + 1);
      return {
        total: rollup.total,
        remaining: progress.remaining,
        pctUsed: progress.pctUsed,
        overBudget: progress.overBudget,
        dailyAverage: round(rollup.total / span, 2),
        byCategory: rollup.byCategory.map(
          (entry) => `${entry.category}: ${entry.amount} (${entry.pct}%)`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "vehicle_mileage_tracker",
    name: "Vehicle Mileage Tracker",
    slug: "vehicle-mileage-tracker",
    topic: "travel",
    description:
      "Log odometer readings, fuel and cost to get distance, fuel economy, cost per km and your best and worst fills.",
    keywords: ["mileage", "fuel economy", "car log"],
    formula: {
      id: "daily.mileage",
      expression:
        "km = odometer(n) − odometer(n−1); L/100km = litres / km × 100",
      assumptions: [
        "Each entry records a fill-up at the listed odometer.",
        "The first entry establishes the starting odometer.",
      ],
    },
    fields: [
      textField(
        "entries",
        "Fill-ups",
        "2026-11-01|40210|38.2|62.50\n2026-11-18|40680|36.9|60.10\n2026-12-05|41190|40.1|66.80",
        {
          hint: "One per line: date | odometer | litres | cost.",
        },
      ),
    ],
    outputs: [
      integerOutput("totalDistance", "Total distance", "km"),
      numberOutput("totalLitres", "Fuel used", "L"),
      moneyOutput("totalCost", "Total cost"),
      moneyOutput("costPerKm", "Cost per km"),
      numberOutput("economy", "Economy", "L/100 km"),
      textOutput("bestFill", "Best fill"),
      listOutput("fills", "Each fill"),
    ],
    example: {},
    compute: (input) => {
      const rows = inputString(input, "entries")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [date, odometer, litres, cost] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!date || !odometer || !litres || !cost)
            throw new Error(
              "Each fill-up needs “date | odometer | litres | cost”.",
            );
          return {
            date,
            odometer: Number(odometer),
            litres: Number(litres),
            cost: Number(cost),
          };
        });
      if (rows.length < 2) throw new Error("Add at least two fill-ups.");
      const fills: { label: string; economy: number }[] = [];
      let totalDistance = 0;
      let totalLitres = 0;
      let totalCost = 0;
      for (let index = 1; index < rows.length; index += 1) {
        const previous = rows[index - 1]!;
        const current = rows[index]!;
        const km = current.odometer - previous.odometer;
        if (km <= 0) throw new Error("Odometer readings must increase.");
        if (!(current.litres > 0)) throw new Error("Litres must be positive.");
        totalDistance += km;
        totalLitres += current.litres;
        totalCost += current.cost;
        const economy = (current.litres / km) * 100;
        fills.push({
          label: `${current.date}: ${km} km · ${round(economy, 2)} L/100 km · ${round(current.cost / km, 3)} per km`,
          economy,
        });
      }
      const best = [...fills].sort((a, b) => a.economy - b.economy)[0]!;
      return {
        totalDistance,
        totalLitres: round(totalLitres, 2),
        totalCost: round(totalCost, 2),
        costPerKm: round(totalCost / totalDistance, 3),
        economy: round((totalLitres / totalDistance) * 100, 2),
        bestFill: best.label,
        fills: fills.map((fill) => fill.label),
      };
    },
  }),

  dailyCalculator({
    id: "parking_cost_calculator",
    name: "Parking Cost Calculator",
    slug: "parking-cost-calculator",
    topic: "travel",
    description:
      "Work out parking from arrival and departure times with hourly rates, a daily maximum and free minutes.",
    keywords: ["parking", "cost", "hourly"],
    formula: {
      id: "daily.parking",
      expression: "cost = min(ceil(billable minutes / 60) × hourly, dailyMax)",
      assumptions: [
        "Partial hours round up to the next hour.",
        "A departure before arrival means overnight parking.",
      ],
    },
    fields: [
      textField("arrival", "Arrival", "09:10", { rows: 1, hint: "HH:MM" }),
      textField("departure", "Departure", "13:40", { rows: 1, hint: "HH:MM" }),
      numberField("hourlyRate", "Hourly rate", 4.5, {
        min: 0,
        max: 1000,
        step: 0.01,
      }),
      numberField("dailyMax", "Daily maximum", 25, { min: 0, max: 10000 }),
      numberField("freeMinutes", "Free minutes", 15, { min: 0, max: 240 }),
    ],
    outputs: [
      integerOutput("parkedMinutes", "Parked minutes", "min"),
      integerOutput("billableHours", "Billable hours"),
      moneyOutput("cost", "Cost"),
      moneyOutput("effectiveHourly", "Effective hourly"),
      booleanOutput("dailyMaxApplied", "Daily maximum applied"),
    ],
    example: {},
    compute: (input) => {
      const result = parkingCost({
        arrival: inputString(input, "arrival"),
        departure: inputString(input, "departure"),
        hourlyRate: inputNumber(input, "hourlyRate"),
        dailyMax: inputNumber(input, "dailyMax"),
        freeMinutes: inputNumber(input, "freeMinutes"),
      });
      return {
        parkedMinutes: result.parkedMinutes,
        billableHours: result.billableHours,
        cost: result.cost,
        effectiveHourly: result.effectiveHourly,
        dailyMaxApplied: result.dailyMaxApplied,
      };
    },
  }),

  dailyCalculator({
    id: "commute_cost_calculator",
    name: "Commute Cost Calculator",
    slug: "commute-cost-calculator",
    topic: "travel",
    description:
      "Compare driving and transit for a commute over a year, including parking and car fixed costs.",
    keywords: ["commute", "cost of driving", "transit"],
    formula: {
      id: "daily.commute",
      expression:
        "carYear = (fuel + parking) × days + fixed; transitYear = fare × days",
      assumptions: [
        "Fuel economy and prices are averages you provide.",
        "Depreciation is only included if you enter fixed costs.",
      ],
    },
    fields: [
      numberField("distanceOneWay", "Distance one way", 18, {
        min: 0,
        max: 500,
        step: 0.5,
        hint: "km",
      }),
      numberField("daysPerWeek", "Commute days per week", 5, {
        min: 1,
        max: 7,
        step: 1,
      }),
      numberField("weeksPerYear", "Weeks per year", 46, {
        min: 1,
        max: 52,
        step: 1,
      }),
      numberField("fuelEconomy", "Car economy", 14, {
        min: 0.1,
        max: 100,
        step: 0.1,
        hint: "km per litre",
      }),
      numberField("fuelPrice", "Fuel price per litre", 1.8, {
        min: 0,
        max: 100,
        step: 0.01,
      }),
      numberField("parkingPerDay", "Parking per day", 6, { min: 0, max: 500 }),
      numberField("transitPerDay", "Transit per day", 7, { min: 0, max: 500 }),
      numberField("carFixedPerYear", "Car fixed costs per year", 1200, {
        min: 0,
        max: 100000,
      }),
    ],
    outputs: [
      moneyOutput("carPerYear", "Car per year"),
      moneyOutput("transitPerYear", "Transit per year"),
      textOutput("cheaper", "Cheaper option"),
      moneyOutput("difference", "Difference"),
      moneyOutput("carPerDay", "Car per day"),
    ],
    example: {},
    compute: (input) => {
      const result = commuteComparison({
        distanceOneWay: inputNumber(input, "distanceOneWay"),
        daysPerWeek: inputNumber(input, "daysPerWeek"),
        weeksPerYear: inputNumber(input, "weeksPerYear"),
        fuelEconomy: inputNumber(input, "fuelEconomy"),
        fuelPrice: inputNumber(input, "fuelPrice"),
        parkingPerDay: inputNumber(input, "parkingPerDay"),
        transitPerDay: inputNumber(input, "transitPerDay"),
        carFixedPerYear: inputNumber(input, "carFixedPerYear"),
      });
      return {
        carPerYear: result.carPerYear,
        transitPerYear: result.transitPerYear,
        cheaper: result.cheaper,
        difference: result.difference,
        carPerDay: result.carPerDay,
      };
    },
  }),

  dailyCalculator({
    id: "luggage_weight_planner",
    name: "Luggage Weight Planner",
    slug: "luggage-weight-planner",
    topic: "travel",
    description:
      "Add up packed items against an airline weight limit and see what is overweight and what is heaviest.",
    keywords: ["luggage", "baggage", "weight"],
    formula: {
      id: "daily.luggage",
      expression: "total = Σ item weight × quantity",
      assumptions: [
        "Airline limits vary; enter your fare's actual limit.",
        "Scale accuracy is not guaranteed.",
      ],
    },
    fields: [
      numberField("limitKg", "Checked bag limit (kg)", 23, {
        min: 0.1,
        max: 100,
        step: 0.1,
      }),
      textField(
        "items",
        "Items",
        "Suitcase|3.2|1\nShoes|0.9|2\nClothes|4.5|1\nToiletries|1.2|1\nLaptop bag|2.4|1",
        {
          hint: "One per line: item | kg each | quantity.",
        },
      ),
    ],
    outputs: [
      numberOutput("totalKg", "Total weight", "kg"),
      numberOutput("remainingKg", "Remaining allowance", "kg"),
      booleanOutput("overLimit", "Over the limit"),
      numberOutput("overweightKg", "Overweight", "kg"),
      textOutput("heaviest", "Heaviest item"),
      listOutput("itemsKg", "Weight by item"),
    ],
    example: {},
    compute: (input) => {
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [item, kg, quantity] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!item || !kg)
            throw new Error("Each item needs “item | kg | quantity”.");
          return { item, kg: Number(kg), quantity: Number(quantity ?? 1) };
        });
      const result = luggageWeight({
        limitKg: inputNumber(input, "limitKg"),
        items,
      });
      return {
        totalKg: result.totalKg,
        remainingKg: result.remainingKg,
        overLimit: result.overLimit,
        overweightKg: result.overweightKg,
        heaviest: result.heaviest,
        itemsKg: result.itemsKg.map(
          (entry) => `${entry.item}: ${entry.total} kg`,
        ),
      };
    },
  }),
];
