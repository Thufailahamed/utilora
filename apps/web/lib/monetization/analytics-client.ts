import type {
  AnalyticsCollectPayload,
  MonetizationAnalyticsEvent,
} from "@utilora/product-infrastructure";

const VISITOR_KEY = "utilora.visitor-id";
const SESSION_KEY = "utilora.session-id";
let memoryVisitorId: string | null = null;
let memorySessionId: string | null = null;

function randomId(length = 32) {
  try {
    const bytes = new Uint8Array(Math.ceil(length / 2));
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, length);
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 18)}`
      .padEnd(length, "0")
      .slice(0, length);
  }
}

export function getPersistentVisitorId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let value = window.localStorage.getItem(VISITOR_KEY);
    if (!value || !/^[A-Za-z0-9_-]{16,80}$/.test(value)) {
      value = randomId(32);
      window.localStorage.setItem(VISITOR_KEY, value);
    }
    return value;
  } catch {
    memoryVisitorId ??= randomId(32);
    return memoryVisitorId;
  }
}

export function getSessionId(): string {
  if (typeof window === "undefined") return "server";
  try {
    let value = window.sessionStorage.getItem(SESSION_KEY);
    if (!value || !/^[A-Za-z0-9_-]{16,80}$/.test(value)) {
      value = randomId(32);
      window.sessionStorage.setItem(SESSION_KEY, value);
    }
    return value;
  } catch {
    memorySessionId ??= randomId(32);
    return memorySessionId;
  }
}

export function isNewSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const seen = window.sessionStorage.getItem(`${SESSION_KEY}-seen`);
    if (seen === "1") return false;
    window.sessionStorage.setItem(`${SESSION_KEY}-seen`, "1");
    return true;
  } catch {
    return false;
  }
}

export function currentReferrerSource(): string {
  if (typeof document === "undefined") return "direct";
  const referrer = document.referrer;
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (!host) return "direct";
    if (typeof window !== "undefined" && host === window.location.hostname)
      return "internal";
    return host;
  } catch {
    return "direct";
  }
}

export function clearVisitorIdentifier() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(VISITOR_KEY);
  } catch {
    // Storage may be unavailable.
  }
  memoryVisitorId = null;
}

export async function postAnalyticsPayload(
  payload: AnalyticsCollectPayload,
): Promise<void> {
  if (typeof window === "undefined" || payload.events.length === 0) return;
  const base = (
    process.env.NEXT_PUBLIC_API_URL ??
    process.env.UTILORA_API_URL ??
    "http://localhost:8787"
  ).replace(/\/$/, "");
  try {
    await fetch(`${base}/api/v1/analytics/collect`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: "omit",
    });
  } catch {
    // Analytics is optional and must never affect the user's task.
  }
}

export function sanitizeClientEvents(
  events: MonetizationAnalyticsEvent[],
): MonetizationAnalyticsEvent[] {
  return events.slice(0, 25);
}
