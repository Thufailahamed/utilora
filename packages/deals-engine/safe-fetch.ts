import { isPublicHost } from "./normalize.ts";
import type { SafeFetchInit, SafeResponse } from "./types.ts";

export const USER_AGENT = "UtiloraDeals/1.0 (deal index; checks public offers)";
export class FetchError extends Error {
  code: string;
  retryAfter: number | null;
  constructor(code: string, message: string, retryAfter: number | null = null) {
    super(message);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}
/** The only way server code reaches an outside address. */
export async function safeFetch(
  target: string,
  init: SafeFetchInit = {},
  fetcher: typeof fetch = fetch,
  resolve?: (host: string) => Promise<string[]>,
): Promise<SafeResponse> {
  const max = init.maxBytes ?? 3_000_000;
  const redirects: string[] = [];
  let url = target;
  for (let hop = 0; hop <= 5; hop++) {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new FetchError("BAD_URL", "Not a valid address");
    }
    if (
      !/^https?:$/.test(parsed.protocol) ||
      parsed.username ||
      (parsed.port && !["80", "443"].includes(parsed.port)) ||
      !isPublicHost(parsed.hostname)
    )
      throw new FetchError(
        "BLOCKED_ADDRESS",
        "Address is not a public website",
      );
    // Workers cannot reach private networks; Node callers pass a resolver.
    if (resolve)
      for (const ip of await resolve(parsed.hostname))
        if (isPrivateAddress(ip))
          throw new FetchError(
            "BLOCKED_ADDRESS",
            "Name points to a private network",
          );
    const response = await fetcher(parsed.href, {
      method: init.method ?? "GET",
      redirect: "manual",
      headers: { "User-Agent": USER_AGENT, ...init.headers },
      signal: AbortSignal.timeout(init.timeoutMs ?? 15_000),
    }).catch(() => {
      throw new FetchError("NETWORK", "The source could not be reached");
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel();
      url = new URL(location, parsed).href;
      redirects.push(url);
      // Credentials for one host never follow a redirect to another.
      if (new URL(url).host !== parsed.host) init = { ...init, headers: {} };
      continue;
    }
    if (response.status === 429 || response.status === 503) {
      await response.body?.cancel();
      const wait = Number(response.headers.get("retry-after"));
      throw new FetchError(
        "RATE_LIMITED",
        `Source answered ${response.status}`,
        Number.isFinite(wait) && wait > 0 ? wait : null,
      );
    }
    return {
      status: response.status,
      url: parsed.href,
      headers: response.headers,
      redirects,
      text: init.method === "HEAD" ? "" : await readLimited(response, max),
    };
  }
  throw new FetchError("TOO_MANY_REDIRECTS", "More than five redirects");
}
async function readLimited(response: Response, max: number) {
  if (Number(response.headers.get("content-length")) > max) {
    await response.body?.cancel();
    throw new FetchError("TOO_LARGE", "Response is too large");
  }
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    // The connection can still break, or time out, while the answer is read.
    const { done, value } = await reader.read().catch(() => {
      throw new FetchError("NETWORK", "The connection ended early");
    });
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new FetchError("TOO_LARGE", "Response is too large");
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  return new TextDecoder().decode(all);
}
export function isPrivateAddress(ip: string) {
  const v4 = /^(?:::ffff:)?(\d+)\.(\d+)\.(\d+)\.(\d+)$/i.exec(ip);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b < 128) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b < 32) ||
      (a === 192 && (b === 168 || b === 0)) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  return /^(::1?$|f[cd]|fe[89ab]|ff)/i.test(ip);
}
export function backoffSeconds(attempt: number, retryAfter?: number | null) {
  return Math.min(
    43_200,
    Math.max(retryAfter ?? 0, 30 * 4 ** Math.max(0, attempt - 1)),
  );
}
