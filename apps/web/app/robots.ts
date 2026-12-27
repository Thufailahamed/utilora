import type { MetadataRoute } from "next";
import { AI_CRAWLERS, AI_SLOW_AGENTS, AI_SLOW_DELAY } from "../lib/ai-crawlers";

// A rule matches the start of an address. Offers sit directly below /deals, so
// "/deals/desk" would also close "/deals/desktop-…". These close one page each.
const page = (path: string) => [`${path}$`, `${path}?`, `${path}/`];

const DISALLOW = [
  "/workspace",
  "/tech-api/",
  "/tech/saved",
  "/tech/search",
  "/tech/suggest",
  "/tech/parts",
  // Other views of a comparison. The comparison itself stays open.
  "/tech/compare/*?",
  "/deals-api/",
  ...page("/deals/saved"),
  ...page("/deals/alerts"),
  ...page("/deals/profile"),
  ...page("/deals/merchant"),
  ...page("/deals/desk"),
  ...page("/deals/search"),
  "/play/favorites",
  "/play/recent",
  "/play/profile",
  "/favorites",
  "/recent",
  "/search",
  "/settings",
  "/account",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/developers/playground",
  "/developers/dashboard",
  "/developers/api-keys",
  "/developers/usage",
  "/developers/executions",
  "/developers/settings",
  "/workflows/new",
  "/workflows/my-workflows",
  "/workflows/*/executions",
];

export default function robots(): MetadataRoute.Robots {
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: DISALLOW,
      },
      {
        // The Worker refuses these as well (lib/ai-crawlers.ts).
        userAgent: AI_CRAWLERS,
        disallow: "/",
      },
      {
        // Google's crawler for research, not for Search. Only this file may
        // stop it: refusing it in the Worker would slow Googlebot down too.
        userAgent: "GoogleOther",
        disallow: "/",
      },
      {
        // A crawler with its own group ignores the first group.
        userAgent: AI_SLOW_AGENTS,
        allow: "/",
        disallow: DISALLOW,
        crawlDelay: AI_SLOW_DELAY,
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
