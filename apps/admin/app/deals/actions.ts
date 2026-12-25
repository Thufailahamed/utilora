"use server";
import type { Answer } from "@utilora/deals-desk";
import { authorized } from "../actions";

const PATH = /^[a-z]+(?:\/[\w-]{1,80}){0,2}(?:\?[\w=&%.+~-]{0,400})?$/;
/** Forwards a desk request with the operator token, which never leaves the server. */
export async function dealsCall(path: string, body?: unknown): Promise<Answer> {
  if (!(await authorized())) return { error: "FORBIDDEN" };
  if (typeof path !== "string" || !PATH.test(path))
    return { error: "INVALID_INPUT" };
  const response = await fetch(
    new URL(
      `/api/v1/admin/deals/${path}`,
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
  ).catch(() => null);
  if (!response) return { error: "UNREACHABLE" };
  const data = (await response.json().catch(() => null)) as {
    error?: { code?: string };
  } | null;
  return response.ok ? { data } : { error: data?.error?.code ?? "UNREACHABLE" };
}
