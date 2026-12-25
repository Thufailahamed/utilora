# Rollback and Recovery Runbook

**Phase:** 14 — Milestone G (production infrastructure and deployment readiness)  
**Evidence date:** 2026-12-24  
**Scope:** Cloudflare Workers, D1, optional R2 lifecycle and deployment/secret rollback procedures for Utilora. Commands were verified against local Wrangler `4.176.0` help output and official Cloudflare documentation retrieved 2026-12-24. **No production rollback, restore, deletion or deployment was executed in this task.**

Related documents: [PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md), [INFRASTRUCTURE_COST_REPORT.md](INFRASTRUCTURE_COST_REPORT.md), [DEPLOYMENT.md](DEPLOYMENT.md), [DEPLOYMENT_VERIFICATION.md](DEPLOYMENT_VERIFICATION.md), [DATABASE.md](DATABASE.md), [REMOTE_PROCESSING.md](REMOTE_PROCESSING.md), [TEMPORARY_STORAGE.md](TEMPORARY_STORAGE.md).

---

## 1. Current recovery posture (facts, not assumptions)

| Area                                           | Current reality                                                                                                                                                                | Recovery consequence                                                                                                                                                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production deployments                         | Last recorded: 2026-12-21, website version `6f2d9dc5-43af-4b75-86f0-51876fb79767`, API version `b62e511d-1531-4681-9572-61a0ed89df7c` (`docs/DEPLOYMENT_VERIFICATION.md`)      | Current source tree is ahead of production (Phases 4–13). Roll back to the latest recorded deployed version or a newer good version recorded after the next authorized deploy                                                          |
| Source history                                 | **Not a git repository**                                                                                                                                                       | There is no `git checkout`/`git revert` path to rebuild an earlier version. Cloudflare Worker version retention (100 most recent / 30 days) is the primary code rollback mechanism. Keep off-repo source snapshots before each release |
| D1                                             | `utilora-production` ID `645e29a8-a28e-4087-9f59-5c286ce5d41b`; migrations 0001–0005 recorded applied; `0006_monetization.sql` added after that record and unverified remotely | Time Travel is always on for D1; retention is **7 days (Workers Free) or 30 days (Workers Paid)**. Max 10 restores per 10 minutes per database. No scheduled export automation existed before this phase                               |
| Worker version retention                       | Cloudflare keeps the 100 most recent versions and any deployed version; versions older than 30 days may be deleted                                                             | Roll back only to versions inside retention; record version IDs after every deploy                                                                                                                                                     |
| R2 / KV / Queues / Durable Objects / Workflows | **Not provisioned or bound**                                                                                                                                                   | No R2 data exists today. Code returns 503 `STORAGE_NOT_CONFIGURED` for uploads/jobs. When R2 is later enabled, all objects are ephemeral (30-min files, 60-min job results) and cleanup has a 100-object/run gap (§4)                  |
| Admin Worker / Remote MCP Worker               | Not deployed; admin config lacks vars/secrets/service binding; MCP production URLs point to non-live `api.utilora.com` / `utilora.com`                                         | No production traffic to recover. If deployed, use the same Worker rollback mechanics and correct same-account fetch limitation (error 1042) first                                                                                     |
| Custom domain                                  | None (`utilora.com` not a zone in the account); only `*.workers.dev` HTTPS                                                                                                     | No DNS/TLS cutover exists to roll back yet. `workers.dev` remains the stable fallback                                                                                                                                                  |
| Monitoring / alerting                          | No error tracker, alerting, uptime monitor or log drain configured; observability enabled only for web/admin Workers; API/MCP have no observability block                      | Incidents are detected manually via reports, `/status`, curl checks, `wrangler tail`/dashboard. Keep a manual incident timeline                                                                                                        |
| Secrets                                        | No secret values in repo. Production `ADMIN_ACCESS_TOKEN` and AdSense reporting secrets are not recorded as configured (`docs/DEPLOYMENT_VERIFICATION.md`)                     | Rotate via `wrangler secret put`; rotating `ADMIN_ACCESS_TOKEN` invalidates admin sessions and API admin access until updated in both places                                                                                           |
| Backups                                        | D1 Time Travel (provider-managed) only; no automated D1 exports. New standalone helper `scripts/backup-d1.mjs` (dry-run tested, no credentials required to dry-run)            | Perform manual pre-change bookmarks/exports until backup automation is approved                                                                                                                                                        |

---

## 2. Incident triage and first 15 minutes

1. **Confirm scope without mutating data.**
   ```sh
   BASE=https://utilora-web-production.thufailahamed627.workers.dev
   API=https://utilora-api-production.thufailahamed627.workers.dev
   curl -sS -o /dev/null -w "web / -> %{http_code} %{time_total}s\n" "$BASE/"
   curl -sS -w "\napi /health -> %{http_code}\n" "$API/health"
   curl -sS -w "\napi status -> %{http_code}\n" "$API/api/v1/status"
   curl -sS -o /dev/null -w "web /status -> %{http_code}\n" "$BASE/status"
   ```
   Remember `/health` and `/api/v1/status` are static JSON and do **not** test D1/R2. Probe a read-only D1 route such as `/api/v1/config` or `/api/v1/feature-flags` to confirm D1 reachability.
2. **Check recent deployments** (read-only):
   ```sh
   cd /path/to/utilora
   corepack pnpm --filter @utilora/api exec wrangler deployments list --env production --json
   corepack pnpm --filter @utilora/web exec wrangler deployments list --env production --json
   ```
3. **Inspect live logs/tail only if needed** (do not log/collect user payloads; API is designed not to log payloads, but logs still contain metadata):
   ```sh
   corepack pnpm --filter @utilora/api exec wrangler tail utilora-api-production --env production --format pretty
   ```
   Use the Cloudflare dashboard for web Worker logs (observability enabled) and for API/MCP (no observability block; tail is the main live view).
4. **Classify and record:** timestamp, affected surface (web/API/D1/admin/MCP/domain), last known good version ID, suspected cause (recent deploy, migration, bad data, secret rotation, provider outage), and chosen action from §3.
5. **Preserve evidence:** record D1 current bookmark before any restore (`wrangler d1 time-travel info ...` — see §4.2). Save command outputs and timestamps outside the repo if they contain sensitive data. Do not paste secrets, raw API keys or user content into tickets.
6. **Prefer forward-fix for code, restore only for data/schema damage.** Cloudflare Worker rollback switches code; it does **not** roll back D1 rows, secrets, or connected resources. Keep API backward compatible with additive D1 migrations so code rollback is safe.

### Rollback decision matrix

| Symptom                                                   | Preferred action                                                                                                            | Notes                                                                        |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Website broken after deploy (JS/route/CSP regression)     | Roll back web Worker to previous good version (§3.2)                                                                        | Assets are versioned; users with old open pages may need a reload            |
| API error spike after deploy, D1 schema compatible        | Roll back API Worker to previous good version (§3.1)                                                                        | Additive migrations can stay applied                                         |
| Bad D1 migration / bad bulk write / accidental delete     | Do **not** redeploy old code first; restore D1 via Time Travel to before the fault (§4.3) or recover from SQL export (§4.4) | Destructive; capture current bookmark first; coordinate API pause            |
| Migration added columns/tables that old code does not use | Keep schema, roll back API code if needed                                                                                   | Never drop tables in an emergency; cleanup later                             |
| Bad secret rotation (admin lockout / auth failures)       | Re-put previous known-good secret value or new token + update both API/admin (§6)                                           | Rotating `ADMIN_ACCESS_TOKEN` invalidates old admin cookies                  |
| Abuse/traffic spike / compromised API key                 | Revoke/rotate keys, disable feature flags, adjust rate limits/WAF via approved dashboard controls (§5)                      | Rate limits are approximate per-location; D1 triggers enforce per-key quotas |
| R2 cleanup leak / orphaned objects (after R2 enabled)     | Use R2 lifecycle rules / targeted object deletion (§4.5)                                                                    | Cron only deletes 100 objects per type per run                               |
| Custom domain/TLS failure (after cutover)                 | Revert DNS/custom domain route, verify `workers.dev` fallback (§7)                                                          | No domain exists today                                                       |

---

## 3. Worker rollback runbooks

Cloudflare rollback creates a new deployment routing 100% of traffic to the selected older version. It does **not** change connected resources/bindings or secrets; if the target version references a deleted binding/resource it will be rejected. Official docs (retrieved 2026-12-24): `https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/`.

### 3.0 General rollback command pattern

From `apps/<app>` directory (or via `corepack pnpm --filter <pkg> exec`):

```sh
# 1. List deployments/versions and identify target version ID
wrangler deployments list --env production --json
# optional: wrangler versions view <version-id>

# 2. Roll back (record the message for the audit trail)
wrangler rollback <version-id> --env production -y --message "reason for rollback"
# For a named profile/config where needed:
wrangler rollback <version-id> --env production --name <worker-name> -y

# 3. Confirm status/deployments
wrangler deployments status --env production
```

Rollback retains 100 most recent versions; versions older than 30 days may be deleted. There is no rollback across a deleted/changed binding target.

### 3.1 API Worker (`utilora-api-production`)

```sh
cd apps/api
corepack pnpm exec wrangler deployments list --env production --json
corepack pnpm exec wrangler rollback <last-good-version-id> --env production -y --message "API incident <id>"
curl -sS https://utilora-api-production.thufailahamed627.workers.dev/health
```

- **Schema compatibility:** current known migrations are additive (`0006` adds tables). Rolling back API code to the 2026-12-21 Phase 3 version while 0006 remains applied should not break that version because it does not reference those tables. Future destructive/renaming migrations require restoring D1 to the pre-migration state before rolling back code.
- **Bindings and secrets:** rollback does not modify D1/R2/rate-limit bindings or `ADMIN_ACCESS_TOKEN`/AdSense secrets; verify the deployed bindings in the Cloudflare dashboard after rollback.
- **Rollback limit reached / version expired:** because the repo has no git history, rebuild from the saved off-repo source snapshot, then `wrangler deploy --env production` (or restore the exact config from that snapshot first). Do not deploy untested source.
- **Verify after rollback:** `/health`, `/api/v1/status`; `/api/v1/tools` count matching the rolled-back version (56 recorded for Phase 3; current code 832); OpenAPI path count matches; unauthenticated execute returns 401; CORS preflight allows website origin; feedback POST 201 + remove test row if needed (`wrangler d1 execute ...` — use caution and approved cleanup); `wrangler d1 migrations list utilora-production --env production --remote` shows expected applied migrations; run targeted `verify-live.mjs` checks (its API count assertion is currently stale — see `PRODUCTION_DEPLOYMENT.md` §5.2).

### 3.2 Website Worker (`utilora-web-production`, OpenNext)

```sh
cd apps/web
corepack pnpm exec wrangler deployments list --env production --json
corepack pnpm exec wrangler rollback <last-good-version-id> --env production -y --message "Web incident <id>"
curl -sS -I https://utilora-web-production.thufailahamed627.workers.dev/
```

- OpenNext deploys `.open-next/worker.js` + static `assets`; the Worker version and its assets are deployed together. Rolling back replaces both through the Worker version. Per Cloudflare docs, pages loaded **before** rollback may still request chunks from the newer version; ask users to hard-reload if chunk 404s occur. Service worker (`/sw.js`) caches are versioned; reload clears stale UI but cached assets follow the PWA cache strategy.
- **Build environment caveat:** `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL` and any `NEXT_PUBLIC_ADS_*`/monetization flags are baked at build time. Rolling back the web version also rolls back the baked env. Keep API backwards-compatible for the older web version (e.g., do not remove API routes it calls).
- **If rollback rejected/expired:** rebuild previous source snapshot with the matching build env and run `corepack pnpm build:worker` then `corepack pnpm exec opennextjs-cloudflare deploy --env production`.
- **Verify after rollback:** homepage 200; CSP header has no `'unsafe-eval'` in production and includes the API origin in `connect-src`; canonical/sitemap/robots use the deployed origin and no `localhost`; `/sw.js` 200 JS; manifest icons reachable; `/status` reports API operational through `API_SERVICE`; `/ads.txt` remains 404 unless approved publisher configured; sample tool pages render and download without console errors (Chrome smoke; record scope).

### 3.3 Admin Worker (`utilora-admin-production` — not currently deployed)

Same rollback pattern from `apps/admin`:

```sh
corepack pnpm --filter @utilora/admin exec wrangler deployments list --env production --json
corepack pnpm --filter @utilora/admin exec wrangler rollback <last-good-version-id> --env production -y
```

Because the admin Worker is not deployed, there is nothing to roll back today. If an admin deployment is compromised, containment actions in §5 take priority over rollback. Remember admin requires `ADMIN_ACCESS_TOKEN` + `UTILORA_API_URL` (and a working API path via custom domain/service binding) or every page fails closed.

### 3.4 Remote MCP Worker (`utilora-mcp-production` — not currently deployed)

```sh
corepack pnpm --filter @utilora/api exec wrangler rollback <last-good-version-id> \
  --config ../mcp-server/wrangler.toml --env production -y
```

Not deployed today. If a deployed MCP Worker fails because its `API_URL` is unreachable or blocked by same-account `workers.dev` error 1042, roll back code only after correcting runtime vars/config; rollback does not change `API_URL`/`ALLOWED_ORIGIN`. Clients must hold valid `Bearer ut_...` API keys; rotating API keys is a separate API/D1 action (§5).

### 3.5 Local MCP / CLI / SDK

No production deployment. Recovery is source-based: restore the previous source snapshot or reinstall workspace dependencies via `corepack pnpm install --frozen-lockfile`. Package publication is not authorized.

---

## 4. D1 backup, restore and migration recovery

Official references retrieved 2026-12-24:

- D1 Time Travel: `https://developers.cloudflare.com/d1/reference/time-travel/`
- D1 import/export: `https://developers.cloudflare.com/d1/best-practices/import-export-data/`
- D1 limits: `https://developers.cloudflare.com/d1/platform/limits/`

Wrangler `4.176.0` help confirms: `wrangler d1 time-travel info|restore <database>` act on **remote** D1 databases; `wrangler d1 export <name>` supports `--remote`, `--local`, `--output`, `--no-schema`, `--no-data`, `--table`, `--compatibility`; `wrangler d1 execute <database>` supports `--remote`, `--command`, `--file`; `wrangler d1 migrations list|apply <database>` support `--remote` and `--local`. `d1 export` has `--skip-confirmation`.

### 4.1 What is in production D1 (recovery inventory)

From `apps/api/migrations/0001`–`0006` (22 tables total):

| Migration                | Tables                                                                                                                                                                                                                                                | Data sensitivity / recovery notes                                                                                                                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0001_foundation.sql`    | `api_keys`, `usage_daily`, `executions`, `feedback`, `feature_flags`                                                                                                                                                                                  | `api_keys.digest` stores SHA-256 digest only; raw API keys are never stored and cannot be recovered from D1 — only rotated/reissued. `feedback` contains user-submitted text (sensitive; treat backups as confidential) |
| `0002_accounting.sql`    | `accounts`, `reservations`, `audit_log` + triggers                                                                                                                                                                                                    | Credits, quota limits, reservations and operator audit trail. Triggers atomically enforce limits/refunds                                                                                                                |
| `0003_idempotency.sql`   | alters `reservations` (idempotency key + unique/partial indexes)                                                                                                                                                                                      | Idempotency state is restored to the restore point                                                                                                                                                                      |
| `0004_key_lifecycle.sql` | alters `api_keys` (`last_used_at`), `feedback` (`reviewed_at`)                                                                                                                                                                                        | Metadata timestamps                                                                                                                                                                                                     |
| `0005_processing.sql`    | `temporary_files`, `processing_jobs`                                                                                                                                                                                                                  | Metadata/owner/expiry/R2 keys only; **input bytes and outputs are not in D1** (R2 when configured, currently absent)                                                                                                    |
| `0006_monetization.sql`  | `monetization_settings`, `ad_providers`, `ad_units`, `ad_placements`, `ad_page_rules`, `ad_category_rules`, `ad_device_rules`, `ad_experiments`, `monetization_config_history`, `analytics_daily`, `analytics_visitors`, `monetization_revenue_cache` | Runtime config, audit history, aggregate analytics and hashed visitor rows, 10-minute revenue cache. No provider secrets stored (credentials come from Worker secrets)                                                  |

D1 schema/storage notes: empty database ~12 KB (Cloudflare pricing FAQ); limit 500 MB Free / 10 GB Paid per database; 5 GB total Free storage / 1 TB Paid; Time Travel retention 7 days Free / 30 days Paid; max 10 restores per 10 minutes per database; Time Travel always on, no additional cost. A D1 database is single-threaded; a running export blocks other DB requests.

### 4.2 Pre-change backup (do this before every migration or risky deploy)

```sh
cd apps/api
# 1. Capture current bookmark (Time Travel info acts on remote)
corepack pnpm exec wrangler d1 time-travel info utilora-production --env production --json
# Save the bookmark + UTC timestamp in the deploy record.

# 2. Capture a full SQL export (contains all DB contents; store encrypted, outside repo)
node ../../scripts/backup-d1.mjs --env production --out /secure/path/utilora-d1-backups
# Equivalent direct command:
# corepack pnpm exec wrangler d1 export utilora-production --env production --remote \
#   --output /secure/path/utilora-d1-backups/utilora-production-<timestamp>.sql

# 3. Record migration state and row counts (read-only; counts are billable reads)
corepack pnpm exec wrangler d1 migrations list utilora-production --env production --remote
corepack pnpm exec wrangler d1 execute utilora-production --env production --remote \
  --command "SELECT name, applied_at FROM d1_migrations ORDER BY name"
```

`scripts/backup-d1.mjs` (new in this phase): resolves the configured database name from `apps/api/wrangler.toml`, refuses remote export when the environment's D1 ID is a placeholder (staging currently fails fast as intended), invokes the local Wrangler binary with `d1 export ... --env <env> --remote --skip-confirmation`, chmods the output to `0600`, and prints no credentials. Tested locally with `node --check`, `--help`, `--dry-run` (production/local/staging dry-runs; no credentials used). Do not commit backup files: `.gitignore` does **not** currently ignore `backups/`; always pass `--out` to a secure directory outside the repository or add a local ignore in a coordinated change.

Official D1 export limitations: virtual tables (e.g., FTS5) are unsupported in export; a running export blocks other database requests; int64 values may lose precision due to JavaScript 52-bit number handling; import is capped at 5 GiB via `wrangler d1 execute --file` / REST `/import`; SQL dump `BEGIN TRANSACTION`/`COMMIT` and `_cf_KV` table must be removed for raw SQLite dumps (not an issue for D1-native export format).

### 4.3 Point-in-time restore with Time Travel

Use when a migration, bad `UPDATE`/`DELETE`, or data corruption needs in-place recovery.

```sh
cd apps/api
# 1. Record the CURRENT (bad) state bookmark first so the restore can be undone if needed
corepack pnpm exec wrangler d1 time-travel info utilora-production --env production --json

# 2. Resolve the bookmark just before the incident (RFC3339 or Unix timestamp; must be within retention window)
corepack pnpm exec wrangler d1 time-travel info utilora-production --env production \
  --timestamp "2026-12-24T10:00:00Z" --json

# 3. Restore (DESTRUCTIVE: overwrites all data in place; cancels in-flight queries/transactions)
corepack pnpm exec wrangler d1 time-travel restore utilora-production --env production \
  --bookmark <BOOKMARK_FROM_STEP_2>
# or: --timestamp "2026-12-24T10:00:00Z"
# Save the returned "previous bookmark" to undo this restore if the target was wrong.
```

- Restore overwrites the database in place; there is no fork/clone in Time Travel as of the docs retrieved. Restoring to a bookmark does not delete older bookmarks; you can restore again to a different bookmark (undo) within the retention window.
- Queries in flight are cancelled; expect brief errors during restore. If the API is serving traffic, consider disabling API execution or pausing traffic via approved controls first; `/health` will still return 200 because it does not probe D1.
- Before/after restoration, confirm `wrangler d1 info utilora-production --env production` shows a production-version database (legacy alpha databases use older backup APIs).
- **After restore, re-verify:** migration table (`SELECT name FROM d1_migrations`), row counts for accounts/keys/flags, public `/api/v1/config` and `/api/v1/feature-flags`, authenticated execution with a known key (do not create stray production rows unless approved), admin login/token still matches `ADMIN_ACCESS_TOKEN`; note records written after the restore point are lost (feedback, analytics, executions, new keys, rotations/revocations). API key raw tokens held by clients remain valid if their digest existed at the restore point; keys revoked after the restore point become active again — re-check the admin key list and revoke as needed.

### 4.4 Recover from SQL export into a new database (when Time Travel cannot be used)

Caveats: you cannot directly import a full D1 dump into a database that already has those tables; D1 does not support renaming/forking via Time Travel. This path is a disaster-recovery rebuild to a new database and requires approval and a config change in `apps/api/wrangler.toml`.

```sh
cd apps/api
corepack pnpm exec wrangler d1 create utilora-production-restored
# Copy the new database_id from the output, update [[env.production.d1_databases]] in
# apps/api/wrangler.toml after review/approval (record the old ID for rollback).
corepack pnpm exec wrangler d1 execute utilora-production-restored --env production --remote \
  --file /secure/path/utilora-d1-backups/<backup>.sql
# Validate row counts/migration table/config before deploying API, then:
corepack pnpm exec wrangler deploy --env production
```

Alternative: contact Cloudflare support / use the D1 REST API `/import` for dumps up to 5 GiB (import runs via R2 temporary upload; verify official API docs at time of use). Note that a `wrangler d1 export` file defaults to `--compatibility d1`; do not use the `sqlite3_cli_only` format for re-import into D1. Validate the restored database with queries before switching the Worker binding.

### 4.5 Migration rollback specifics

- D1 migrations in this repository are **forward-only** SQL files in `apps/api/migrations/` (0001–0006); there are no down migrations or automatic rollback command.
- Wrangler `d1 migrations apply` help states: if applying a migration errors, that migration is rolled back and the previous successful migration remains applied; after applying, a backup is captured; it prompts for confirmation unless `--force`/non-interactive.
- To undo a **specific migration** (for example `0006_monetization.sql`) without full Time Travel restore (only acceptable if no data in those tables needs preserving and after approval): write compensating SQL manually, e.g. drop only objects added by 0006 and remove its `d1_migrations` row. This is destructive; prefer Time Travel if data existed. Example only after confirming target and backup:
  ```sql
  DROP TABLE IF EXISTS monetization_revenue_cache;
  DROP TABLE IF EXISTS analytics_visitors;
  DROP TABLE IF EXISTS analytics_daily;
  DROP TABLE IF EXISTS monetization_config_history;
  DROP TABLE IF EXISTS ad_experiments;
  DROP TABLE IF EXISTS ad_device_rules;
  DROP TABLE IF EXISTS ad_category_rules;
  DROP TABLE IF EXISTS ad_page_rules;
  DROP TABLE IF EXISTS ad_placements;
  DROP TABLE IF EXISTS ad_units;
  DROP TABLE IF EXISTS ad_providers;
  DROP TABLE IF EXISTS monetization_settings;
  DELETE FROM d1_migrations WHERE name = '0006_monetization.sql';
  ```
  Execute via `corepack pnpm --filter @utilora/api exec wrangler d1 execute utilora-production --env production --remote --file rollback-0006.sql` after review. Do not write/execute this in an incident without a fresh backup and approval.
- Keep migrations additive-first: deploy schema that both old and new code tolerate, then deploy code, then remove old schema in a later release.

### 4.6 R2 file lifecycle and recovery (only when R2 is later provisioned)

**Current status: no R2 bucket exists or is bound.** API upload/job routes return 503 `STORAGE_NOT_CONFIGURED`; nothing to back up or restore today.

When R2 is approved and configured (`FILES` binding):

- **Owner-scoped keys / TTL:** files `files/<accountId>/<fileId>` expire in 30 min (`temporary_files`); job results `jobs/<accountId>/<jobId>/<outputId|result.json>` expire in 60 min (`processing_jobs`). Inputs are not persisted in D1. No public URLs; downloads require owner-scoped API key auth.
- **R2 is temporary, not a system of record.** Do not rely on R2 backup for durable data; temporary files are designed to expire. If durable object storage is added later, define replication/backup explicitly.
- **Cron cleanup gap:** `apps/api/index.ts` `scheduled()` selects at most 100 expired `r2_key` values per table (files and jobs) and deletes those R2 objects, then deletes **all** expired D1 rows. If >100 objects expire in one 15-minute window, remaining R2 objects are orphaned without D1 references. Mitigations when R2 is enabled:
  - Add R2 lifecycle rules to auto-expire objects under prefixes `files/` and `jobs/` after a safety margin (e.g., 1 day) using approved Wrangler/dashboard configuration; verify command syntax at launch with `wrangler r2 bucket lifecycle --help`.
  - Or change the cleanup to batch by IDs and only delete D1 rows for objects actually deleted (requires coordinated code change and tests).
- **Manual reconciliation:** query expired rows before deletion (read-only) and delete R2 objects explicitly with `wrangler r2 object delete <bucket>/<key>` (verify `wrangler r2 object --help`). Since R2 keys are private, never log keys or file contents; treat object names as metadata.
- **Deletion/expiry semantics:** `DELETE /api/v1/files/:id` best-effort deletes R2 object then D1 row; if R2 delete fails, catch discards error and D1 row is removed (possible orphan; lifecycle rule needed). If D1 is restored to an earlier point, files/jobs from later times may have D1 rows referencing deleted/expired R2 objects (API returns `FILE_UNAVAILABLE`/404) or orphan R2 objects until lifecycle expiry. Do not attempt to reconstruct file bytes from D1 (bytes are never stored there).
- **If R2 policy ever stores durable files:** add an explicit export/copy procedure and separate retention approval; current design intentionally does not.

### 4.7 KV / Queues / Durable Objects / Workflows

None are configured or provisioned; no recovery runbook applies. The API cron and TTLs handle all current expiration in D1. Do not invent recovery procedures for unprovisioned services; revisit when approved infrastructure exists.

---

## 5. Containment and data/credential recovery actions

### 5.1 Disable a problematic remote tool (API only)

The execute route checks `feature_flags` row `tool_<toolId>`; value `0` disables API execution with 503 `UNAVAILABLE` (`apps/api/index.ts`). This does **not** affect browser/local execution of tools. Use admin UI (when deployed/configured) or direct D1 update after approval:

```sh
corepack pnpm --filter @utilora/api exec wrangler d1 execute utilora-production --env production --remote \
  --command "INSERT INTO feature_flags(id,enabled) VALUES('tool_<tool_id>',0) ON CONFLICT(id) DO UPDATE SET enabled=0"
```

To re-enable set `enabled=1`. Record the change and restore when safe. There is no global API kill switch in code; disabling all tools individually or rolling back the Worker is the available alternative. Do not delete the Worker to “pause” it (destructive DNS/route impact).

### 5.2 API key compromise / revocation

API keys are `ut_` + 64 hex chars; only SHA-256 digest is stored in `api_keys.digest`; raw tokens are shown once at creation. Recovery/containment options (admin API or direct D1, with approval):

- Revoke via admin: `POST /api/v1/admin/api-keys/:id/revoke` (requires `ADMIN_ACCESS_TOKEN`), or admin UI API keys page.
- Rotate via admin: `POST /api/v1/admin/api-keys/:id/rotate` (creates replacement, revokes old).
- Direct D1 if admin unavailable: `UPDATE api_keys SET revoked_at=<now_ms> WHERE id='<uuid>'`.
- Removing an account's keys does not delete executions/usage history (metadata only); audit_log records actions. Reissued raw key cannot be recovered; create a new key/rotate. Rate limits/WAF can be adjusted via Cloudflare dashboard after approval; app-level per-account quotas are enforced by D1 triggers and can be lowered via `accounts` rows/limits only with a coordinated schema/business decision.

### 5.3 Operator/admin token rotation

`ADMIN_ACCESS_TOKEN` is used in two places: `apps/api/admin.ts` (Bearer bearer header check against hash-comparison) and `apps/admin/app/actions.ts` (login cookie `utilora_admin`, compared with `timingSafeEqual` and forwarded as Bearer to API; cookie is httpOnly, sameSite=strict, secure in production, maxAge 3600).

Rotation procedure (requires approval and access to both Workers):

```sh
# Generate new random token offline (e.g., openssl rand -hex 32) and do not echo it into logs.
corepack pnpm --filter @utilora/api exec wrangler secret put ADMIN_ACCESS_TOKEN --env production
# If admin Worker is deployed, update its matching secret:
corepack pnpm --filter @utilora/admin exec wrangler secret put ADMIN_ACCESS_TOKEN --env production
# List secret names only (never values):
corepack pnpm --filter @utilora/api exec wrangler secret list --env production --name utilora-api-production
```

Until both are updated, admin login/API admin calls fail closed (401) — plan a brief maintenance window. Rotating invalidates all existing admin cookies because cookie value equals old token. If `ADMIN_ACCESS_TOKEN` is unset, all `/api/v1/admin/*` and admin sign-in fail with 401 (safe default). There is no per-operator identity: single shared token, no RBAC/MFA; record rotations in audit log manually and consider Cloudflare Access in front of admin.

### 5.4 Optional AdSense reporting credentials

When configured, secrets are `ADSENSE_PUBLISHER_ID`, `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_REFRESH_TOKEN` on the API Worker only. If compromised, revoke the OAuth client/refresh token in Google Cloud/AdSense and rotate via `wrangler secret put <NAME> --env production`; never log values. No D1 values hold these credentials; only failure/missing variable **names** are returned. Without them, reporting endpoints return honest `configured: false`/unavailable states, not fabricated revenue.

### 5.5 Cloudflare account / API token exposure

GitHub Actions staging uses `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository/environment secrets. If an operator token or deploy token leaks: revoke it immediately in Cloudflare dashboard, audit Workers deployments/versions (`wrangler deployments list`, dashboard audit log), rotate `ADMIN_ACCESS_TOKEN` and any provider secrets, check D1 audit_log/config history, and redeploy known-good versions. No paid provisioning or deploy should be automated with broadly scoped tokens; use least-privilege tokens per environment.

### 5.6 Front-end/static recovery (browser-local data)

- User favorites/recents/saved results/temporary files live in browser local storage/IndexedDB/OPFS/memory; server rollback does **not** touch them. Clear via browser settings or app Settings → Local storage (temporary processing files). Never ask users to share local files in incident channels.
- Data URLs/downloads are client-side; expired service worker caches may serve stale shell; advise hard refresh or use Settings/PWA reset when rolling back web assets.
- Do not delete user local storage centrally; no such capability exists.

---

## 6. Secret inventory and rotation commands (names only)

| Worker / system                  | Secret / variable                                                                                         | Type                                                      | Where used                                                    | Rotation/notes                                                              |
| -------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| API `utilora-api-production`     | `ADMIN_ACCESS_TOKEN`                                                                                      | Wrangler secret                                           | `apps/api/admin.ts`                                           | `wrangler secret put`; pair with admin; 401 fail-closed if unset            |
| API                              | `ADSENSE_PUBLISHER_ID`, `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_REFRESH_TOKEN` | Wrangler secrets (optional)                               | `apps/api/monetization.ts`                                    | Rotate in Google + Wrangler; not stored in D1; never log                    |
| API                              | `WEB_ORIGIN`, optional `MONETIZATION_ENVIRONMENT`                                                         | vars                                                      | CORS origin; monetization environment (defaults `production`) | Update `wrangler.toml`, redeploy; coordinate with web origin/CSP            |
| Web `utilora-web-production`     | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `UTILORA_API_URL`                                          | vars (in `wrangler.json`) + build env for `NEXT_PUBLIC_*` | Canonical/sitemap/CSP/browser API/server API                  | Rebuild web for `NEXT_PUBLIC_*` changes; runtime var change requires deploy |
| Web (optional)                   | `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG`, ads/CMP/analytics `NEXT_PUBLIC_*`, `UTILORA_PRIVACY_REGION`    | build-time env / secrets not needed (public)              | `apps/web/lib/monetization/server.ts`, `next.config.ts`       | Requires rebuild; verify CSP after change; no secret values                 |
| Admin `utilora-admin-production` | `ADMIN_ACCESS_TOKEN` secret; `UTILORA_API_URL`, `NEXT_PUBLIC_WEB_URL` vars                                | secret/vars                                               | `apps/admin/app/actions.ts`, pages                            | Not configured in repo today; add before deploy                             |
| Remote MCP                       | `API_URL`, `ALLOWED_ORIGIN` vars                                                                          | vars                                                      | `apps/mcp-server/remote.ts`                                   | Not deployed; production values currently non-live                          |
| GitHub Actions staging           | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`                                                           | GitHub secrets                                            | `.github/workflows/staging.yml`                               | Environment-scoped; revoke on leak                                          |

Use `wrangler secret list --env production --name <worker>` (shows names only) to audit presence. Never write secret values to `.env` committed files, docs, issues, screenshots or chat. Local-only `.dev.vars`/`.env*` are gitignored.

---

## 7. Custom domain / DNS / TLS rollback (future)

No custom domain exists today, so there is no DNS cutover to undo. If a domain cutover is later approved and fails:

1. Keep `workers.dev` endpoints working during migration; verify `https://utilora-web-production.thufailahamed627.workers.dev` and API origin before changing canonical links/CSP. The web Worker has `workers_dev: true`; ensure API also remains reachable on `workers.dev` until cutover is confirmed.
2. Revert the failed custom domain attachment in Cloudflare dashboard (remove Custom Domain from the Worker) or restore prior DNS records; DNS changes propagate per TTL. Do not guess nameserver values — use those assigned by Cloudflare when the zone was created.
3. Rebuild/redeploy web with the previous `NEXT_PUBLIC_SITE_URL`/`NEXT_PUBLIC_API_URL` values, and revert API `WEB_ORIGIN`/MCP origins in Wrangler config if the API origin changed. Service binding `API_SERVICE` is name-based and unaffected.
4. Check `sitemap.xml`, robots, canonical tags, PWA manifest start_url/scope, CSP `connect-src`, CORS preflight, and canonical redirects for stale domain references. Clear stale service worker caches by reload/version bump.
5. TLS certificates provision automatically for Worker Custom Domains; if certificate issuance is pending, keep traffic on `workers.dev` until HTTPS is valid. HSTS rollout should be reversible by lowering max-age only after confirming; don't enable preload without a long-term commitment.

---

## 8. Post-rollback / recovery verification

Run the relevant subset after any rollback or restore and record outputs (with sensitive data redacted):

```sh
# API
curl -sS -i https://utilora-api-production.thufailahamed627.workers.dev/health
curl -sS https://utilora-api-production.thufailahamed627.workers.dev/api/v1/status
curl -sS https://utilora-api-production.thufailahamed627.workers.dev/api/v1/tools | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log('tools',JSON.parse(s).length))"
curl -sS https://utilora-api-production.thufailahamed627.workers.dev/api/v1/openapi.json | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log('openapi paths',Object.keys(JSON.parse(s).paths).length))"
curl -sS -o /dev/null -w "unauth execute HTTP %{http_code}\n" -X POST \
  https://utilora-api-production.thufailahamed627.workers.dev/api/v1/tools/percentage_calculator/execute \
  -H 'Content-Type: application/json' -d '{"mode":"of","a":20,"b":150}'
curl -sS -o /dev/null -w "D1 config read HTTP %{http_code}\n" \
  https://utilora-api-production.thufailahamed627.workers.dev/api/v1/config

# Web
BASE=https://utilora-web-production.thufailahamed627.workers.dev
curl -sS -I "$BASE/"
curl -sS "$BASE/sitemap.xml" | head -5
curl -sS -o /dev/null -w "ads.txt HTTP %{http_code}\n" "$BASE/ads.txt"
curl -sS -o /dev/null -w "status page HTTP %{http_code}\n" "$BASE/status"

# D1 migration + deployment state
corepack pnpm --filter @utilora/api exec wrangler d1 migrations list utilora-production --env production --remote
corepack pnpm --filter @utilora/api exec wrangler deployments status --env production
corepack pnpm --filter @utilora/web exec wrangler deployments status --env production
```

- Run `corepack pnpm verify:workers` locally after code/config changes (passed 2026-12-24 in this session). It requires a working `pnpm` command for its spawn; if PATH `pnpm` is the broken shim, prepend a wrapper that executes `corepack pnpm`.
- Run `node scripts/verify-live.mjs` with `BASE_URL`, `API_URL`, `UTILORA_CHROME_PATH` after web/API rollback only after updating its stale API count assertions (currently expects 58 tools / 58 OpenAPI paths; local code has 832). Record that limitation in the incident report rather than waiving it silently.
- Verify browser smoke with Chrome (homepage, one image tool, one PDF tool, `/status`, `/settings`), plus admin login/health if admin was deployed. Do not claim browsers/devices not tested.

---

## 9. Known recovery gaps and limitations

| Gap                                                    | Impact                                                                                                                                               | Mitigation / next action                                                                                                                       |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| No git repository / no source snapshots                | Cannot rebuild an old source version except from Cloudflare's 30-day/100-version history; after 30 days old code may be unrecoverable if no snapshot | Keep signed/encrypted source releases outside repo; initialize version control with approval                                                   |
| D1 Time Travel retention depends on plan               | Free: 7 days; Paid: 30 days. Restore is in-place, no fork/clone; max 10 restores/10 min per DB                                                       | Confirm account plan; schedule regular D1 exports to secure storage; capture bookmarks before migrations                                       |
| No automated D1 backups                                | Manual-only exports; human error risk                                                                                                                | Add scheduled export job (e.g., Workflow/R2 export guide from Cloudflare docs) after R2/Workflow approval; use `scripts/backup-d1.mjs` for now |
| No load/soak evidence                                  | Capacity limits under real traffic unknown; D1 single-threaded DB and 10 ms Free CPU may fail under spikes                                           | Run authorized staging load test; watch CPU/D1 metrics; choose Workers Paid                                                                    |
| Production drift (last deploy 2026-12-21)              | Rolling back “current” production may not include Phases 4–13; `0006` unverified remotely                                                            | Preflight + coordinated authorized deploy; record new version IDs and migration status                                                         |
| No staging                                             | Rehearsals must happen locally or risk production                                                                                                    | Provision isolated staging D1/Worker/secrets; test migrations/rollbacks there first                                                            |
| Worker rollback doesn't restore bindings/secrets/data  | Rolling back code with changed migrations/bindings can still fail                                                                                    | Keep additive migrations, backward-compatible API; record config snapshots; rotate secrets separately                                          |
| R2 cleanup 100-object cap and error-swallowing deletes | Orphan objects after R2 enabled; orphaned bytes and billing                                                                                          | Configure R2 lifecycle expiration + batched cleanup code + monitoring; currently R2 unconfigured so no impact yet                              |
| No alerting/error tracking; API/MCP observability off  | Detection latency; no automatic incident notification                                                                                                | Add Cloudflare Workers Logs/alerting or approved monitoring; document manual checks                                                            |
| Admin single shared token (when deployed)              | No user-level accountability, MFA or RBAC; cookie stores raw token                                                                                   | Use Cloudflare Access/SSO; rotate token; add RBAC/session store before broad operator use                                                      |
| Static asset/service-worker version skew               | Old open pages may request new chunks after rollback or vice versa                                                                                   | Reload guidance; test cache headers/PWA cache; avoid long-lived HTML caching                                                                   |
| No emergency global API kill switch                    | Containment needs per-feature flags, code rollback or Cloudflare controls                                                                            | Add maintenance mode/kill switch in a planned change with tests                                                                                |
| Paid/external provider dependencies                    | AdSense, CMP, R2, paid compute not provisioned                                                                                                       | Do not claim recovery for services that do not exist; follow approval gates in `PRODUCTION_DEPLOYMENT.md`                                      |

---

## 10. Post-incident record template

Record in an incident log (outcome only; no secrets or user payloads):

- Incident ID / date-time UTC / detector / severity.
- Affected components and versions before/after (website/API version IDs, D1 bookmark/migration state, secret rotation flag).
- Timeline: detection, containment, rollback/restore commands used, verification results, recovery time.
- Data impact assessment: any D1 writes after restore point lost; API key revocations lost; R2 orphans (if applicable); user communication.
- Root cause and follow-up actions with owners/dates (migration guard, test, monitor, backup automation, config fix).
- Evidence paths (version IDs, deployment outputs, redacted command outputs) stored securely outside the repository.
