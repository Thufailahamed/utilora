import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ZappyKit — Everyday tools. One place.",
    short_name: "ZappyKit",
    description:
      "A complete digital toolkit for people, developers and AI agents. Guest-first, local where possible.",
    lang: "en",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f7f7f7",
    theme_color: "#1d1d1d",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.png", sizes: "1024x1024", type: "image/png" },
    ],
    shortcuts: [
      {
        name: "Browse tools",
        short_name: "Tools",
        description: "Search every published ZappyKit tool.",
        url: "/tools",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Workspace",
        short_name: "Workspace",
        description: "Open favorites, saved work and local files.",
        url: "/workspace",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Developer portal",
        short_name: "Developers",
        description: "API reference, MCP, SDKs and playground.",
        url: "/developers",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
