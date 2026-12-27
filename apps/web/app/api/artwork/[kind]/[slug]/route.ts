import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";

const PALETTES = [
  ["#0f172a", "#1e293b", "#e5a93c"],
  ["#18181b", "#27272a", "#e11d48"],
  ["#091e26", "#134e4a", "#2dd4bf"],
  ["#1e1b4b", "#312e81", "#a78bfa"],
  ["#1c1917", "#44403c", "#f59e0b"],
  ["#140f1a", "#3b0764", "#f43f5e"],
];

function hashSlug(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) {
    h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return h;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ kind: string; slug: string }> },
) {
  const { kind, slug } = await context.params;
  const db = await getWatchDb();
  const row = await db.get<{
    title: string;
    release_year: number | null;
    media_type: string;
    original_language: string;
  }>(
    `SELECT title, release_year, media_type, original_language FROM titles WHERE slug = ? LIMIT 1`,
    [slug],
  );

  const title = row?.title ?? slug.replace(/-/g, " ").toUpperCase();
  const year = row?.release_year ? String(row.release_year) : "2026";
  const media = (row?.media_type ?? "movie").toUpperCase();
  const palette = PALETTES[hashSlug(slug) % PALETTES.length]!;
  const [c1, c2, accent] = palette;

  const isBackdrop = kind === "backdrop";
  const w = isBackdrop ? 1280 : 500;
  const h = isBackdrop ? 720 : 750;

  const words = title.split(" ");
  const lines: string[] = [];
  let current = "";
  const maxChars = isBackdrop ? 28 : 16;
  for (const word of words) {
    if ((current + " " + word).trim().length <= maxChars) {
      current = (current + " " + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
    <radialGradient id="glow" cx="75%" cy="25%" r="60%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.28" />
      <stop offset="100%" stop-color="${c1}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  <rect width="${w}" height="${h}" fill="url(#glow)" />
  <circle cx="${isBackdrop ? 980 : 380}" cy="${isBackdrop ? 200 : 180}" r="${isBackdrop ? 220 : 130}" fill="none" stroke="${accent}" stroke-opacity="0.18" stroke-width="1.5" />
  <circle cx="${isBackdrop ? 980 : 380}" cy="${isBackdrop ? 200 : 180}" r="${isBackdrop ? 140 : 80}" fill="none" stroke="${accent}" stroke-opacity="0.12" stroke-width="1" />
  ${
    isBackdrop
      ? ""
      : `<text x="36" y="56" fill="${accent}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="700" letter-spacing="3">${escapeXml(media)} · ${escapeXml(year)}</text>
  ${lines
    .slice(0, 4)
    .map(
      (line, idx) =>
        `<text x="36" y="${520 + idx * 42}" fill="#f8fafc" font-family="Georgia, serif" font-size="34" font-weight="700">${escapeXml(line)}</text>`,
    )
    .join("\n  ")}
  <text x="36" y="${h - 32}" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif" font-size="12" letter-spacing="2">ZAPPYKIT WATCH ARCHIVE</text>`
  }
</svg>`;

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
