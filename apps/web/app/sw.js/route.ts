import {
  categories,
  editorialCollections,
  getSubcategoryRoutes,
  registry,
} from "@utilora/tool-registry";
import { DEVELOPER_PUBLIC_PATHS } from "@/lib/offline-paths";

export const dynamic = "force-static";

export function GET() {
  const paths = [
    "/",
    "/tools",
    "/explore",
    "/collections",
    "/developers",
    "/agents",
    "/agents/tools",
    "/help",
    "/faq",
    "/about",
    "/privacy",
    "/terms",
    "/pricing",
    ...DEVELOPER_PUBLIC_PATHS,
    ...categories.filter((c) => c.published).map((c) => `/${c.slug}`),
    ...getSubcategoryRoutes().map(
      ({ category, subcategory }) =>
        `/topics/${category.slug}/${subcategory.id}`,
    ),
    ...editorialCollections.map(
      (collection) => `/collections/${collection.slug}`,
    ),
    ...registry.map((t) => `/${t.category}/${t.slug}`),
  ];
  const source = `const CACHE='utilora-public-v3';const publicPaths=new Set(${JSON.stringify(paths)});
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("utilora-public-") && key !== CACHE)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.search ||
    (!url.pathname.startsWith("/_next/static/") &&
      !publicPaths.has(url.pathname))
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(event.request);
        if (
          response.ok &&
          response.type === "basic" &&
          (event.request.mode === "navigate" ||
            url.pathname.startsWith("/_next/static/"))
        )
          await cache.put(event.request, response.clone());
        return response;
      } catch {
        return (await cache.match(event.request)) ?? Response.error();
      }
    })(),
  );
});
`;
  return new Response(source, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-cache",
      "Service-Worker-Allowed": "/",
    },
  });
}
