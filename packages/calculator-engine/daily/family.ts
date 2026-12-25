/**
 * Family and social organization: assignments, guest lists and party plans.
 *
 * Secret Santa uses a seeded shuffle (reproducible, not secure) and always
 * validates that no one draws themselves or an excluded person.
 */
import { round } from "./types.ts";
import { shuffleWithSeed } from "./decisions.ts";
import { parseClock } from "./time.ts";
import { compareIso, parseIsoDate } from "./calendar.ts";

export type SantaParticipant = { name: string; exclude?: readonly string[] };

export function secretSanta(options: {
  participants: readonly SantaParticipant[];
  seed: number;
}): {
  pairs: { giver: string; receiver: string }[];
  attempts: number;
  valid: boolean;
} {
  const names = options.participants.map((participant) =>
    participant.name.trim(),
  );
  if (names.length < 3)
    throw new Error("Secret Santa needs at least three participants.");
  if (new Set(names).size !== names.length)
    throw new Error("Participant names must be unique.");
  const exclusions = new Map<string, Set<string>>();
  for (const participant of options.participants) {
    const excluded = new Set(
      (participant.exclude ?? []).map((name) => name.trim()).filter(Boolean),
    );
    for (const name of excluded)
      if (!names.includes(name))
        throw new Error(`“${name}” is not a participant.`);
    if (excluded.has(participant.name.trim()))
      throw new Error(
        `“${participant.name}” cannot exclude themselves; self-assignment is already prevented.`,
      );
    exclusions.set(participant.name.trim(), excluded);
  }
  const recipients = [...names];
  for (let attempt = 1; attempt <= 200; attempt += 1) {
    const shuffled = shuffleWithSeed(recipients, options.seed + attempt * 7919);
    const valid = names.every((giver, index) => {
      const receiver = shuffled[index]!;
      return receiver !== giver && !exclusions.get(giver)!.has(receiver);
    });
    if (valid)
      return {
        pairs: names.map((giver, index) => ({
          giver,
          receiver: shuffled[index]!,
        })),
        attempts: attempt,
        valid: true,
      };
  }
  throw new Error(
    "No valid assignment exists with these exclusions. Remove an exclusion or add a participant.",
  );
}

export function guestListSummary(options: {
  guests: readonly {
    name: string;
    status: string;
    partySize?: number;
    dietary?: string;
  }[];
  capacity?: number;
}): {
  confirmed: number;
  pending: number;
  declined: number;
  seatsUsed: number;
  seatsLeft: number | null;
  dietary: { diet: string; count: number }[];
  overCapacity: boolean;
} {
  if (options.guests.length === 0) throw new Error("Add at least one guest.");
  const counts = { confirmed: 0, pending: 0, declined: 0 };
  let seats = 0;
  const dietary = new Map<string, number>();
  for (const guest of options.guests) {
    if (!guest.name.trim()) throw new Error("Every guest needs a name.");
    const status = guest.status.trim().toLowerCase();
    const party = Math.max(1, Math.round(guest.partySize ?? 1));
    if (status.startsWith("confirm") || status === "yes") {
      counts.confirmed += 1;
      seats += party;
    } else if (status.startsWith("declin") || status === "no")
      counts.declined += 1;
    else if (status.startsWith("pend") || status === "maybe" || status === "")
      counts.pending += 1;
    else
      throw new Error(
        `“${guest.status}” is not a guest status (confirmed, pending, declined).`,
      );
    const diet = guest.dietary?.trim().toLowerCase();
    if (diet && (status.startsWith("confirm") || status === "yes"))
      dietary.set(diet, (dietary.get(diet) ?? 0) + party);
  }
  const capacity = options.capacity;
  if (capacity !== undefined && !(capacity >= 0))
    throw new Error("Capacity must not be negative.");
  return {
    confirmed: counts.confirmed,
    pending: counts.pending,
    declined: counts.declined,
    seatsUsed: seats,
    seatsLeft: capacity === undefined ? null : capacity - seats,
    dietary: [...dietary.entries()]
      .map(([diet, count]) => ({ diet, count }))
      .sort((a, b) => b.count - a.count),
    overCapacity: capacity !== undefined && seats > capacity,
  };
}

/** Food and drink quantities for a party, using a documented per-guest rule. */
export function partyPlan(options: {
  guests: number;
  hours: number;
  budget: number;
  meal: "snacks" | "dinner" | "dessert";
}): {
  drinks: number;
  iceKg: number;
  mains: number;
  sides: number;
  desserts: number;
  perGuest: number;
  lines: string[];
} {
  const guests = Math.round(options.guests);
  const hours = Math.max(1, Math.round(options.hours));
  if (guests < 1 || guests > 500) throw new Error("Guests must be 1–500.");
  if (!(options.budget > 0)) throw new Error("Budget must be positive.");
  // Rule of thumb: two drinks in the first hour, one per hour after.
  const drinks = guests * Math.ceil(2 + Math.max(0, hours - 1));
  const iceKg = round((drinks * 0.2) / 0.9, 1);
  const mains =
    options.meal === "snacks" ? Math.ceil(guests * 4) : Math.ceil(guests * 1.1);
  const sides =
    options.meal === "snacks" ? Math.ceil(guests * 2) : Math.ceil(guests * 1.5);
  const desserts =
    options.meal === "dessert"
      ? Math.ceil(guests * 2)
      : Math.ceil(guests * 0.8);
  const perGuest = round(options.budget / guests, 2);
  return {
    drinks,
    iceKg,
    mains,
    sides,
    desserts,
    perGuest,
    lines: [
      `${drinks} drinks (incl. non-alcoholic)`,
      `${iceKg} kg ice`,
      `${mains} main portions`,
      `${sides} side portions`,
      `${desserts} dessert portions`,
      `${perGuest} budget per guest`,
    ],
  };
}

/** Detect overlapping events for the same person on the same date. */
export function familyConflicts(
  events: readonly {
    member: string;
    date: string;
    start: string;
    end: string;
    activity?: string;
  }[],
): {
  conflicts: { member: string; date: string; first: string; second: string }[];
  busyPerMember: { member: string; events: number; minutes: number }[];
} {
  if (events.length === 0) throw new Error("Add at least one event.");
  const conflicts: {
    member: string;
    date: string;
    first: string;
    second: string;
  }[] = [];
  const busy = new Map<string, { events: number; minutes: number }>();
  for (const event of events) {
    parseIsoDate(event.date);
    const start = parseClock(event.start);
    let end = parseClock(event.end);
    if (end <= start) end += 86_400;
    const entry = busy.get(event.member) ?? { events: 0, minutes: 0 };
    entry.events += 1;
    entry.minutes += (end - start) / 60;
    busy.set(event.member, entry);
  }
  const grouped = new Map<string, typeof events>();
  for (const event of events) {
    const key = `${event.member}|${event.date}`;
    grouped.set(key, [...(grouped.get(key) ?? []), event]);
  }
  for (const [key, group] of grouped) {
    const sorted = [...group].sort(
      (a, b) => parseClock(a.start) - parseClock(b.start),
    );
    for (let index = 1; index < sorted.length; index += 1) {
      const previous = sorted[index - 1]!;
      const current = sorted[index]!;
      let previousEnd = parseClock(previous.end);
      if (previousEnd <= parseClock(previous.start)) previousEnd += 86_400;
      if (parseClock(current.start) < previousEnd)
        conflicts.push({
          member: previous.member,
          date: previous.date,
          first:
            `${previous.start}–${previous.end} ${previous.activity ?? ""}`.trim(),
          second:
            `${current.start}–${current.end} ${current.activity ?? ""}`.trim(),
        });
    }
    void key;
  }
  return {
    conflicts,
    busyPerMember: [...busy.entries()].map(([member, value]) => ({
      member,
      events: value.events,
      minutes: round(value.minutes, 0),
    })),
  };
}

/** Dates when every member is free. */
export function groupAvailability(options: {
  dates: readonly string[];
  members: readonly { name: string; busy: readonly string[] }[];
}): {
  freeDates: string[];
  bestDates: string[];
  perMember: { name: string; free: number }[];
} {
  if (options.dates.length === 0)
    throw new Error("Add at least one candidate date.");
  if (options.members.length === 0) throw new Error("Add at least one member.");
  for (const date of options.dates) parseIsoDate(date);
  const sorted = [...new Set(options.dates)].sort(compareIso);
  const perMember = options.members.map((member) => {
    const busy = new Set(member.busy);
    return {
      name: member.name,
      free: sorted.filter((date) => !busy.has(date)).length,
    };
  });
  const freeDates = sorted.filter((date) =>
    options.members.every((member) => !member.busy.includes(date)),
  );
  return { freeDates, bestDates: freeDates.slice(0, 3), perMember };
}

/**
 * Age-aware chore assignment for a family.
 * Each chore instance goes to the least-loaded eligible member, so younger
 * members are never given a chore above their minimum age.
 */
export function familyChoreAssignment(options: {
  members: readonly { name: string; age: number }[];
  chores: readonly {
    chore: string;
    minutes: number;
    minAge: number;
    timesPerWeek: number;
  }[];
}): {
  assignments: {
    name: string;
    age: number;
    tasks: string[];
    minutes: number;
    hours: number;
  }[];
  ineligible: string[];
  balanced: boolean;
  totalMinutes: number;
} {
  if (options.members.length === 0)
    throw new Error("Add at least one family member.");
  const members = options.members.map((member) => {
    if (!member.name.trim()) throw new Error("Every member needs a name.");
    if (!(member.age >= 0 && member.age <= 120))
      throw new Error("Ages must be 0–120.");
    return {
      name: member.name.trim(),
      age: Math.round(member.age),
      used: 0,
      tasks: [] as string[],
    };
  });
  if (new Set(members.map((member) => member.name)).size !== members.length)
    throw new Error("Member names must be unique.");
  const instances: { label: string; minutes: number; minAge: number }[] = [];
  for (const chore of options.chores) {
    if (!chore.chore.trim()) throw new Error("Every chore needs a name.");
    const times = Math.round(chore.timesPerWeek);
    if (!(chore.minutes > 0))
      throw new Error(`“${chore.chore}” needs positive minutes.`);
    if (!(chore.minAge >= 0))
      throw new Error("Minimum age must not be negative.");
    if (times < 1 || times > 14)
      throw new Error(`“${chore.chore}” must happen 1–14 times per week.`);
    for (let index = 0; index < times; index += 1)
      instances.push({
        label: chore.chore,
        minutes: chore.minutes,
        minAge: chore.minAge,
      });
  }
  if (instances.length === 0) throw new Error("Add at least one chore.");
  const ineligible: string[] = [];
  for (const instance of [...instances].sort((a, b) => b.minutes - a.minutes)) {
    const eligible = members.filter((member) => member.age >= instance.minAge);
    if (eligible.length === 0) {
      ineligible.push(instance.label);
      continue;
    }
    const target = [...eligible].sort((a, b) => a.used - b.used)[0]!;
    target.used += instance.minutes;
    target.tasks.push(instance.label);
  }
  const totalMinutes = instances.reduce(
    (sum, instance) => sum + instance.minutes,
    0,
  );
  const assignments = members
    .map((member) => ({
      name: member.name,
      age: member.age,
      tasks: member.tasks,
      minutes: member.used,
      hours: round(member.used / 60, 2),
    }))
    .sort((a, b) => b.minutes - a.minutes);
  return {
    assignments,
    ineligible,
    balanced:
      assignments[0]!.minutes - assignments[assignments.length - 1]!.minutes <=
      30,
    totalMinutes,
  };
}

export function giftIdeaSummary(options: {
  people: readonly { name: string; budget: number }[];
  ideas: readonly {
    person: string;
    idea: string;
    price: number;
    status: string;
  }[];
}): {
  perPerson: {
    name: string;
    ideas: number;
    cheapest: string;
    budget: number;
    bestIdea: string;
  }[];
  totalPlanned: number;
  totalBudget: number;
} {
  if (options.people.length === 0) throw new Error("Add at least one person.");
  const perPerson = options.people.map((person) => {
    const ideas = options.ideas.filter((idea) => idea.person === person.name);
    const sorted = [...ideas].sort((a, b) => a.price - b.price);
    return {
      name: person.name,
      ideas: ideas.length,
      cheapest: sorted[0]
        ? `${sorted[0].idea} (${sorted[0].price})`
        : "No ideas yet",
      budget: person.budget,
      bestIdea:
        sorted.find((idea) => idea.status.toLowerCase().startsWith("buy"))
          ?.idea ??
        sorted[0]?.idea ??
        "Add an idea",
    };
  });
  return {
    perPerson,
    totalPlanned: round(
      options.ideas.reduce((sum, idea) => sum + idea.price, 0),
      2,
    ),
    totalBudget: round(
      options.people.reduce((sum, person) => sum + person.budget, 0),
      2,
    ),
  };
}
