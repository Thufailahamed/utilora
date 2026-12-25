import {
  sqliteTable,
  text,
  integer,
  primaryKey,
} from "drizzle-orm/sqlite-core";
export const apiKeys = sqliteTable("api_keys", {
  id: text().primaryKey(),
  accountId: text("account_id").notNull(),
  digest: text().notNull().unique(),
  name: text().notNull(),
  scopes: text().notNull(),
  expiresAt: integer("expires_at"),
  revokedAt: integer("revoked_at"),
  dailyLimit: integer("daily_limit").notNull(),
  lastUsedAt: integer("last_used_at"),
});
export const dailyUsage = sqliteTable(
  "usage_daily",
  {
    accountId: text("account_id").notNull(),
    day: text().notNull(),
    used: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.day] })],
);
export const accounts = sqliteTable("accounts", {
  id: text().primaryKey(),
  dailyLimit: integer("daily_limit").notNull(),
  monthlyLimit: integer("monthly_limit").notNull(),
  minuteLimit: integer("minute_limit").notNull(),
  creditBalance: integer("credit_balance").notNull(),
});
export const reservations = sqliteTable("reservations", {
  id: text().primaryKey(),
  accountId: text("account_id")
    .notNull()
    .references(() => accounts.id),
  toolId: text("tool_id").notNull(),
  day: text().notNull(),
  month: text().notNull(),
  minute: text().notNull(),
  state: text({ enum: ["reserved", "succeeded", "failed"] }).notNull(),
  createdAt: integer("created_at").notNull(),
  idempotencyKey: text("idempotency_key"),
});
export const executions = sqliteTable("executions", {
  id: text().primaryKey(),
  accountId: text("account_id").notNull(),
  toolId: text("tool_id").notNull(),
  interface: text().notNull(),
  state: text().notNull(),
  durationMs: integer("duration_ms").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});
export const featureFlags = sqliteTable("feature_flags", {
  id: text().primaryKey(),
  enabled: integer().notNull(),
});
export const feedback = sqliteTable("feedback", {
  id: text().primaryKey(),
  message: text().notNull(),
  createdAt: integer("created_at").notNull(),
  reviewedAt: integer("reviewed_at"),
});
export const auditLog = sqliteTable("audit_log", {
  id: text().primaryKey(),
  actor: text().notNull(),
  action: text().notNull(),
  target: text().notNull(),
  createdAt: integer("created_at").notNull(),
});
