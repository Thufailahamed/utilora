"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "node:crypto";

export async function authorized() {
  const expected = process.env.ADMIN_ACCESS_TOKEN;
  const actual = (await cookies()).get("utilora_admin")?.value;
  if (
    !expected ||
    !actual ||
    Buffer.byteLength(expected) !== Buffer.byteLength(actual)
  )
    return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}

const loginAttemptStore = globalThis as unknown as {
  __utiloraAdminLoginAttempts?: Map<string, { count: number; resetAt: number }>;
};
loginAttemptStore.__utiloraAdminLoginAttempts ??= new Map();
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;

async function loginClientKey() {
  const list = await headers();
  const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || list.get("cf-connecting-ip")?.trim() || "unknown";
}

export async function login(form: FormData) {
  const expected = process.env.ADMIN_ACCESS_TOKEN;
  const actual = form.get("token");
  const key = await loginClientKey();
  const now = Date.now();
  const attempts = loginAttemptStore.__utiloraAdminLoginAttempts!;
  const current = attempts.get(key);
  if (current && current.resetAt > now && current.count >= LOGIN_MAX_FAILURES)
    redirect("/?error=1");
  if (!current || current.resetAt <= now)
    attempts.set(key, { count: 0, resetAt: now + LOGIN_WINDOW_MS });
  const record = attempts.get(key)!;
  if (
    !expected ||
    typeof actual !== "string" ||
    Buffer.byteLength(expected) !== Buffer.byteLength(actual) ||
    !timingSafeEqual(Buffer.from(expected), Buffer.from(actual))
  ) {
    record.count += 1;
    redirect("/?error=1");
  }
  attempts.delete(key);
  (await cookies()).set("utilora_admin", actual, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 3600,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete("utilora_admin");
  redirect("/");
}

const allowedAdminPath = new RegExp(
  "^(?:" +
    [
      "repositories",
      "discover",
      "processing",
      "feature-flags(?:/[a-z0-9_-]{1,80})?",
      "feedback(?:/[0-9a-f-]{36}/review)?",
      "api-keys(?:/[0-9a-f-]{36}/(?:rotate|revoke))?",
      "accounts",
      "play(?:/(?:reports/[0-9a-f-]{36}|scores/[0-9a-f-]{36}|overrides|announcement|candidates(?:/status)?))?",
      "tech(?:/(?:settings|corrections|overrides/remove|posts|merchants|offers))?",
      "monetization(?:/(?:overview|providers(?:/[a-z0-9_-]{1,40})?|units(?:/[a-z0-9_-]{1,60})?|placements(?:/[a-z0-9_-]{1,60})?|page-rules(?:/[a-z0-9_-]{1,60}/delete)?|category-rules(?:/[a-z0-9_-]{1,40})?|device-rules(?:/(?:desktop|tablet|mobile))?|settings(?:/(?:auto-ads|privacy))?|experiments(?:/[a-z0-9_-]{2,60}(?:/status)?)?|history|performance|revenue))?",
      "templates(?:/(?:sources(?:/sync)?|candidates(?:/[a-z0-9-]{2,90}(?:/(?:transition|takedown|metadata))?)?|import-jobs(?:/[0-9a-f-]{36}/status)?|storage|lifecycle))?",
    ].join("|") +
    ")(?:\\?[A-Za-z0-9_=&-]{1,180})?$",
);

export async function api<T>(path: string, body?: unknown): Promise<T> {
  if (!(await authorized())) throw Error("Unauthorized");
  if (!allowedAdminPath.test(path)) throw Error("Invalid operator action");
  const response = await fetch(
    new URL(
      `/api/v1/admin/${path}`,
      process.env.UTILORA_API_URL ?? "http://localhost:8787",
    ),
    {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${process.env.ADMIN_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    },
  );
  if (!response.ok)
    throw Error(`Admin API request failed (${response.status})`);
  return response.json() as Promise<T>;
}

export async function updateFlag(data: FormData) {
  const id = String(data.get("id") ?? "");
  if (!/^[a-z0-9_-]{1,80}$/.test(id)) throw Error("Invalid flag");
  await api(`feature-flags/${encodeURIComponent(id)}`, {
    enabled: data.get("enabled") === "on",
  });
  revalidatePath("/feature-flags");
  revalidatePath("/");
}

export async function reviewFeedback(data: FormData) {
  const id = String(data.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) throw Error("Invalid feedback id");
  await api(`feedback/${id}/review`, {});
  revalidatePath("/feedback");
  revalidatePath("/");
}

export async function revokeApiKey(data: FormData) {
  const id = String(data.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) throw Error("Invalid key id");
  await api(`api-keys/${id}/revoke`, {});
  revalidatePath("/api-keys");
}

/* --------------------------- Phase 13 monetization ------------------------ */

const fieldText = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim();
const fieldChecked = (data: FormData, key: string) => {
  const value = data.get(key);
  return value === "on" || value === "true" || value === "1";
};
const fieldNumber = (data: FormData, key: string, fallback = 0) => {
  const value = Number(fieldText(data, key));
  return Number.isFinite(value) ? value : fallback;
};
const fieldNullableNumber = (data: FormData, key: string) => {
  const raw = fieldText(data, key);
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
};

function revalidateMonetization() {
  revalidatePath("/monetization", "layout");
  revalidatePath("/");
}

export async function saveMonetizationMaster(data: FormData) {
  await api("monetization/settings", {
    enabled: fieldChecked(data, "enabled"),
  });
  revalidateMonetization();
}

export async function saveMonetizationProvider(data: FormData) {
  const id = fieldText(data, "id");
  if (!/^[a-z0-9_-]{1,40}$/.test(id)) throw Error("Invalid provider id");
  const publisher = fieldText(data, "publisherId");
  await api(`monetization/providers/${encodeURIComponent(id)}`, {
    enabled: fieldChecked(data, "enabled"),
    status: fieldText(data, "status") || "pending",
    publisherId: publisher ? publisher : null,
    label: fieldText(data, "label") || undefined,
  });
  revalidateMonetization();
}

export async function saveMonetizationAutoAds(data: FormData) {
  const hint = fieldNullableNumber(data, "frequencyHintSeconds");
  await api("monetization/settings/auto-ads", {
    enabled: fieldChecked(data, "enabled"),
    anchor: fieldChecked(data, "anchor"),
    vignette: fieldChecked(data, "vignette"),
    sideRail: fieldChecked(data, "sideRail"),
    inPage: fieldChecked(data, "inPage"),
    multiplex: fieldChecked(data, "multiplex"),
    adIntents: fieldChecked(data, "adIntents"),
    frequencyHintSeconds: hint,
  });
  revalidateMonetization();
}

export async function saveMonetizationPrivacy(data: FormData) {
  const token = fieldText(data, "cloudflareWebAnalyticsToken");
  const cmpScriptUrl = fieldText(data, "cmpScriptUrl");
  await api("monetization/settings/privacy", {
    cmpProvider: fieldText(data, "cmpProvider") || "utilora",
    cmpScriptUrl: cmpScriptUrl || null,
    requireCertifiedCmp: fieldChecked(data, "requireCertifiedCmp"),
    cloudflareWebAnalyticsToken: token || null,
    firstPartyAnalytics: fieldChecked(data, "firstPartyAnalytics"),
  });
  revalidateMonetization();
}

export async function saveMonetizationUnit(data: FormData) {
  const id = fieldText(data, "id");
  if (!/^[a-z0-9_-]{1,60}$/.test(id)) throw Error("Invalid unit id");
  const slotId = fieldText(data, "slotId");
  const layoutKey = fieldText(data, "layoutKey");
  await api(`monetization/units/${encodeURIComponent(id)}`, {
    slotId: slotId || null,
    layoutKey: layoutKey || null,
    responsive: fieldChecked(data, "responsive"),
    enabled: fieldChecked(data, "enabled"),
    providerId: fieldText(data, "providerId") || "adsense",
    reservedHeightDesktop: fieldNumber(data, "reservedHeightDesktop", 280),
    reservedHeightMobile: fieldNumber(data, "reservedHeightMobile", 260),
  });
  revalidateMonetization();
}

export async function saveMonetizationPlacement(data: FormData) {
  const id = fieldText(data, "id");
  if (!/^[a-z0-9_-]{1,60}$/.test(id)) throw Error("Invalid placement id");
  await api(`monetization/placements/${encodeURIComponent(id)}`, {
    enabled: fieldChecked(data, "enabled"),
    desktopEnabled: fieldChecked(data, "desktopEnabled"),
    tabletEnabled: fieldChecked(data, "tabletEnabled"),
    mobileEnabled: fieldChecked(data, "mobileEnabled"),
    minViewportWidth: fieldNumber(data, "minViewportWidth", 320),
    minContentLength: fieldNumber(data, "minContentLength", 0),
    maxPerPage: fieldNumber(data, "maxPerPage", 1),
  });
  revalidateMonetization();
}

export async function addMonetizationPageRule(data: FormData) {
  await api("monetization/page-rules", {
    pattern: fieldText(data, "pattern"),
    reason: fieldText(data, "reason") || null,
  });
  revalidateMonetization();
}

export async function deleteMonetizationPageRule(data: FormData) {
  const id = fieldText(data, "id");
  if (!/^[a-z0-9_-]{1,60}$/.test(id)) throw Error("Invalid page rule id");
  await api(`monetization/page-rules/${encodeURIComponent(id)}/delete`, {});
  revalidateMonetization();
}

export async function saveMonetizationCategoryRule(data: FormData) {
  const categoryId = fieldText(data, "categoryId");
  if (!/^[a-z0-9_-]{1,40}$/.test(categoryId))
    throw Error("Invalid category id");
  const restricted = fieldChecked(data, "restrictPlacements");
  const allowedPlacements = restricted
    ? data.getAll("allowedPlacements").map(String)
    : null;
  await api(`monetization/category-rules/${encodeURIComponent(categoryId)}`, {
    enabled: fieldChecked(data, "enabled"),
    maxPlacements: fieldNullableNumber(data, "maxPlacements"),
    allowedPlacements,
  });
  revalidateMonetization();
}

export async function saveMonetizationDeviceRule(data: FormData) {
  const device = fieldText(data, "device");
  if (!/^(?:desktop|tablet|mobile)$/.test(device))
    throw Error("Invalid device");
  await api(`monetization/device-rules/${device}`, {
    enabled: fieldChecked(data, "enabled"),
    anchorEnabled: fieldChecked(data, "anchorEnabled"),
    sidebarEnabled: fieldChecked(data, "sidebarEnabled"),
    maxPlacements: fieldNumber(data, "maxPlacements", 2),
  });
  revalidateMonetization();
}

export async function saveMonetizationExperiment(data: FormData) {
  const id = fieldText(data, "id");
  if (!/^[a-z0-9_-]{2,60}$/.test(id)) throw Error("Invalid experiment id");
  const variantsRaw = fieldText(data, "variants");
  let variants: unknown;
  try {
    variants = JSON.parse(variantsRaw);
  } catch {
    throw Error("Variants must be valid JSON");
  }
  const metrics = data.getAll("metrics").map(String);
  await api(`monetization/experiments/${encodeURIComponent(id)}`, {
    name: fieldText(data, "name"),
    status: fieldText(data, "status") || "draft",
    placementId: fieldText(data, "placementId"),
    trafficPercent: fieldNumber(data, "trafficPercent", 100),
    variants,
    metrics,
  });
  revalidateMonetization();
}

export async function setMonetizationExperimentStatus(data: FormData) {
  const id = fieldText(data, "id");
  const status = fieldText(data, "status");
  if (!/^[a-z0-9_-]{2,60}$/.test(id)) throw Error("Invalid experiment id");
  await api(`monetization/experiments/${encodeURIComponent(id)}/status`, {
    status,
  });
  revalidateMonetization();
}

/* ----------------------- Phase 15.1 template acquisition ------------------- */

const templateLifecycleStates = new Set([
  "discovered",
  "license_review",
  "approved_for_import",
  "downloaded",
  "converted",
  "quality_review",
  "approved_for_publication",
  "published",
  "rejected",
  "quarantined",
  "takedown",
]);

export async function syncTemplateSourcesAction() {
  await api("templates/sources/sync", {});
  revalidatePath("/template-acquisition", "layout");
  revalidatePath("/");
}

type ManifestCandidate =
  (typeof import("@utilora/template-acquisition/collection"))["collectionManifest"]["candidates"][number];

async function manifestCandidate(id: string): Promise<ManifestCandidate> {
  if (!/^cand-[a-z0-9-]{2,90}$/.test(id)) throw Error("Invalid candidate id");
  const { collectionManifest } =
    await import("@utilora/template-acquisition/collection");
  const candidate = collectionManifest.candidates.find(
    (item) => item.id === id,
  );
  if (!candidate) throw Error("Unknown template candidate");
  return candidate;
}

async function ensureCandidateInD1(candidate: ManifestCandidate) {
  await api("templates/sources/sync", {});
  const existing = await api<{ id: string; lifecycle: string }>(
    `templates/candidates/${candidate.id}`,
  ).catch(() => null);
  if (existing) return existing.lifecycle;
  const metadata = candidate.metadata;
  const designId =
    metadata?.designId ??
    candidate.designId ??
    candidate.id.replace(/^cand-/, "");
  const lifecycle = templateLifecycleStates.has(candidate.lifecycle)
    ? candidate.lifecycle
    : "discovered";
  await api("templates/candidates", {
    id: candidate.id,
    sourceId: candidate.sourceId,
    sourceUrl: candidate.sourceUrl,
    sourceFileUrl: candidate.sourceFileUrl,
    title: candidate.title,
    author: candidate.author || null,
    format: candidate.format,
    license: candidate.license,
    licenseUrl: candidate.licenseUrl ?? null,
    lifecycle,
    statusReason: candidate.statusReason ?? null,
    duplicateOf: metadata?.duplicateOf ?? null,
    qualityScore: metadata?.qualityScore ?? null,
    quality: metadata?.quality ?? {},
    licenseEvidence: candidate.licenseEvidence ?? {},
    attribution: metadata?.attribution?.text ?? null,
    previewKey: metadata?.previewPath ?? `/templates-previews/${designId}.svg`,
    metadata: {
      designId,
      category: metadata?.category ?? candidate.category,
      subcategory: metadata?.subcategory ?? candidate.subcategory,
    },
    discoveredAt: candidate.discoveredAt,
  });
  return lifecycle;
}

export async function transitionTemplateCandidateAction(data: FormData) {
  const id = fieldText(data, "id");
  const to = fieldText(data, "to");
  const reason = fieldText(data, "reason").slice(0, 800);
  if (!templateLifecycleStates.has(to))
    throw Error("Invalid target lifecycle state");
  const candidate = await manifestCandidate(id);
  const current = await ensureCandidateInD1(candidate);
  if (current === to) return;
  await api(`templates/candidates/${id}/transition`, {
    to,
    reason: reason || undefined,
  });
  revalidatePath("/template-acquisition", "layout");
}

export async function queueTemplateImportAction(data: FormData) {
  const id = fieldText(data, "id");
  const candidate = await manifestCandidate(id);
  await ensureCandidateInD1(candidate);
  await api("templates/import-jobs", { candidateId: id });
  revalidatePath("/template-acquisition", "layout");
}

export async function takedownTemplateCandidateAction(data: FormData) {
  const id = fieldText(data, "id");
  const reason = fieldText(data, "reason").slice(0, 800);
  if (reason.length < 3) throw Error("A takedown reason is required");
  const candidate = await manifestCandidate(id);
  const current = await ensureCandidateInD1(candidate);
  if (current !== "takedown") {
    await api(`templates/candidates/${id}/takedown`, { reason });
  }
  revalidatePath("/template-acquisition", "layout");
}

export async function updateTemplateCandidateMetadataAction(data: FormData) {
  const id = fieldText(data, "id");
  const candidate = await manifestCandidate(id);
  await ensureCandidateInD1(candidate);
  const body: Record<string, unknown> = {};
  const author = fieldText(data, "author");
  const attribution = fieldText(data, "attribution");
  const license = fieldText(data, "license");
  const licenseUrl = fieldText(data, "licenseUrl");
  if (author && author !== (candidate.author || "")) body.author = author;
  if (
    attribution &&
    attribution !== (candidate.metadata?.attribution?.text ?? "")
  )
    body.attribution = attribution;
  if (license && license !== candidate.license) body.license = license;
  if (licenseUrl && licenseUrl !== (candidate.licenseUrl ?? ""))
    body.licenseUrl = licenseUrl;
  if (!Object.keys(body).length) return;
  await api(`templates/candidates/${id}/metadata`, body);
  revalidatePath("/template-acquisition", "layout");
}
