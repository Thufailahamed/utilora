import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const body = (await req.json().catch(() => ({}))) as {
    targetType?: "review" | "title" | "user";
    targetId?: string;
    reason?: string;
  };

  if (!body.targetType || !body.targetId || !body.reason?.trim()) {
    return NextResponse.json(
      { error: "targetType, targetId, and reason are required." },
      { status: 400 },
    );
  }

  const db = await getWatchDb();
  await db.run(
    `INSERT INTO reports (id, reporter_user_id, target_type, target_id, reason) VALUES (?, ?, ?, ?, ?)`,
    [
      `rep_${crypto.randomUUID()}`,
      user?.id ?? null,
      body.targetType,
      body.targetId,
      body.reason.trim().slice(0, 500),
    ],
  );

  return NextResponse.json({ ok: true });
}
