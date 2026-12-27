import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const db = await getWatchDb();
  const adminCount = await db.get<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'`,
  );
  if ((adminCount?.cnt ?? 0) > 0 && user?.role !== "admin") {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 403 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    targetId?: string;
    value?: string | boolean;
  };

  if (!body.action || !body.targetId) {
    return NextResponse.json(
      { error: "action and targetId are required." },
      { status: 400 },
    );
  }

  switch (body.action) {
    case "resolve_report":
      await db.run(`UPDATE reports SET status = 'resolved' WHERE id = ?`, [
        body.targetId,
      ]);
      break;
    case "dismiss_report":
      await db.run(`UPDATE reports SET status = 'dismissed' WHERE id = ?`, [
        body.targetId,
      ]);
      break;
    case "remove_review":
      await db.run(`UPDATE reviews SET status = 'removed' WHERE id = ?`, [
        body.targetId,
      ]);
      break;
    case "restore_review":
      await db.run(`UPDATE reviews SET status = 'published' WHERE id = ?`, [
        body.targetId,
      ]);
      break;
    case "toggle_ad":
      await db.run(`UPDATE ad_placements SET enabled = ? WHERE id = ?`, [
        body.value ? 1 : 0,
        body.targetId,
      ]);
      break;
    case "toggle_featured":
      await db.run(`UPDATE titles SET is_featured = ? WHERE id = ?`, [
        body.value ? 1 : 0,
        body.targetId,
      ]);
      break;
    default:
      return NextResponse.json(
        { error: "Unsupported admin action" },
        { status: 400 },
      );
  }

  await db.run(
    `INSERT INTO admin_audit_logs (id, admin_user_id, action, target_type, target_id, details_json)
     VALUES (?, ?, ?, 'admin_action', ?, ?)`,
    [
      `aud_${crypto.randomUUID()}`,
      user?.id ?? null,
      body.action,
      body.targetId,
      JSON.stringify({ value: body.value ?? null }),
    ],
  );

  return NextResponse.json({ ok: true });
}
