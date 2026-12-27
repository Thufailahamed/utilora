import { NextResponse } from "next/server";
import {
  createSession,
  migrateAnonymousWatchlist,
  verifyPassword,
} from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { SESSION_COOKIE_NAME } from "@/lib/watch/session";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    identifier?: string;
    password?: string;
    anonymousItems?: Array<{
      titleId: string;
      status: string;
      personalRating?: number;
      personalNotes?: string;
    }>;
  };

  const identifier = body.identifier?.trim().toLowerCase();
  const password = body.password ?? "";
  if (!identifier || !password) {
    return NextResponse.json(
      { error: "Email/username and password are required." },
      { status: 400 },
    );
  }

  const db = await getWatchDb();
  const user = await db.get<{
    id: string;
    email: string;
    username: string;
    display_name: string;
    password_hash: string;
    role: string;
    preferred_country: string;
    preferred_language: string;
  }>(
    `SELECT id, email, username, display_name, password_hash, role, preferred_country, preferred_language
     FROM users WHERE email = ? OR username = ? LIMIT 1`,
    [identifier, identifier],
  );

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json(
      { error: "Invalid credentials." },
      { status: 401 },
    );
  }

  let migratedCount = 0;
  if (Array.isArray(body.anonymousItems) && body.anonymousItems.length > 0) {
    migratedCount = await migrateAnonymousWatchlist(
      db,
      user.id,
      body.anonymousItems,
    );
  }

  const sessionId = await createSession(db, user.id);
  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      display_name: user.display_name,
      role: user.role,
      preferred_country: user.preferred_country,
      preferred_language: user.preferred_language,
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
