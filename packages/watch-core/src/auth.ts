import crypto from "node:crypto";
import type { DbAdapter } from "@utilora/watch-db";

export interface SessionUser {
  id: string;
  email: string;
  username: string;
  display_name: string;
  role: "user" | "moderator" | "admin";
  preferred_country: string;
  preferred_language: string;
  is_ad_free: number;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.pbkdf2(password, salt, 100000, 32, "sha256", (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `pbkdf2$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "pbkdf2") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.pbkdf2(password, salt, 100000, 32, "sha256", (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return crypto.timingSafeEqual(Buffer.from(expectedHex, "hex"), derived);
}

export async function createSession(
  db: DbAdapter,
  userId: string,
): Promise<string> {
  const sessionId = `sess_${crypto.randomBytes(24).toString("hex")}`;
  const expiresAt = new Date(
    Date.now() + 1000 * 60 * 60 * 24 * 30,
  ).toISOString();
  await db.run(
    `INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`,
    [sessionId, userId, expiresAt],
  );
  return sessionId;
}

export async function getSessionUser(
  db: DbAdapter,
  sessionId: string | undefined,
): Promise<SessionUser | null> {
  if (!sessionId) return null;
  const row = await db.get<SessionUser & { expires_at: string }>(
    `SELECT u.id, u.email, u.username, u.display_name, u.role, u.preferred_country, u.preferred_language, u.is_ad_free, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.id = ? LIMIT 1`,
    [sessionId],
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await db.run(`DELETE FROM sessions WHERE id = ?`, [sessionId]);
    return null;
  }
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    display_name: row.display_name,
    role: row.role,
    preferred_country: row.preferred_country,
    preferred_language: row.preferred_language,
    is_ad_free: row.is_ad_free,
  };
}

export async function ensureDefaultWatchlist(
  db: DbAdapter,
  userId: string,
): Promise<string> {
  const existing = await db.get<{ id: string }>(
    `SELECT id FROM watchlists WHERE user_id = ? AND slug = 'library' LIMIT 1`,
    [userId],
  );
  if (existing) return existing.id;
  const wlId = `wl_${crypto.randomUUID()}`;
  await db.run(
    `INSERT INTO watchlists (id, user_id, name, slug, is_system) VALUES (?, ?, 'My Library', 'library', 1)`,
    [wlId, userId],
  );
  return wlId;
}

export async function migrateAnonymousWatchlist(
  db: DbAdapter,
  userId: string,
  items: Array<{
    titleId: string;
    status: string;
    personalRating?: number;
    personalNotes?: string;
  }>,
): Promise<number> {
  const wlId = await ensureDefaultWatchlist(db, userId);
  let migrated = 0;
  for (const item of items) {
    const validStatuses = new Set([
      "want_to_watch",
      "watching",
      "completed",
      "favorites",
      "on_hold",
      "dropped",
    ]);
    const status = validStatuses.has(item.status)
      ? item.status
      : "want_to_watch";
    const res = await db.run(
      `INSERT OR IGNORE INTO watchlist_items (id, watchlist_id, user_id, title_id, status, personal_rating, personal_notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        `wli_${crypto.randomUUID()}`,
        wlId,
        userId,
        item.titleId,
        status,
        item.personalRating ?? null,
        item.personalNotes ?? null,
      ],
    );
    migrated += res.changes;
  }
  return migrated;
}
