"use client";

// Home projects and floor plans. Everything stays in this browser.
import {
  emptyPlan,
  readPlan,
  type Plan,
} from "@utilora/tool-registry/home/plan";
import { createProject, readJSON, writeJSON } from "./local-store";

export type HomeCost = {
  id: string;
  name: string;
  group: string;
  estimate: number;
  paid: number;
};
export type HomeTask = { id: string; text: string; due: string; done: boolean };
export type HomeProject = {
  id: string;
  name: string;
  /** Linked entry in the general workspace. */
  workspaceId?: string;
  currency: string;
  budget: number;
  /** Library keys, in mood board order. */
  board: string[];
  plans: string[];
  costs: HomeCost[];
  tasks: HomeTask[];
  notes: string;
  createdAt: number;
  updatedAt: number;
};
export type StoredPlan = { id: string; updatedAt: number; plan: Plan };

export const newId = () => crypto.randomUUID().slice(0, 13);
const text = (v: unknown, max: number) =>
  typeof v === "string" ? v.slice(0, max) : "";
const amount = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 1e12 ? n : 0;
};
const list = (v: unknown, max: number): Record<string, unknown>[] =>
  Array.isArray(v)
    ? v.filter((x) => x && typeof x === "object").slice(0, max)
    : [];
const keys = (v: unknown, max: number): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string").slice(0, max)
    : [];

/** Rebuilds a project from storage or an imported file. */
export function readProject(value: unknown): HomeProject | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const name = text(v.name, 120).trim();
  if (!name) return null;
  return {
    id: text(v.id, 60) || newId(),
    name,
    ...(typeof v.workspaceId === "string" && { workspaceId: v.workspaceId }),
    currency: /^[A-Z]{3}$/.test(String(v.currency))
      ? String(v.currency)
      : "USD",
    budget: amount(v.budget),
    board: keys(v.board, 200).filter((k) => /^[a-z-]+\/[a-z0-9-]+$/.test(k)),
    plans: keys(v.plans, 40),
    costs: list(v.costs, 500).map((c) => ({
      id: text(c.id, 60) || newId(),
      name: text(c.name, 120),
      group: text(c.group, 60),
      estimate: amount(c.estimate),
      paid: amount(c.paid),
    })),
    tasks: list(v.tasks, 500).map((t) => ({
      id: text(t.id, 60) || newId(),
      text: text(t.text, 200),
      due: /^\d{4}-\d{2}-\d{2}$/.test(String(t.due)) ? String(t.due) : "",
      done: t.done === true,
    })),
    notes: text(v.notes, 20_000),
    createdAt: amount(v.createdAt) || Date.now(),
    updatedAt: amount(v.updatedAt) || Date.now(),
  };
}

export const readHomeProjects = (): HomeProject[] =>
  list(readJSON<unknown>("home-projects", []), 100).flatMap(
    (p) => readProject(p) ?? [],
  );
export function saveHomeProject(project: HomeProject): boolean {
  const next = { ...project, updatedAt: Date.now() };
  const all = readHomeProjects();
  const at = all.findIndex((p) => p.id === project.id);
  if (at < 0) all.unshift(next);
  else all[at] = next;
  return writeJSON("home-projects", all);
}
export function createHomeProject(name: string): HomeProject {
  const now = Date.now();
  let linked: string | undefined;
  try {
    linked = createProject(
      name,
      "Home project. Open it from ZappyKit Home.",
    ).id;
  } catch {
    // The general workspace is full. The home project works without it.
  }
  const project: HomeProject = {
    id: newId(),
    name,
    ...(linked && { workspaceId: linked }),
    currency: "USD",
    budget: 0,
    board: [],
    plans: [],
    costs: [],
    tasks: [],
    notes: "",
    createdAt: now,
    updatedAt: now,
  };
  saveHomeProject(project);
  return project;
}
export const removeHomeProject = (id: string) =>
  writeJSON(
    "home-projects",
    readHomeProjects().filter((p) => p.id !== id),
  );
export function addToBoard(id: string, key: string) {
  const project = readHomeProjects().find((p) => p.id === id);
  if (!project || project.board.includes(key)) return Boolean(project);
  return saveHomeProject({ ...project, board: [...project.board, key] });
}

export const readPlans = (): StoredPlan[] =>
  list(readJSON<unknown>("home-plans", []), 60).flatMap((p) => {
    try {
      return typeof p.id === "string"
        ? [{ id: p.id, updatedAt: amount(p.updatedAt), plan: readPlan(p.plan) }]
        : [];
    } catch {
      return [];
    }
  });
/** False when the browser refused to store it, for example when full. */
export function savePlan(id: string, plan: Plan): boolean {
  const others = readPlans().filter((p) => p.id !== id);
  return writeJSON("home-plans", [
    { id, updatedAt: Date.now(), plan },
    ...others,
  ]);
}
export const removePlan = (id: string) =>
  writeJSON(
    "home-plans",
    readPlans().filter((p) => p.id !== id),
  );
export { emptyPlan };

export const money = (value: number, currency: string) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: value % 1 ? 2 : 0,
  }).format(value);
export const totals = (p: HomeProject) => ({
  estimate: p.costs.reduce((n, c) => n + c.estimate, 0),
  paid: p.costs.reduce((n, c) => n + c.paid, 0),
  done: p.tasks.filter((t) => t.done).length,
});
