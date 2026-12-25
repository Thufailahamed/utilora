/**
 * Household and transport costs.
 *
 * Every formula takes user-supplied tariffs, distances and appliance ratings.
 * Results are estimates; no live utility or fuel prices are fetched.
 */
import { round } from "./types.ts";
import { roundMoney, sumMoney } from "../finance/money.ts";
import { parseClock } from "./time.ts";
import type { CurrencyCode } from "../finance/types.ts";

/** Electricity use from meter readings, projected for a month. */
export function electricityConsumption(options: {
  previousReading: number;
  currentReading: number;
  days: number;
  tariffPerKwh: number;
  standingChargePerDay?: number;
  currency?: CurrencyCode;
}): {
  kwhUsed: number;
  dailyKwh: number;
  projectedMonthlyKwh: number;
  energyCost: number;
  standingCharge: number;
  estimatedBill: number;
  annualKwh: number;
} {
  const { previousReading, currentReading } = options;
  if (!(previousReading >= 0) || !(currentReading >= previousReading))
    throw new Error("Current reading must be at least the previous reading.");
  const days = Math.round(options.days);
  if (days < 1 || days > 400) throw new Error("Days must be 1–400.");
  if (!(options.tariffPerKwh >= 0))
    throw new Error("Tariff must not be negative.");
  const currency = options.currency ?? "USD";
  const kwhUsed = round(currentReading - previousReading, 3);
  const dailyKwh = round(kwhUsed / days, 3);
  const energyCost = roundMoney(kwhUsed * options.tariffPerKwh, currency);
  const standingCharge = roundMoney(
    (options.standingChargePerDay ?? 0) * days,
    currency,
  );
  return {
    kwhUsed,
    dailyKwh,
    projectedMonthlyKwh: round(dailyKwh * 30, 2),
    energyCost,
    standingCharge,
    estimatedBill: roundMoney(energyCost + standingCharge, currency),
    annualKwh: round(dailyKwh * 365, 1),
  };
}

/** A full electricity bill: usage, tariff, fixed charge and tax. */
export function electricityBill(options: {
  kwh: number;
  tariffPerKwh: number;
  standingCharge: number;
  taxPct: number;
  currency?: CurrencyCode;
}): {
  energyCost: number;
  tax: number;
  total: number;
  effectivePerKwh: number;
} {
  if (!(options.kwh >= 0)) throw new Error("Usage must not be negative.");
  if (!(options.tariffPerKwh >= 0))
    throw new Error("Tariff must not be negative.");
  if (!(options.standingCharge >= 0))
    throw new Error("Standing charge must not be negative.");
  if (!(options.taxPct >= 0 && options.taxPct <= 100))
    throw new Error("Tax must be 0–100%.");
  const currency = options.currency ?? "USD";
  const energyCost = roundMoney(options.kwh * options.tariffPerKwh, currency);
  const tax = roundMoney(
    ((energyCost + options.standingCharge) * options.taxPct) / 100,
    currency,
  );
  const total = roundMoney(energyCost + options.standingCharge + tax, currency);
  return {
    energyCost,
    tax,
    total,
    effectivePerKwh:
      options.kwh > 0 ? roundMoney(total / options.kwh, currency) : 0,
  };
}

/** Water use from fixture flow or a meter. */
export function waterUsage(options: {
  litersPerDay: number;
  people: number;
  tariffPerM3: number;
  days?: number;
  currency?: CurrencyCode;
}): {
  dailyLiters: number;
  perPersonLiters: number;
  monthlyM3: number;
  monthlyCost: number;
  yearlyCost: number;
} {
  const people = Math.round(options.people);
  if (people < 1 || people > 30) throw new Error("People must be 1–30.");
  if (!(options.litersPerDay >= 0))
    throw new Error("Daily litres must not be negative.");
  if (!(options.tariffPerM3 >= 0))
    throw new Error("Tariff must not be negative.");
  const days = options.days ?? 30;
  const currency = options.currency ?? "USD";
  const monthlyM3 = round((options.litersPerDay * days) / 1000, 2);
  return {
    dailyLiters: round(options.litersPerDay, 0),
    perPersonLiters: round(options.litersPerDay / people, 0),
    monthlyM3,
    monthlyCost: roundMoney(monthlyM3 * options.tariffPerM3, currency),
    yearlyCost: roundMoney(
      ((options.litersPerDay * 365) / 1000) * options.tariffPerM3,
      currency,
    ),
  };
}

/** Running cost for one or many appliances. */
export function applianceRunningCost(options: {
  appliances: readonly { name: string; watts: number; hoursPerDay: number }[];
  days: number;
  tariffPerKwh: number;
  currency?: CurrencyCode;
}): {
  perAppliance: { name: string; kwh: number; cost: number }[];
  totalKwh: number;
  totalCost: number;
  monthlyCost: number;
} {
  const days = Math.round(options.days);
  if (days < 1 || days > 365) throw new Error("Days must be 1–365.");
  if (!(options.tariffPerKwh >= 0))
    throw new Error("Tariff must not be negative.");
  if (options.appliances.length === 0)
    throw new Error("Add at least one appliance.");
  const currency = options.currency ?? "USD";
  const perAppliance = options.appliances.map((appliance) => {
    if (!appliance.name.trim())
      throw new Error("Every appliance needs a name.");
    if (!(appliance.watts >= 0) || appliance.watts > 100_000)
      throw new Error(`“${appliance.name}” wattage must be 0–100,000.`);
    if (!(appliance.hoursPerDay >= 0) || appliance.hoursPerDay > 24)
      throw new Error(`“${appliance.name}” hours must be 0–24.`);
    const kwh = round(
      (appliance.watts / 1000) * appliance.hoursPerDay * days,
      3,
    );
    return {
      name: appliance.name,
      kwh,
      cost: roundMoney(kwh * options.tariffPerKwh, currency),
    };
  });
  const totalKwh = round(
    perAppliance.reduce((sum, entry) => sum + entry.kwh, 0),
    3,
  );
  const totalCost = sumMoney(perAppliance.map((entry) => entry.cost));
  return {
    perAppliance,
    totalKwh,
    totalCost: roundMoney(totalCost, currency),
    monthlyCost: roundMoney((totalCost / days) * 30, currency),
  };
}

export const FUEL_EFFICIENCY_UNITS = [
  "km-per-liter",
  "mpg-us",
  "mpg-uk",
  "liters-per-100km",
] as const;

function fuelEfficiencyInKmPerLiter(
  value: number,
  unit: (typeof FUEL_EFFICIENCY_UNITS)[number],
): number {
  if (!(value > 0)) throw new Error("Fuel efficiency must be positive.");
  switch (unit) {
    case "km-per-liter":
      return value;
    case "mpg-us":
      return value * 0.425144;
    case "mpg-uk":
      return value * 0.354006;
    case "liters-per-100km":
      return 100 / value;
  }
}

export function fuelCost(options: {
  distanceKm: number;
  efficiency: number;
  efficiencyUnit: (typeof FUEL_EFFICIENCY_UNITS)[number];
  fuelPricePerLiter: number;
  roundTrip: boolean;
  currency?: CurrencyCode;
}): {
  effectiveDistance: number;
  liters: number;
  cost: number;
  costPerKm: number;
} {
  if (!(options.distanceKm >= 0))
    throw new Error("Distance must not be negative.");
  if (!(options.fuelPricePerLiter >= 0))
    throw new Error("Fuel price must not be negative.");
  const kmPerLiter = fuelEfficiencyInKmPerLiter(
    options.efficiency,
    options.efficiencyUnit,
  );
  const currency = options.currency ?? "USD";
  const effectiveDistance = options.roundTrip
    ? options.distanceKm * 2
    : options.distanceKm;
  const liters = round(effectiveDistance / kmPerLiter, 3);
  const cost = roundMoney(liters * options.fuelPricePerLiter, currency);
  return {
    effectiveDistance: round(effectiveDistance, 1),
    liters,
    cost,
    costPerKm:
      effectiveDistance > 0
        ? roundMoney(cost / effectiveDistance, currency)
        : 0,
  };
}

export function parkingCost(options: {
  arrival: string;
  departure: string;
  hourlyRate: number;
  dailyMax?: number;
  freeMinutes?: number;
  currency?: CurrencyCode;
}): {
  parkedMinutes: number;
  billableHours: number;
  cost: number;
  effectiveHourly: number;
  dailyMaxApplied: boolean;
} {
  const start = parseClock(options.arrival);
  let end = parseClock(options.departure);
  if (end <= start) end += 86_400; // overnight parking
  if (!(options.hourlyRate >= 0))
    throw new Error("Hourly rate must not be negative.");
  const free = Math.max(0, options.freeMinutes ?? 0);
  const parkedMinutes = Math.max(0, (end - start) / 60 - free);
  const billableHours = Math.ceil(parkedMinutes / 60);
  const raw = billableHours * options.hourlyRate;
  const dailyMax = options.dailyMax ?? Number.POSITIVE_INFINITY;
  if (!(dailyMax >= 0)) throw new Error("Daily maximum must not be negative.");
  const cost = Math.min(raw, dailyMax);
  return {
    parkedMinutes: round(parkedMinutes, 0),
    billableHours,
    cost: roundMoney(cost, options.currency ?? "USD"),
    effectiveHourly: billableHours > 0 ? roundMoney(cost / billableHours) : 0,
    dailyMaxApplied: raw > dailyMax,
  };
}

export function commuteComparison(options: {
  distanceOneWay: number;
  daysPerWeek: number;
  weeksPerYear: number;
  fuelEconomy: number; // km per litre
  fuelPrice: number;
  parkingPerDay: number;
  transitPerDay: number;
  carFixedPerYear?: number;
  currency?: CurrencyCode;
}): {
  carPerYear: number;
  transitPerYear: number;
  cheaper: string;
  difference: number;
  carPerDay: number;
  transitPerDay: number;
} {
  const days =
    Math.round(options.daysPerWeek) * Math.round(options.weeksPerYear);
  if (days < 1) throw new Error("Commute days must be positive.");
  if (!(options.distanceOneWay >= 0))
    throw new Error("Distance must not be negative.");
  if (!(options.fuelEconomy > 0))
    throw new Error("Fuel economy must be positive.");
  if (!(options.fuelPrice >= 0))
    throw new Error("Fuel price must not be negative.");
  const currency = options.currency ?? "USD";
  const carPerDay =
    ((options.distanceOneWay * 2) / options.fuelEconomy) * options.fuelPrice +
    options.parkingPerDay;
  const carPerYear = roundMoney(
    carPerDay * days + (options.carFixedPerYear ?? 0),
    currency,
  );
  const transitPerYear = roundMoney(options.transitPerDay * days, currency);
  const cheaper = carPerYear <= transitPerYear ? "Car" : "Transit";
  return {
    carPerYear,
    transitPerYear,
    cheaper,
    difference: roundMoney(Math.abs(carPerYear - transitPerYear), currency),
    carPerDay: roundMoney(carPerDay, currency),
    transitPerDay: roundMoney(options.transitPerDay, currency),
  };
}

export function luggageWeight(options: {
  limitKg: number;
  items: readonly { item: string; kg: number; quantity: number }[];
  carryOnLimitKg?: number;
  currency?: CurrencyCode;
}): {
  totalKg: number;
  remainingKg: number;
  overLimit: boolean;
  overweightKg: number;
  heaviest: string;
  itemsKg: { item: string; total: number }[];
} {
  if (!(options.limitKg > 0))
    throw new Error("Checked baggage limit must be positive.");
  if (options.items.length === 0) throw new Error("Add at least one item.");
  const itemsKg = options.items.map((entry) => {
    if (!entry.item.trim()) throw new Error("Every item needs a name.");
    if (!(entry.kg >= 0))
      throw new Error(`“${entry.item}” weight must not be negative.`);
    const quantity = Math.max(1, Math.round(entry.quantity));
    return { item: entry.item, total: round(entry.kg * quantity, 2) };
  });
  const totalKg = round(
    itemsKg.reduce((sum, entry) => sum + entry.total, 0),
    2,
  );
  const overweight = Math.max(0, totalKg - options.limitKg);
  const heaviest = [...itemsKg].sort((a, b) => b.total - a.total)[0]!.item;
  return {
    totalKg,
    remainingKg: round(options.limitKg - totalKg, 2),
    overLimit: overweight > 0,
    overweightKg: round(overweight, 2),
    heaviest,
    itemsKg,
  };
}

/** Cost of a meal from package prices and used quantities. */
export function mealCost(options: {
  servings: number;
  ingredients: readonly {
    name: string;
    packagePrice: number;
    packageQty: number;
    usedQty: number;
  }[];
  currency?: CurrencyCode;
}): {
  total: number;
  perServing: number;
  lines: { name: string; cost: number }[];
} {
  const servings = Math.round(options.servings);
  if (servings < 1 || servings > 100)
    throw new Error("Servings must be 1–100.");
  if (options.ingredients.length === 0)
    throw new Error("Add at least one ingredient.");
  const currency = options.currency ?? "USD";
  const lines = options.ingredients.map((ingredient) => {
    if (!ingredient.name.trim())
      throw new Error("Every ingredient needs a name.");
    if (!(ingredient.packagePrice >= 0))
      throw new Error("Package price must not be negative.");
    if (!(ingredient.packageQty > 0))
      throw new Error(
        `“${ingredient.name}” package quantity must be positive.`,
      );
    if (!(ingredient.usedQty >= 0))
      throw new Error(
        `“${ingredient.name}” used quantity must not be negative.`,
      );
    if (ingredient.usedQty > ingredient.packageQty)
      throw new Error(
        `“${ingredient.name}” uses more than one package; split the line.`,
      );
    return {
      name: ingredient.name,
      cost: roundMoney(
        (ingredient.packagePrice * ingredient.usedQty) / ingredient.packageQty,
        currency,
      ),
    };
  });
  const total = sumMoney(lines.map((line) => line.cost));
  return { total, perServing: roundMoney(total / servings, currency), lines };
}
