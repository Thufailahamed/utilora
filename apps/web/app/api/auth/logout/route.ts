import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";
import { SESSION_COOKIE_NAME } from "@/lib/watch/session";

export async function POST() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (sessionId) {
    const db = await getWatchDb();
    await db.run(`DELETE FROM sessions WHERE id = ?`, [sessionId]);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
