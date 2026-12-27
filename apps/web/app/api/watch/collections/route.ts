import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to create a custom collection." },
      { status: 401 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    title?: string;
    description?: string;
    titleIds?: string[];
  };

  if (!body.title?.trim() || !body.description?.trim()) {
    return NextResponse.json(
      { error: "Title and description are required." },
      { status: 400 },
    );
  }

  const slug = `${body.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}-${crypto.randomBytes(2).toString("hex")}`;
  const id = `col_${crypto.randomUUID()}`;
  const db = await getWatchDb();

  await db.run(
    `INSERT INTO collections (id, slug, title, description, collection_type, status)
     VALUES (?, ?, ?, ?, 'editorial', 'published')`,
    [id, slug, body.title.trim(), body.description.trim()],
  );

  if (Array.isArray(body.titleIds)) {
    for (let i = 0; i < body.titleIds.length; i++) {
      await db.run(
        `INSERT OR IGNORE INTO collection_items (collection_id, title_id, position) VALUES (?, ?, ?)`,
        [id, body.titleIds[i], i + 1],
      );
    }
  }

  return NextResponse.json({
    collection: { id, slug, title: body.title.trim() },
  });
}
