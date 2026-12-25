"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api } from "../actions";

const text = (d: FormData, k: string) => String(d.get(k) ?? "").trim();
async function send(path: string, body: unknown) {
  let failed = "";
  await api(`tech/${path}`, body).catch((e: Error) => (failed = e.message));
  revalidatePath("/tech");
  redirect(
    failed ? `/tech?error=${encodeURIComponent(failed)}` : "/tech?saved=1",
  );
}
export async function saveHome(d: FormData) {
  const home = d
    .getAll("part")
    .map(String)
    .map((id) => ({ id, at: Number(text(d, `at-${id}`)) || 99 }))
    .sort((a, b) => a.at - b.at)
    .map((x) => x.id);
  await send("settings", { home });
}
export async function saveFlags(d: FormData) {
  await send("settings", {
    flags: {
      community: d.get("community") === "on",
      affiliate: d.get("affiliate") === "on",
    },
  });
}
export async function reviewCorrection(d: FormData) {
  const status = text(d, "status");
  const raw = text(d, "value");
  const kind = text(d, "kind");
  const value =
    kind === "number"
      ? Number(raw)
      : kind === "yes/no"
        ? /^(yes|true)$/i.test(raw)
        : kind === "list"
          ? raw
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean)
          : raw;
  await send(
    "corrections",
    status === "accepted"
      ? { id: text(d, "id"), status, value, source: text(d, "source") }
      : { id: text(d, "id"), status },
  );
}
export async function removeOverride(d: FormData) {
  await send("overrides/remove", {
    product: text(d, "product"),
    field: text(d, "field"),
  });
}
export async function reviewPost(d: FormData) {
  await send("posts", { id: text(d, "id"), status: text(d, "status") });
}
export async function saveMerchant(d: FormData) {
  await send("merchants", {
    id: text(d, "id"),
    name: text(d, "name"),
    url: text(d, "url"),
    permission: text(d, "permission"),
    note: text(d, "note"),
    affiliate: d.get("affiliate") === "on",
    enabled: d.get("enabled") === "on",
  });
}
export async function importOffers(d: FormData) {
  const file = d.get("file");
  const body =
    file instanceof File && file.size ? await file.text() : text(d, "text");
  await send("offers", {
    merchant: text(d, "merchant"),
    format: text(d, "format"),
    text: body,
  });
}
