"use server";
import { revalidatePath } from "next/cache";
import { api } from "../actions";

const text = (data: FormData, name: string) => String(data.get(name) ?? "");
async function send(path: string, body: unknown) {
  await api(path, body);
  revalidatePath("/play");
}

export async function resolveReport(data: FormData) {
  await send(`play/reports/${text(data, "id")}`, {
    status: text(data, "status"),
  });
}
export async function moderateScore(data: FormData) {
  await send(`play/scores/${text(data, "run")}`, {
    action: text(data, "action"),
  });
}
export async function setOverride(data: FormData) {
  await send("play/overrides", {
    slug: text(data, "slug").trim(),
    hidden: data.get("hidden") === "on",
    featured: data.get("featured") === "on",
  });
}
export async function announce(data: FormData) {
  await send("play/announcement", { text: text(data, "text").trim() });
}
export async function setCandidate(data: FormData) {
  await send("play/candidates/status", {
    repo: text(data, "repo"),
    status: text(data, "status"),
  });
}
