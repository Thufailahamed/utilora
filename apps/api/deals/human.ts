import type { Context } from "hono";
import type { Bindings } from "../index.ts";

/** Turnstile check. Passes when Turnstile is not set up; other limits still apply. */
export async function human<E extends { Bindings: Bindings }>(
  c: Context<E>,
  token: string | undefined,
) {
  if (!c.env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const form = new URLSearchParams({
    secret: c.env.TURNSTILE_SECRET,
    response: token,
  });
  const r = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    { method: "POST", body: form, signal: AbortSignal.timeout(8000) },
  ).catch(() => null);
  return r?.ok
    ? ((await r.json()) as { success?: boolean }).success === true
    : false;
}
