import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  DAILY_CAPABILITIES,
  DAILY_GROUPS,
  DAILY_SPECS,
  assertDailyCatalog,
} from "../packages/calculator-engine/daily/catalog.ts";
import { CALCULATORS } from "../packages/calculator-engine/catalog.ts";
import {
  buildIcsEvent,
  csvField,
  countdownState,
  daysBetween,
  familyChoreAssignment,
  goalProgress,
  groupSettlement,
  habitStreaks,
  intervalPlan,
  lapStats,
  meetingOverlap,
  monthGrid,
  nextAlarm,
  nextAnnualOccurrence,
  parseCsv,
  parseEnvelope,
  pickActivities,
  pomodoroPlan,
  recurrenceDates,
  sanitizeRecord,
  scaleRecipe,
  secretSanta,
  stopwatchElapsedMs,
  unitPriceComparison,
  usFederalHolidays,
  weightedMatrix,
  worldClockTimes,
  zonedTimeToUtc,
  electricityBill,
} from "../packages/calculator-engine/daily/index.ts";
import {
  DAILY_WORKFLOWS,
  runWorkflow,
  validateWorkflow,
} from "../packages/workflow-engine/index.ts";
import { getTool, registry } from "../packages/tool-registry/index.ts";
import { calculatorToolUi } from "../apps/web/lib/calculator-tool-ui.ts";
import {
  DAILY_WORKSPACE,
  dailyWorkspaceConfig,
} from "../apps/web/lib/daily-data.ts";
import { DAILY_COLLECTIONS } from "../apps/web/lib/daily-content.ts";

describe("Phase 11 Daily catalog", () => {
  it("publishes exactly 100 capabilities across ten groups", () => {
    expect(assertDailyCatalog()).toBe(100);
    expect(
      DAILY_GROUPS.map(
        (group) => group.specs.length + (group.reused?.length ?? 0),
      ),
    ).toEqual([15, 15, 10, 10, 10, 10, 10, 10, 5, 5]);
    expect(DAILY_CAPABILITIES).toHaveLength(100);
    expect(
      new Set(DAILY_CAPABILITIES.map((capability) => capability.id)).size,
    ).toBe(100);
  });

  it("gives every capability a unique spec, slug and Daily topic", () => {
    const ids = DAILY_SPECS.map((spec) => spec.id);
    const slugs = DAILY_SPECS.map((spec) => spec.slug);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(DAILY_SPECS.every((spec) => spec.division === "daily")).toBe(true);
    expect(
      DAILY_SPECS.every((spec) =>
        [
          "time",
          "productivity",
          "calendar",
          "travel",
          "shopping",
          "household",
          "cooking",
          "family",
          "decisions",
          "digital",
        ].includes(spec.topic),
      ),
    ).toBe(true);
  });

  it("reuses the published fuel calculator instead of duplicating it", () => {
    const fuel = DAILY_CAPABILITIES.find(
      (capability) => capability.specId === "fuel_cost_calculator",
    );
    expect(fuel?.href).toBe("/calculators/fuel-cost");
    expect(getTool("fuel_cost_calculator")?.category).toBe("calculators");
  });

  it("adds every Daily tool to the canonical registry and calculator list", () => {
    const dailyTools = registry.filter((tool) => tool.category === "daily");
    expect(dailyTools).toHaveLength(99);
    expect(
      CALCULATORS.filter((spec) => spec.division === "daily"),
    ).toHaveLength(99);
    for (const spec of DAILY_SPECS) {
      expect(getTool(spec.id), spec.id).toBeDefined();
      expect(getTool(spec.id)?.category).toBe("daily");
    }
  });

  it("gives every Daily tool a website UI configuration", () => {
    for (const spec of DAILY_SPECS)
      expect(calculatorToolUi[spec.id], spec.id).toBeDefined();
  });

  it("maps every capability to a workspace or an explicit form-only choice", () => {
    for (const capability of DAILY_CAPABILITIES) {
      const config = dailyWorkspaceConfig(capability.specId);
      expect(
        ["timer", "clock", "collection", "calendar", "matrix", "none"].includes(
          config.kind,
        ),
        capability.specId,
      ).toBe(true);
    }
    expect(Object.keys(DAILY_WORKSPACE).length).toBeGreaterThanOrEqual(95);
    expect(DAILY_COLLECTIONS.length).toBeGreaterThanOrEqual(5);
  });
});

describe("Daily time engine", () => {
  it("derives countdown time from timestamps, not ticks", () => {
    const state = countdownState(1_000_000, 990_000);
    expect(state.remainingSeconds).toBe(10);
    expect(state.finished).toBe(false);
    const late = countdownState(1_000_000, 1_005_000);
    expect(late.finished).toBe(true);
    expect(late.overrunSeconds).toBe(5);
  });

  it("subtracts paused spans from a stopwatch", () => {
    expect(
      stopwatchElapsedMs(1_000, 11_000, [{ start: 3_000, end: 5_000 }]),
    ).toBe(8_000);
  });

  it("turns cumulative laps into splits and stats", () => {
    const stats = lapStats([90, 205, 290]);
    expect(stats.laps).toEqual([90, 115, 85]);
    expect(stats.total).toBe(290);
    expect(stats.fastest).toBe(85);
    expect(stats.slowest).toBe(115);
    expect(stats.consistencyPct).toBeGreaterThan(0);
    expect(stats.consistencyPct).toBeLessThan(100);
  });

  it("builds Pomodoro and interval totals", () => {
    const pomodoro = pomodoroPlan({
      workMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      cyclesBeforeLong: 4,
      totalWorkCycles: 4,
    });
    expect(pomodoro.focusMinutes).toBe(100);
    expect(pomodoro.breakMinutes).toBe(15);
    expect(pomodoro.totalMinutes).toBe(115);
    const interval = intervalPlan({
      rounds: 8,
      workSeconds: 30,
      restSeconds: 15,
      warmupSeconds: 60,
      cooldownSeconds: 60,
    });
    expect(interval.totalSeconds).toBe(465);
    expect(interval.workSeconds).toBe(240);
    expect(interval.restSeconds).toBe(105);
  });

  it("finds the next alarm across midnight and on weekdays only", () => {
    const alarm = nextAlarm({
      alarmTime: "07:00",
      nowDate: "2026-12-23",
      nowTime: "22:30",
      repeat: "weekdays",
    });
    expect(alarm.nextDate).toBe("2026-12-24");
    expect(alarm.minutesUntil).toBe(510);
    const fridayNight = nextAlarm({
      alarmTime: "07:00",
      nowDate: "2026-12-25",
      nowTime: "23:00",
      repeat: "weekdays",
    });
    expect(fridayNight.weekday).toBe("Monday");
  });

  it("applies daylight saving to world clocks", () => {
    const june = worldClockTimes("2026-06-01T12:00Z", ["America/New_York"]);
    expect(june[0]!.time).toBe("08:00");
    expect(june[0]!.offsetLabel).toBe("UTC−04:00");
    const january = worldClockTimes("2026-01-15T12:00Z", ["America/New_York"]);
    expect(january[0]!.time).toBe("07:00");
    expect(january[0]!.offsetLabel).toBe("UTC−05:00");
  });

  it("resolves wall-clock times in a zone around DST", () => {
    expect(zonedTimeToUtc("2026-07-01", "12:00", "America/New_York")).toBe(
      Date.UTC(2026, 6, 1, 16, 0),
    );
    expect(zonedTimeToUtc("2026-01-01", "12:00", "America/New_York")).toBe(
      Date.UTC(2026, 0, 1, 17, 0),
    );
  });

  it("finds shared business hours across time zones", () => {
    const result = meetingOverlap({
      dateIso: "2026-06-01",
      zones: ["Europe/London", "Asia/Kolkata"],
    });
    expect(result.bestScore).toBeGreaterThanOrEqual(1);
    expect(result.perHour).toHaveLength(24);
  });

  it("rejects unknown IANA zones with a readable error", () => {
    expect(() =>
      worldClockTimes("2026-06-01T12:00Z", ["Mars/Olympus"]),
    ).toThrow(/IANA/);
  });
});

describe("Daily calendar engine", () => {
  it("builds whole-week month grids including leap years", () => {
    const grid = monthGrid("2024-02");
    expect(grid.weeks).toHaveLength(5);
    expect(grid.days.filter((day) => day.inMonth)).toHaveLength(29);
    expect(grid.headers[0]).toBe("Mon");
    const sunday = monthGrid("2024-02", 0);
    expect(sunday.headers[0]).toBe("Sun");
  });

  it("expands weekly recurrences with chosen weekdays", () => {
    const dates = recurrenceDates({
      start: "2026-12-21",
      frequency: "weekly",
      interval: 1,
      count: 5,
      weekdays: [1, 3],
    });
    expect(dates).toEqual([
      "2026-12-21",
      "2026-12-23",
      "2026-12-28",
      "2026-12-30",
      "2027-01-04",
    ]);
  });

  it("clamps monthly recurrences to shorter months", () => {
    const dates = recurrenceDates({
      start: "2026-01-31",
      frequency: "monthly",
      interval: 1,
      count: 3,
    });
    expect(dates).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
  });

  it("handles leap-day birthdays", () => {
    const next = nextAnnualOccurrence("2000-02-29", "2026-12-23");
    expect(next.nextDate).toBe("2027-02-28");
    expect(next.turning).toBe(27);
  });

  it("computes US federal holidays and observed dates", () => {
    const holidays = usFederalHolidays(2027);
    expect(holidays).toHaveLength(11);
    const independence = holidays.find(
      (holiday) => holiday.name === "Independence Day",
    )!;
    expect(independence.date).toBe("2027-07-04");
    expect(independence.observed).toBe("2027-07-05");
  });

  it("builds a valid ICS event with escaped text", () => {
    const event = buildIcsEvent({
      title: "Dentist, check-up",
      date: "2027-01-05",
      startTime: "09:30",
      durationMinutes: 45,
      timeZone: "Europe/London",
    });
    expect(event.startUtc).toBe("2027-01-05T09:30:00.000Z");
    expect(event.endUtc).toBe("2027-01-05T10:15:00.000Z");
    expect(event.ics).toContain("BEGIN:VCALENDAR");
    expect(event.ics).toContain("SUMMARY:Dentist\\, check-up");
    expect(event.ics).toContain("DTSTART:20270105T093000Z");
  });

  it("counts days across year boundaries", () => {
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2027-01-01", "2026-12-31")).toBe(-1);
  });
});

describe("Daily productivity and family engine", () => {
  it("tracks habit streaks and weekly targets", () => {
    const habit = habitStreaks({
      dates: ["2026-12-20", "2026-12-21", "2026-12-22"],
      today: "2026-12-23",
      targetPerWeek: 5,
    });
    expect(habit.currentStreak).toBe(3);
    expect(habit.bestStreak).toBe(3);
    expect(habit.missingToday).toBe(true);
    expect(habit.weeklyTargetMet).toBe(false);
  });

  it("compares goal progress with the required pace", () => {
    const goal = goalProgress({
      target: 100,
      current: 40,
      startDate: "2026-01-01",
      deadline: "2026-12-31",
      today: "2026-07-02",
    });
    expect(goal.percent).toBe(40);
    expect(goal.onTrack).toBe(false);
    expect(goal.daysLeft).toBeGreaterThan(100);
  });

  it("never self-assigns or breaks exclusions in Secret Santa", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const result = secretSanta({
        participants: [
          { name: "Ana", exclude: ["Ben"] },
          { name: "Ben", exclude: ["Ana"] },
          { name: "Cy" },
          { name: "Dee" },
        ],
        seed,
      });
      const receivers = result.pairs.map((pair) => pair.receiver);
      expect(new Set(receivers).size).toBe(4);
      for (const pair of result.pairs) {
        expect(pair.giver).not.toBe(pair.receiver);
        if (pair.giver === "Ana") expect(pair.receiver).not.toBe("Ben");
        if (pair.giver === "Ben") expect(pair.receiver).not.toBe("Ana");
      }
    }
  });

  it("settles group expenses with balanced transfers", () => {
    const result = groupSettlement({
      participants: ["Ana", "Ben", "Cy"],
      expenses: [
        { payer: "Ana", amount: 90, sharedBy: ["Ana", "Ben", "Cy"] },
        { payer: "Ben", amount: 45, sharedBy: ["Ben", "Cy"] },
        { payer: "Cy", amount: 20, sharedBy: ["Ana", "Cy"] },
      ],
    });
    expect(result.total).toBe(155);
    const balance = Object.fromEntries(
      result.balances.map((entry) => [entry.name, entry.balance]),
    );
    expect(balance.Ana).toBe(50);
    expect(balance.Ben).toBe(-7.5);
    expect(balance.Cy).toBe(-42.5);
    expect(
      result.transfers.reduce((sum, transfer) => sum + transfer.amount, 0),
    ).toBe(50);
    expect(
      result.transfers.every((transfer) => transfer.from !== transfer.to),
    ).toBe(true);
  });

  it("respects minimum ages in family chore assignment", () => {
    const result = familyChoreAssignment({
      members: [
        { name: "Ana", age: 12 },
        { name: "Ben", age: 6 },
      ],
      chores: [{ chore: "Garden", minutes: 40, minAge: 10, timesPerWeek: 1 }],
    });
    expect(
      result.assignments.find((entry) => entry.name === "Ana")?.tasks,
    ).toContain("Garden");
    expect(
      result.assignments.find((entry) => entry.name === "Ben")?.tasks,
    ).toHaveLength(0);
  });
});

describe("Daily decisions and cooking engine", () => {
  it("scores a weighted matrix and reports weight sensitivity", () => {
    const result = weightedMatrix({
      criteria: [
        { name: "Price", weight: 3 },
        { name: "Quality", weight: 5 },
      ],
      options: [
        { name: "A", scores: [8, 6] },
        { name: "B", scores: [5, 9] },
      ],
    });
    expect(result.best).toBe("B");
    expect(result.rows.find((row) => row.name === "B")?.total).toBe(60);
  });

  it("is reproducible for a seeded picker", () => {
    const activities = [
      { activity: "Walk", weight: 3 },
      { activity: "Game", weight: 2 },
      { activity: "Museum", weight: 1 },
    ];
    const first = pickActivities({ activities, count: 2, seed: 42 });
    const second = pickActivities({ activities, count: 2, seed: 42 });
    expect(first.picked).toEqual(second.picked);
    const different = pickActivities({ activities, count: 2, seed: 43 });
    expect(different.picked.join(",")).not.toBe(first.picked.join(","));
  });

  it("scales recipes with friendly quantities", () => {
    const scaled = scaleRecipe({
      originalServings: 4,
      targetServings: 6,
      ingredients: [
        { name: "Lentils", quantity: 200, unit: "g" },
        { name: "Onion", quantity: 1, unit: "large" },
      ],
      originalCookMinutes: 30,
    });
    expect(scaled.factor).toBe(1.5);
    expect(scaled.lines[0]).toBe("Lentils: 300 g");
    expect(scaled.lines[1]).toBe("Onion: 1 1/2 large");
  });

  it("normalizes unit prices including shipping", () => {
    const result = unitPriceComparison({
      products: [
        { name: "Small", price: 2.4, quantity: 500, unit: "g" },
        { name: "Big", price: 4.2, quantity: 1000, unit: "g" },
        { name: "Online", price: 5, quantity: 1200, unit: "g", shipping: 1.5 },
      ],
      neededQuantity: 900,
    });
    expect(result.best).toBe("Big");
    expect(
      result.rows.find((row) => row.name === "Small")?.unitPrice,
    ).toBeCloseTo(0.0048, 4);
  });
});

describe("Daily household engine", () => {
  it("breaks an electricity bill into energy, tax and total", () => {
    const bill = electricityBill({
      kwh: 100,
      tariffPerKwh: 0.2,
      standingCharge: 5,
      taxPct: 10,
    });
    expect(bill.energyCost).toBe(20);
    expect(bill.tax).toBe(2.5);
    expect(bill.total).toBe(27.5);
    expect(bill.effectivePerKwh).toBe(0.28);
  });
});

describe("Daily persistence and export", () => {
  it("migrates a legacy bare item array to a versioned envelope", () => {
    const envelope = parseEnvelope('[{"id":"a","title":"First"}]');
    expect(envelope.version).toBe(1);
    expect(envelope.items).toHaveLength(1);
  });

  it("rejects files from a newer schema", () => {
    expect(() =>
      parseEnvelope('{"app":"utilora-daily","version":99,"items":[]}'),
    ).toThrow(/newer version/);
  });

  it("drops prototype-pollution keys on import", () => {
    const record = sanitizeRecord(
      JSON.parse('{"__proto__":{"polluted":true},"title":"ok"}'),
    );
    expect(record.title).toBe("ok");
    expect(Object.prototype.hasOwnProperty.call(record, "__proto__")).toBe(
      false,
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("neutralizes spreadsheet formulas in CSV output", () => {
    expect(csvField("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(csvField("+1")).toBe("'+1");
    expect(csvField("safe, with comma")).toBe('"safe, with comma"');
  });

  it("round-trips quoted CSV", () => {
    const rows = parseCsv('a,b\n"1,5",2\n"say ""hi""",3\n');
    expect(rows).toEqual([
      ["a", "b"],
      ["1,5", "2"],
      ['say "hi"', "3"],
    ]);
  });
});

describe("Phase 11 daily workflows", () => {
  it("publishes eight validated, connected workflows", () => {
    expect(DAILY_WORKFLOWS).toHaveLength(8);
    for (const workflow of DAILY_WORKFLOWS) {
      const validation = validateWorkflow(workflow, { environment: "node" });
      expect(validation.valid, workflow.id).toBe(true);
      expect(workflow.steps.length, workflow.id).toBeGreaterThanOrEqual(2);
    }
  });

  it("runs every daily workflow with its documented defaults", async () => {
    for (const workflow of DAILY_WORKFLOWS) {
      const result = await runWorkflow(workflow, {
        environment: "node",
        randomUUID,
      });
      expect(result.state, workflow.id).toBe("completed");
      expect(result.failedSteps, workflow.id).toBe(0);
      for (const key of Object.keys(workflow.outputs ?? {}))
        expect(result.outputs[key], `${workflow.id}.${key}`).toBeDefined();
    }
  }, 120_000);
});
