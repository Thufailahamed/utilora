// Passes deals requests from the browser to the API, so the profile cookie
// stays first-party. Operator routes are never reachable from here.
import { callApi } from "@/lib/deals/server";

export const dynamic = "force-dynamic";
const PROFILE = /^profile\/(session|signout)$/;
const SEND = [
  "content-type",
  "cookie",
  "cf-connecting-ip",
  "cf-ipcountry",
  "user-agent",
  "sec-purpose",
  "purpose",
  "x-rights",
];
const RETURN = [
  "content-type",
  "cache-control",
  "location",
  "content-disposition",
  "content-security-policy",
  "x-content-type-options",
  "referrer-policy",
  "x-robots-tag",
];

async function pass(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const path = (await context.params).path.join("/");
  if (
    !/^[\w./-]{1,200}$/.test(path) ||
    path.includes("..") ||
    path.startsWith("hooks/")
  )
    return Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
  const url = new URL(request.url);
  if (request.method === "POST") {
    const origin = request.headers.get("origin");
    const host =
      request.headers.get("x-forwarded-host") ??
      request.headers.get("host") ??
      url.host;
    if (!origin || new URL(origin).host !== host)
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    if (Number(request.headers.get("content-length") ?? 0) > 2_100_000)
      return Response.json(
        { error: { code: "INVALID_INPUT" } },
        { status: 413 },
      );
  }
  const headers = new Headers();
  for (const name of SEND) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const target = PROFILE.test(path)
    ? `/api/v1/play/${path.slice(8)}`
    : `/api/v1/deals/${path}`;
  const answer = await callApi(`${target}${url.search}`, {
    method: request.method,
    headers,
    body: request.method === "POST" ? await request.arrayBuffer() : undefined,
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!answer)
    return Response.json({ error: { code: "UNREACHABLE" } }, { status: 503 });
  const out = new Headers();
  for (const name of RETURN) {
    const value = answer.headers.get(name);
    if (value) out.set(name, value);
  }
  for (const cookie of answer.headers.getSetCookie())
    out.append("set-cookie", cookie);
  // Only pictures and public reads may be kept by a shared cache.
  if (headers.has("cookie") && !path.startsWith("img/"))
    out.set("cache-control", "private, no-store");
  return new Response(answer.body, { status: answer.status, headers: out });
}
export const GET = pass;
export const POST = pass;
