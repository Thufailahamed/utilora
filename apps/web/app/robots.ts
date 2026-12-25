import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/workspace",
        "/tech-api/",
        "/tech/saved",
        "/tech/search",
        "/tech/suggest",
        "/tech/parts",
        "/deals-api/",
        "/deals/saved",
        "/deals/alerts",
        "/deals/profile",
        "/deals/merchant",
        "/deals/desk",
        "/deals/search",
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
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
