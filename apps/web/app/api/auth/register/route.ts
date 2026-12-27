import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSession,
  ensureDefaultWatchlist,
  hashPassword,
  migrateAnonymousWatchlist,
} from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { SESSION_COOKIE_NAME } from "@/lib/watch/session";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    username?: string;
    displayName?: string;
    password?: string;
    preferredCountry?: string;
    preferredLanguage?: string;
    anonymousItems?: Array<{
      titleId: string;
      status: string;
      personalRating?: number;
      personalNotes?: string;
    }>;
  };

  const email = body.email?.trim().toLowerCase();
  const username = body.username
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  const password = body.password ?? "";
  const displayName = body.displayName?.trim() || username || "Cinephile";

  if (!email || !username || password.length < 6) {
    return NextResponse.json(
      { error: "Valid email, username, and password (6+ chars) are required." },
      { status: 400 },
    );
  }

  const db = await getWatchDb();
  const existing = await db.get<{ id: string }>(
    `SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1`,
    [email, username],
  );
  if (existing) {
    return NextResponse.json(
      { error: "Email or username already registered." },
      { status: 409 },
    );
  }

  const userId = `usr_${crypto.randomUUID()}`;
  const passwordHash = await hashPassword(password);

  await db.run(
    `INSERT INTO users (id, email, username, display_name, password_hash, preferred_country, preferred_language)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      email,
      username,
      displayName,
      passwordHash,
      (body.preferredCountry ?? "US").toUpperCase(),
      (body.preferredLanguage ?? "en").toLowerCase(),
    ],
  );

  await ensureDefaultWatchlist(db, userId);

  let migratedCount = 0;
  if (Array.isArray(body.anonymousItems) && body.anonymousItems.length > 0) {
    migratedCount = await migrateAnonymousWatchlist(
      db,
      userId,
      body.anonymousItems,
    );
  }

  const sessionId = await createSession(db, userId);
  const res = NextResponse.json({
    user: {
      id: userId,
      email,
      username,
      display_name: displayName,
      role: "user",
      preferred_country: (body.preferredCountry ?? "US").toUpperCase(),
      preferred_language: (body.preferredLanguage ?? "en").toLowerCase(),
    },
    migratedCount,
  });

  res.cookies.set(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
