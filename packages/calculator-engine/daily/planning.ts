/**
 * Rule-based planning: checklists, rotations, maintenance and templates.
 *
 * Every generated checklist is a starting draft built from explicit rules
 * (trip length, climate, household size, time before an event). It never
 * claims to be a personalized professional plan.
 */
import { formatMinutes, round } from "./types.ts";
import {
  addDays,
  compareIso,
  daysBetween,
  parseIsoDate,
  weekdayName,
} from "./calendar.ts";

export const CLIMATES = ["hot", "mild", "cold", "mixed"] as const;
export const TRIP_TYPES = [
  "city",
  "beach",
  "business",
  "outdoors",
  "family",
] as const;

export function packingList(options: {
  days: number;
  climate: (typeof CLIMATES)[number];
  tripType: (typeof TRIP_TYPES)[number];
  travelers: number;
  laundry: boolean;
  carryOnOnly: boolean;
}): {
  groups: { group: string; items: string[] }[];
  itemCount: number;
  lines: string[];
} {
  const days = Math.round(options.days);
  if (days < 1 || days > 60) throw new Error("Trip length must be 1–60 days.");
  const travelers = Math.round(options.travelers);
  if (travelers < 1 || travelers > 12)
    throw new Error("Travellers must be 1–12.");
  const laundryEvery = options.laundry ? 5 : days + 1;
  const outfits = Math.min(days, laundryEvery) + 1;
  const cold = options.climate === "cold";
  const hot = options.climate === "hot";
  const mixed = options.climate === "mixed";

  const clothing = [
    `${outfits} × everyday tops`,
    `${Math.max(1, Math.ceil(outfits / 2))} × bottoms`,
    `${Math.min(days, 7)} × underwear and socks`,
    "1 comfortable walking shoes",
    ...(options.tripType === "business" ? ["1 smart outfit"] : []),
    ...(options.tripType === "beach"
      ? ["Swimwear", "Sun hat", "Flip-flops"]
      : []),
    ...(options.tripType === "outdoors"
      ? ["Hiking boots", "Rain shell", "Quick-dry layer"]
      : []),
    ...(cold ? ["Warm jacket", "Thermal layers", "Gloves and beanie"] : []),
    ...(hot ? ["Light breathable layers", "Extra socks"] : []),
    ...(mixed ? ["Packable rain layer", "One warm layer"] : []),
    `${Math.min(days, 5)} × sleepwear or comfortable rest clothes`,
    ...(options.laundry ? ["Laundry bag"] : []),
  ];
  const toiletries = [
    "Toothbrush and toothpaste",
    "Deodorant",
    "Shampoo and body wash (travel size)",
    "Sunscreen",
    "Basic first-aid (plasters, pain relief, personal medication)",
    ...(cold ? ["Lip balm and moisturizer"] : []),
  ];
  const tech = [
    "Phone and charger",
    "Power bank",
    "Travel adapter",
    ...(options.tripType === "business"
      ? ["Laptop and charger", "Notebook and pen"]
      : []),
    ...(options.tripType === "outdoors" ? ["Offline maps downloaded"] : []),
  ];
  const documents = [
    "ID / passport",
    "Booking confirmations (offline copy)",
    "Travel insurance details",
    "Payment cards and a little local cash",
    "Emergency contact card",
  ];
  const extras = [
    "Reusable water bottle",
    "Snacks",
    "Day bag",
    "Medication list",
    ...(options.tripType === "family"
      ? ["Kids' activity pack", "Wet wipes", "Snack containers"]
      : []),
    ...(options.carryOnOnly ? ["Liquids in a 100 ml clear bag"] : []),
  ];
  const groups = [
    { group: "Clothing", items: clothing },
    { group: "Toiletries", items: toiletries },
    { group: "Tech", items: tech },
    { group: "Documents", items: documents },
    { group: "Extras", items: extras },
  ];
  const itemCount = groups.reduce((sum, group) => sum + group.items.length, 0);
  return {
    groups,
    itemCount,
    lines: groups.flatMap((group) => [
      group.group,
      ...group.items.map((item) => `- ${item}`),
    ]),
  };
}

export type ChecklistTask = {
  title: string;
  phase: string;
  due: string;
  done: boolean;
};

function phasedChecklist(options: {
  anchor: string;
  today: string;
  entries: readonly { title: string; offsetDays: number; phase: string }[];
}): {
  tasks: ChecklistTask[];
  overdue: number;
  next: string;
  total: number;
} {
  const tasks = options.entries
    .map((entry) => ({
      title: entry.title,
      phase: entry.phase,
      due: addDays(options.anchor, entry.offsetDays),
      done: false,
    }))
    .sort((a, b) => compareIso(a.due, b.due));
  const overdue = tasks.filter(
    (task) => compareIso(task.due, options.today) < 0,
  ).length;
  const next = tasks.find((task) => compareIso(task.due, options.today) >= 0);
  return {
    tasks,
    overdue,
    next: next
      ? `${next.title} by ${next.due}`
      : "All pre-event tasks are behind you",
    total: tasks.length,
  };
}

export function movingChecklist(options: {
  moveDate: string;
  today: string;
  bedrooms: number;
  distanceKm: number;
}): {
  tasks: ChecklistTask[];
  overdue: number;
  next: string;
  total: number;
  weeksLeft: number;
  lines: string[];
  packingBoxEstimate: number;
  moverNote: string;
} {
  parseIsoDate(options.moveDate);
  parseIsoDate(options.today);
  const bedrooms = Math.round(options.bedrooms);
  if (bedrooms < 0 || bedrooms > 10) throw new Error("Bedrooms must be 0–10.");
  if (options.distanceKm < 0) throw new Error("Distance must not be negative.");
  const result = phasedChecklist({
    anchor: options.moveDate,
    today: options.today,
    entries: [
      {
        title: "Confirm budget and move date",
        offsetDays: -56,
        phase: "8 weeks before",
      },
      {
        title: "Get three removal quotes",
        offsetDays: -49,
        phase: "8 weeks before",
      },
      { title: "Book movers or van", offsetDays: -42, phase: "6 weeks before" },
      {
        title: "Declutter one room at a time",
        offsetDays: -35,
        phase: "5 weeks before",
      },
      {
        title: "Notify landlord or agent",
        offsetDays: -30,
        phase: "4 weeks before",
      },
      {
        title: "Order boxes and packing supplies",
        offsetDays: -28,
        phase: "4 weeks before",
      },
      {
        title: "Arrange utilities and internet at the new home",
        offsetDays: -21,
        phase: "3 weeks before",
      },
      {
        title: "Update address with banks and subscriptions",
        offsetDays: -14,
        phase: "2 weeks before",
      },
      {
        title: "Pack non-essentials by room",
        offsetDays: -14,
        phase: "2 weeks before",
      },
      {
        title: "Register address change with the post service",
        offsetDays: -10,
        phase: "10 days before",
      },
      {
        title: "Defrost fridge and deep clean old home",
        offsetDays: -3,
        phase: "Final week",
      },
      {
        title: "Pack an essentials box for night one",
        offsetDays: -2,
        phase: "Final week",
      },
      {
        title: "Confirm keys, parking and lift access",
        offsetDays: -1,
        phase: "Move day",
      },
      {
        title: "Meet movers and do a meter reading",
        offsetDays: 0,
        phase: "Move day",
      },
      {
        title: "Check every room before leaving",
        offsetDays: 0,
        phase: "Move day",
      },
      { title: "Unpack kitchen and beds first", offsetDays: 1, phase: "After" },
      {
        title: "Update government address records",
        offsetDays: 7,
        phase: "After",
      },
      { title: "Dispose of packing waste", offsetDays: 10, phase: "After" },
    ],
  });
  const boxes = 8 + bedrooms * 6;
  return {
    ...result,
    weeksLeft: Math.ceil(daysBetween(options.today, options.moveDate) / 7),
    lines: result.tasks.map(
      (task) =>
        `[${task.done ? "x" : " "}] ${task.due}  ${task.title} (${task.phase})`,
    ),
    packingBoxEstimate: boxes,
    moverNote:
      options.distanceKm > 100
        ? "Long-distance move: prefer movers with transit insurance and a delivery window."
        : "Local move: a van and two helpers usually covers a household this size.",
  };
}

export function weddingChecklist(options: {
  weddingDate: string;
  today: string;
}): {
  tasks: ChecklistTask[];
  overdue: number;
  next: string;
  total: number;
  monthsLeft: number;
  lines: string[];
} {
  parseIsoDate(options.weddingDate);
  parseIsoDate(options.today);
  if (compareIso(options.weddingDate, options.today) < 0)
    throw new Error(
      "The wedding date is in the past. Pick the next celebration date.",
    );
  const result = phasedChecklist({
    anchor: options.weddingDate,
    today: options.today,
    entries: [
      {
        title: "Set a realistic guest count and total budget",
        offsetDays: -365,
        phase: "12+ months",
      },
      {
        title: "Choose the venue and hold the date",
        offsetDays: -330,
        phase: "12+ months",
      },
      { title: "Book photographer", offsetDays: -300, phase: "10–12 months" },
      {
        title: "Find attire and fitting appointments",
        offsetDays: -270,
        phase: "9 months",
      },
      { title: "Send save-the-dates", offsetDays: -240, phase: "8 months" },
      {
        title: "Book catering and cake tasting",
        offsetDays: -210,
        phase: "7 months",
      },
      {
        title: "Book officiant and music",
        offsetDays: -180,
        phase: "6 months",
      },
      {
        title: "Choose invitations and create the guest list",
        offsetDays: -150,
        phase: "5 months",
      },
      {
        title: "Book hair, makeup and transport",
        offsetDays: -120,
        phase: "4 months",
      },
      {
        title: "Send invitations and collect RSVPs",
        offsetDays: -90,
        phase: "3 months",
      },
      {
        title: "Plan the ceremony and vow draft",
        offsetDays: -60,
        phase: "2 months",
      },
      {
        title: "Arrange rings, licenses and final payments",
        offsetDays: -45,
        phase: "6 weeks",
      },
      {
        title: "Final dress and suit fitting",
        offsetDays: -30,
        phase: "1 month",
      },
      {
        title: "Confirm every vendor in writing",
        offsetDays: -21,
        phase: "3 weeks",
      },
      {
        title: "Write the seating plan and day timeline",
        offsetDays: -14,
        phase: "2 weeks",
      },
      {
        title: "Give vendor contact sheet to a trusted helper",
        offsetDays: -7,
        phase: "Final week",
      },
      {
        title: "Pack a wedding-day essentials kit",
        offsetDays: -3,
        phase: "Final week",
      },
    ],
  });
  return {
    ...result,
    monthsLeft: Math.max(
      0,
      Math.ceil(daysBetween(options.today, options.weddingDate) / 30),
    ),
    lines: result.tasks.map(
      (task) => `[ ] ${task.due}  ${task.title} (${task.phase})`,
    ),
  };
}

export function cleaningRotation(options: {
  rooms: readonly { room: string; minutes: number; timesPerWeek: number }[];
  daysPerWeek: number;
  startDate: string;
}): {
  schedule: { date: string; tasks: string[]; minutes: number }[];
  weeklyMinutes: number;
  averagePerDay: number;
} {
  const days = Math.round(options.daysPerWeek);
  if (days < 1 || days > 7)
    throw new Error("Cleaning days must be 1–7 per week.");
  if (options.rooms.length === 0) throw new Error("Add at least one room.");
  parseIsoDate(options.startDate);
  const instances: { room: string; minutes: number }[] = [];
  for (const room of options.rooms) {
    if (!room.room.trim()) throw new Error("Every room needs a name.");
    if (!(room.minutes > 0))
      throw new Error(`Room “${room.room}” needs positive minutes.`);
    const times = Math.round(room.timesPerWeek);
    if (times < 1 || times > 7)
      throw new Error(
        `Room “${room.room}” must be cleaned 1–7 times per week.`,
      );
    for (let index = 0; index < times; index += 1)
      instances.push({ room: room.room, minutes: room.minutes });
  }
  instances.sort((a, b) => b.minutes - a.minutes);
  const schedule = Array.from({ length: days }, (_, index) => ({
    date: addDays(options.startDate, index),
    tasks: [] as string[],
    minutes: 0,
  }));
  for (const task of instances) {
    const target = [...schedule].sort((a, b) => a.minutes - b.minutes)[0]!;
    target.tasks.push(task.room);
    target.minutes += task.minutes;
  }
  const weeklyMinutes = schedule.reduce((sum, day) => sum + day.minutes, 0);
  return {
    // A room cleaned more often than there are cleaning days appears twice
    // on a day; show that honestly as “Kitchen ×2”.
    schedule: schedule.map((day) => {
      const counts = new Map<string, number>();
      for (const room of day.tasks)
        counts.set(room, (counts.get(room) ?? 0) + 1);
      return {
        ...day,
        tasks: [...counts.entries()].map(([room, count]) =>
          count > 1 ? `${room} ×${count}` : room,
        ),
      };
    }),
    weeklyMinutes,
    averagePerDay: round(weeklyMinutes / days, 1),
  };
}

export function maintenanceSchedule(options: {
  startDate: string;
  tasks: readonly { task: string; frequencyMonths: number; lastDone: string }[];
}): {
  plan: {
    task: string;
    nextDue: string;
    daysUntil: number;
    overdue: boolean;
  }[];
  overdue: number;
  annualMinutesNote: string;
} {
  parseIsoDate(options.startDate);
  if (options.tasks.length === 0)
    throw new Error("Add at least one maintenance task.");
  const plan = options.tasks.map((task) => {
    parseIsoDate(task.lastDone);
    const months = Math.round(task.frequencyMonths);
    if (months < 1 || months > 120)
      throw new Error(`“${task.task}” frequency must be 1–120 months.`);
    const parts = parseIsoDate(task.lastDone);
    const monthIndex = parts.month - 1 + months;
    const year = parts.year + Math.floor(monthIndex / 12);
    const month = (monthIndex % 12) + 1;
    const nextDue = `${year}-${String(month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
    const daysUntil = daysBetween(options.startDate, nextDue);
    return { task: task.task, nextDue, daysUntil, overdue: daysUntil < 0 };
  });
  plan.sort((a, b) => a.daysUntil - b.daysUntil);
  return {
    plan,
    overdue: plan.filter((task) => task.overdue).length,
    annualMinutesNote:
      "Seasonal check: smoke alarms, gutters and heating filters are safety-critical.",
  };
}

export function mealPlanTemplate(options: {
  householdSize: number;
  startDate: string;
  dietary: "none" | "vegetarian" | "vegan" | "gluten-free";
}): {
  days: {
    date: string;
    weekday: string;
    breakfast: string;
    lunch: string;
    dinner: string;
    servings: number;
  }[];
  lines: string[];
  servings: number;
} {
  const people = Math.round(options.householdSize);
  if (people < 1 || people > 20)
    throw new Error("Household size must be 1–20.");
  parseIsoDate(options.startDate);
  const veggie =
    options.dietary === "vegetarian" || options.dietary === "vegan";
  const templates = [
    {
      breakfast: "Overnight oats with fruit",
      lunch: "Leftover grain bowl",
      dinner: veggie
        ? "Roast vegetable pasta"
        : "Sheet-pan chicken and vegetables",
    },
    {
      breakfast: "Eggs on toast",
      lunch: "Soup and bread",
      dinner: veggie
        ? "Chickpea curry with rice"
        : "Beef and vegetable stir-fry",
    },
    {
      breakfast: "Yogurt and granola",
      lunch: "Big salad with beans",
      dinner: veggie ? "Black bean tacos" : "Fish tacos",
    },
    {
      breakfast: "Smoothie and toast",
      lunch: "Leftovers",
      dinner: veggie ? "Lentil shepherd's pie" : "Chicken traybake",
    },
    {
      breakfast: "Porridge",
      lunch: "Hummus wraps",
      dinner: veggie ? "Tofu noodles" : "Prawn noodles",
    },
    {
      breakfast: "Pancakes",
      lunch: "Cheese toasties",
      dinner: veggie ? "Margherita pizza" : "Homemade pizza",
    },
    {
      breakfast: "Fruit and yogurt",
      lunch: "Roast leftovers",
      dinner: veggie ? "Vegetable stew" : "Roast dinner",
    },
  ];
  const days = templates.map((template, index) => {
    const date = addDays(options.startDate, index);
    return { date, weekday: weekdayName(date), ...template, servings: people };
  });
  return {
    days,
    lines: days.map(
      (day) =>
        `${day.weekday} ${day.date}: B ${day.breakfast} · L ${day.lunch} · D ${day.dinner} (${day.servings} servings)`,
    ),
    servings: people * 7 * 3,
  };
}

export function eventTimeline(options: {
  eventDate: string;
  startTime: string;
  durationMinutes: number;
}): {
  items: { label: string; offsetMinutes: number }[];
  lines: string[];
  totalMinutes: number;
} {
  parseIsoDate(options.eventDate);
  const duration = Math.round(options.durationMinutes);
  if (!(duration > 0) || duration > 24 * 60)
    throw new Error("Event duration must be 1–1440 minutes.");
  const items = [
    { label: "Final vendor confirmations", offsetMinutes: -7 * 24 * 60 },
    { label: "Send reminders to guests", offsetMinutes: -2 * 24 * 60 },
    { label: "Prepare supplies and playlist", offsetMinutes: -24 * 60 },
    { label: "Venue setup and decorations", offsetMinutes: -120 },
    { label: "Catering delivery and checks", offsetMinutes: -90 },
    { label: "Doors open / guests arrive", offsetMinutes: -15 },
    { label: "Event starts", offsetMinutes: 0 },
    { label: "Midpoint check-in", offsetMinutes: Math.round(duration / 2) },
    { label: "Event ends", offsetMinutes: duration },
    { label: "Cleanup and thank-you notes", offsetMinutes: duration + 45 },
  ];
  return {
    items,
    lines: items.map(
      (item) =>
        `${item.offsetMinutes < 0 ? "T−" : "T+"}${formatMinutes(Math.abs(item.offsetMinutes))}  ${item.label}`,
    ),
    totalMinutes: duration + 45,
  };
}

/**
 * Assign recurring chores to people by remaining capacity.
 * Each chore instance goes to the person with the most capacity left, so the
 * split stays fair even when one chore is much longer than others.
 */
export function choreAssignment(options: {
  people: readonly { name: string; capacityHours: number }[];
  chores: readonly { chore: string; minutes: number; timesPerWeek: number }[];
}): {
  assignments: {
    name: string;
    tasks: string[];
    minutes: number;
    hours: number;
    pctOfTotal: number;
  }[];
  balanced: boolean;
  totalMinutes: number;
  busiest: string;
  lightest: string;
  unassigned: string[];
} {
  if (options.people.length === 0) throw new Error("Add at least one person.");
  const names = new Set<string>();
  const people = options.people.map((person) => {
    const name = person.name.trim();
    if (!name) throw new Error("Every person needs a name.");
    if (names.has(name)) throw new Error("Person names must be unique.");
    names.add(name);
    if (!(person.capacityHours > 0))
      throw new Error(`“${name}” needs a positive capacity.`);
    return {
      name,
      capacity: person.capacityHours * 60,
      used: 0,
      tasks: [] as string[],
    };
  });
  const instances: { label: string; minutes: number }[] = [];
  for (const chore of options.chores) {
    if (!chore.chore.trim()) throw new Error("Every chore needs a name.");
    const times = Math.round(chore.timesPerWeek);
    if (!(chore.minutes > 0))
      throw new Error(`“${chore.chore}” needs positive minutes.`);
    if (times < 1 || times > 14)
      throw new Error(`“${chore.chore}” must happen 1–14 times per week.`);
    for (let index = 0; index < times; index += 1)
      instances.push({ label: chore.chore, minutes: chore.minutes });
  }
  if (instances.length === 0) throw new Error("Add at least one chore.");
  instances.sort((a, b) => b.minutes - a.minutes);
  const unassigned: string[] = [];
  for (const instance of instances) {
    const withCapacity = people.filter(
      (person) => person.used + instance.minutes <= person.capacity,
    );
    const target =
      withCapacity.length > 0
        ? withCapacity.sort(
            (a, b) => b.capacity - b.used - (a.capacity - a.used),
          )[0]!
        : [...people].sort((a, b) => a.used - b.used)[0]!;
    if (target.used + instance.minutes > target.capacity)
      unassigned.push(instance.label);
    target.used += instance.minutes;
    target.tasks.push(instance.label);
  }
  const totalMinutes = instances.reduce(
    (sum, instance) => sum + instance.minutes,
    0,
  );
  const assignments = people
    .map((person) => ({
      name: person.name,
      tasks: person.tasks,
      minutes: person.used,
      hours: round(person.used / 60, 2),
      pctOfTotal:
        totalMinutes > 0 ? round((person.used / totalMinutes) * 100, 1) : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);
  const spread =
    assignments[0]!.minutes - assignments[assignments.length - 1]!.minutes;
  return {
    assignments,
    balanced: spread <= 60,
    totalMinutes,
    busiest: assignments[0]!.name,
    lightest: assignments[assignments.length - 1]!.name,
    unassigned,
  };
}

/** Split a budget across weeks for a monthly planner. */
export function monthlyBudgetSplit(options: {
  monthBudget: number;
  weeks: number;
  fixedShare: number;
}): { perWeek: number[]; fixed: number; flexible: number; lines: string[] } {
  const weeks = Math.max(1, Math.round(options.weeks));
  const fixed = round(
    options.monthBudget * (Math.min(90, Math.max(0, options.fixedShare)) / 100),
    2,
  );
  const flexible = round(options.monthBudget - fixed, 2);
  const perWeek = Array.from({ length: weeks }, () =>
    round(flexible / weeks, 2),
  );
  return {
    perWeek,
    fixed,
    flexible,
    lines: perWeek.map((amount, index) => `Week ${index + 1}: ${amount}`),
  };
}
