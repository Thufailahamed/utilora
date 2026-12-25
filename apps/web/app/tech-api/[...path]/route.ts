// Passes Tech requests from the browser to the API, so the profile cookie stays
// first-party. Staff routes are never reachable from here.
import { callApi } from "@/lib/deals/server";

export const dynamic = "force-dynamic";
const SEND = ["content-type", "cookie", "cf-connecting-ip", "user-agent"];
const RETURN = ["content-type", "cache-control", "content-disposition"];
const OPEN =
  /^(?:settings|count|corrections|builds(?:\/[0-9a-f]{16})?|products\/[a-z0-9-]{2,140}|member(?:\/(?:export|erase|posts|library(?:\/remove)?|alerts(?:\/remove)?|builds\/remove))?)$/;

async function pass(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const path = (await context.params).path.join("/");
  if (!OPEN.test(path))
    return Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
  const url = new URL(request.url);
  if (request.method === "POST") {
    const origin = request.headers.get("origin");
    const host =
      request.headers.get("x-forwarded-host") ??
      request.headers.get("host") ??
      url.host;
    let same = false;
    try {
      same = new URL(origin ?? "").host === host;
    } catch {}
    if (!same)
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    if (Number(request.headers.get("content-length") ?? 0) > 50_000)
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
  const answer = await callApi(`/api/v1/tech/${path}${url.search}`, {
    method: request.method,
    headers,
    body: request.method === "POST" ? await request.arrayBuffer() : undefined,
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!answer)
    return Response.json({ error: { code: "UNREACHABLE" } }, { status: 503 });
  const out = new Headers();
  for (const name of RETURN) {
    const value = answer.headers.get(name);
    if (value) out.set(name, value);
  }
  if (path.startsWith("member") || request.method === "POST")
    out.set("cache-control", "private, no-store");
  return new Response(answer.body, { status: answer.status, headers: out });
}
export const GET = pass;
export const POST = pass;
