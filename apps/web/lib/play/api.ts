// The optional Play service, reached same-origin through a rewrite.
export const hasPlayApi = process.env.NEXT_PUBLIC_PLAY_API === "1";

export async function playApi<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/play-api${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    keepalive: path === "/events",
  });
  const data = (await response.json().catch(() => null)) as {
    error?: { code?: string };
  } | null;
  if (!response.ok) throw new Error(data?.error?.code ?? "REQUEST_FAILED");
  return data as T;
}

/** Anonymous daily totals. Skipped when the browser asks not to be tracked. */
export function count(slug: string, type: "starts" | "completes" | "failures") {
  if (!hasPlayApi || navigator.doNotTrack === "1") return;
  const device = matchMedia("(pointer: coarse)").matches ? "phone" : "desktop";
  void playApi("/events", { slug, type, device }).catch(() => {});
}
