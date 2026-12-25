import { cookies } from "next/headers";
import { getSessionUser, type SessionUser } from "@utilora/watch-core";
import { getWatchDb } from "./db";

export const SESSION_COOKIE_NAME = "utilora_session";

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionId) return null;
  const db = await getWatchDb();
  return getSessionUser(db, sessionId);
}
