// Rules for Cloudflare's Workers cache, which sits in front of this Worker
// (the "cache" setting in wrangler.json). It stores any answer that does not
// forbid it, so everything that is not clearly public is marked "no-store".
import { limitAiAgent, type CrawlerEnv } from "./ai-crawlers";
import {
  designFileKey,
  designFileResponse,
  type DesignBucket,
} from "./design-media";
import { bucketReader, homeFileResponse, type HomeBucket } from "./home-media";

export type EdgeEnv = CrawlerEnv & {
  HOME_LIBRARY?: HomeBucket;
  DESIGN_LIBRARY?: DesignBucket;
  UTILORA_NOINDEX?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  INDEXNOW_KEY?: string;
};
type Handler = (request: Request) => Promise<Response>;

export function mayStore(request: Request, response: Response) {
  const rule = response.headers.get("cache-control") ?? "";
  const { pathname, searchParams } = new URL(request.url);
  return (
    response.status === 200 &&
    // Router data shares its address with the page, and Cloudflare's cache does
    // not tell them apart: a stored copy could be shown instead of the page.
    !request.headers.has("rsc") &&
    !searchParams.has("_rsc") &&
    !request.headers.has("authorization") &&
    !pathname.startsWith("/api/") &&
    !response.headers.has("set-cookie") &&
    !/private|no-store|no-cache/i.test(rule) &&
    /s-maxage=[1-9]|public.*max-age=[1-9]/i.test(rule)
  );
}

/**
 * Offer pages hold no personal data: members' data arrives later through
 * /deals-api. Their plain HTML can therefore be shared for a minute.
 * Router payloads are left out, because they use the same address.
 */
const PRIVATE_DEALS =
  /^\/deals\/(?:saved|alerts|profile|submit|merchant|desk|newsletter)(?:\/|$)/;
export function sharedDealsPage(request: Request, response: Response) {
  const path = new URL(request.url).pathname;
  return (
    request.method === "GET" &&
    response.status === 200 &&
    /^\/deals(?:\/|$)/.test(path) &&
    !PRIVATE_DEALS.test(path) &&
    !request.headers.has("rsc") &&
    !request.headers.has("authorization") &&
    !response.headers.has("set-cookie") &&
    (response.headers.get("content-type") ?? "").startsWith("text/html")
  );
}

/**
 * Tech pages are the same for everybody: lists that belong to a person live in
 * the browser or arrive through /tech-api. Pages with prices or settings keep a
 * shorter time, and shared builds are left out so that deleting one works.
 */
export function sharedTechPage(request: Request, response: Response) {
  const path = new URL(request.url).pathname;
  if (
    request.method !== "GET" ||
    response.status !== 200 ||
    !/^\/tech(?:\/|$)/.test(path) ||
    /^\/tech\/(?:saved(?:\/|$)|pc-builder\/[0-9a-f]{16}$)/.test(path) ||
    request.headers.has("rsc") ||
    request.headers.has("authorization") ||
    response.headers.has("set-cookie") ||
    !(response.headers.get("content-type") ?? "").startsWith("text/html")
  )
    return 0;
  return /^\/tech(?:\/(?:deals|best\/.*))?$/.test(path) ? 120 : 3600;
}

/**
 * Production also answers at its workers.dev address. Crawlers read that copy
 * as a second website, so its pages lead to the real address.
 */
export function mainAddress(request: Request, env: EdgeEnv) {
  const url = new URL(request.url);
  if (
    !/^(GET|HEAD)$/.test(request.method) ||
    !url.hostname.endsWith(".workers.dev") ||
    !env.NEXT_PUBLIC_SITE_URL ||
    env.UTILORA_NOINDEX === "true"
  )
    return null;
  const site = new URL(env.NEXT_PUBLIC_SITE_URL);
  if (site.hostname.endsWith(".workers.dev")) return null;
  return new Response(null, {
    status: 301,
    headers: {
      // Joined as text: a path such as //example.com must not change the host.
      Location: `${site.origin}${url.pathname}${url.search}`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}

export function indexNowKeyResponse(request: Request, env: EdgeEnv) {
  if (!/^(GET|HEAD)$/.test(request.method)) return null;
  const key = (env.INDEXNOW_KEY ?? "").trim();
  if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) return null;
  const { pathname } = new URL(request.url);
  if (pathname !== `/${key}.txt`) return null;
  return new Response(key, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}

export async function answer(request: Request, env: EdgeEnv, app: Handler) {
  const moved = mainAddress(request, env);
  if (moved) return moved;
  const keyProof = indexNowKeyResponse(request, env);
  if (keyProof) return keyProof;
  const limited = await limitAiAgent(request, env);
  if (limited) return limited;
  const { pathname } = new URL(request.url);
  const media = /^\/home-library\/([^/]+\/[^/]+\.(?:webp|glb))$/.exec(
    pathname,
  )?.[1];
  const design = designFileKey(pathname);
  const read = /^(GET|HEAD)$/.test(request.method);
  const response =
    media && env.HOME_LIBRARY && read
      ? await homeFileResponse(media, request, bucketReader(env.HOME_LIBRARY))
      : design && env.DESIGN_LIBRARY && read
        ? await designFileResponse(design, request, env.DESIGN_LIBRARY)
        : await app(request);
  if (response.status === 101) return response;
  const copy = new Response(response.body, response);
  if (sharedDealsPage(request, response))
    copy.headers.set(
      "Cache-Control",
      "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
    );
  const tech = sharedTechPage(request, response);
  if (tech)
    copy.headers.set(
      "Cache-Control",
      `public, max-age=0, s-maxage=${tech}, stale-while-revalidate=600`,
    );
  // A 304 keeps its own rule: it only confirms what the browser already has.
  if (response.status !== 304 && !mayStore(request, copy)) {
    // Leaves the browser's rule alone and only stops the shared cache.
    copy.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
    if (!copy.headers.has("cache-control"))
      copy.headers.set("Cache-Control", "no-store");
  }
  if (env.UTILORA_NOINDEX === "true")
    copy.headers.set("X-Robots-Tag", "noindex, nofollow");
  return copy;
}
