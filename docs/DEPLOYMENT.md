# Deployment

## Live deployment (2026-12-21, authorized; redeployed with Phase 3 PDF toolkit)

The public website and companion API are deployed on Cloudflare Workers (production env, `workers.dev` subdomain) under the account `Thufail Ahamed`. The latest deploy (2026-12-21 evening) ships the Phase 3 PDF toolkit (47 published PDF tools, dedicated `/pdf` homepage, self-hosted PDF.js/OCR assets, API discovery filtering): website Worker version `6f2d9dc5-43af-4b75-86f0-51876fb79767`, API Worker version `b62e511d-1531-4681-9572-61a0ed89df7c`. Live verification: **72/72 checks passed** (see [docs/DEPLOYMENT_VERIFICATION.md](DEPLOYMENT_VERIFICATION.md)).

- Website: **https://utilora-web-production.thufailahamed627.workers.dev**
- API: **https://utilora-api-production.thufailahamed627.workers.dev**
- Verification evidence and exact deployment details: [docs/DEPLOYMENT_VERIFICATION.md](DEPLOYMENT_VERIFICATION.md).

Configuration recorded in the repository:

- `apps/web/wrangler.json` — production env `utilora-web-production`, `workers_dev: true`, live `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `UTILORA_API_URL` vars and service binding `API_SERVICE` → `utilora-api-production` (required because Worker-to-Worker fetch to another `workers.dev` Worker on the same account returns error 1042).
- `apps/api/wrangler.toml` — production D1 binding `utilora-production` (ID `645e29a8-a28e-4087-9f59-5c286ce5d41b`), `WEB_ORIGIN` set to the deployed website origin, migrations `0001`–`0005` applied remotely. Staging placeholders remain provisional.
- No R2 bucket, Queue, Durable Object, paid compute, admin Worker, remote MCP Worker, live ads, payments or package publication was provisioned/activated. R2-dependent API upload/job routes return honest `STORAGE_NOT_CONFIGURED`.
- Phase 3 deployment sizes: website Worker **18,014.30 KiB raw / 3,901.37 KiB gzip** plus 279 static assets (18 MB including PDF.js 3.6 MB and OCR 8.4 MB assets); API Worker **7,266.03 KiB raw / 1,524.02 KiB gzip** (startup 71 ms). No D1 migrations were added in Phase 3; existing production D1 migrations 0001–0005 remain applied.

## Redeploy

```sh
# API (after migrations/changes)
pnpm --filter @utilora/api exec wrangler d1 migrations apply utilora-production --env production --remote
pnpm --filter @utilora/api exec wrangler deploy --env production

# Website
cd apps/web
NEXT_PUBLIC_SITE_URL=https://utilora-web-production.thufailahamed627.workers.dev \
NEXT_PUBLIC_API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
UTILORA_API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
  pnpm build:worker
pnpm exec opennextjs-cloudflare deploy --env production

# Live verification
BASE_URL=https://utilora-web-production.thufailahamed627.workers.dev \
API_URL=https://utilora-api-production.thufailahamed627.workers.dev \
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node scripts/verify-live.mjs
```

Custom domain attachment requires a Cloudflare zone for the domain (currently no `utilora.com` zone in the account) and explicit approval. Staging deployment workflow remains manual/gated and requires real staging resource IDs/secrets. Provision additional resources (D1/R2/queues/isolated compute) only when authorized; never commit credentials or raw tokens.
