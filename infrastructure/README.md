# Infrastructure

Cloudflare Worker configurations use a placeholder database UUID. Create independent staging and production databases and replace the IDs before deploying. Never use the same D1 database across environments. The remote MCP Worker forwards authorized calls to the API Worker. Bind the configured API URL to an HTTPS origin in staging/production. Configure an identity provider before exposing administration; the current registry inspection uses an operator token for development only.

R2, KV, queues, Durable Objects and Workflows are deferred until a workload needs them. The current tools are bounded and run synchronously. No resources have been provisioned.

## Phase 15.1 template acquisition bindings

- D1 migration `apps/api/migrations/0007_template_acquisition.sql` adds source registry, candidate metadata, import jobs, license/audit events and source-check tables. `infrastructure/d1/template-acquisition-seed.sql` is a generated seed for reviewed local/staging use; review before applying and never run blindly against production.
- `apps/api/wrangler.toml` declares optional placeholder bindings: R2 bucket `TEMPLATE_FILES` (`utilora-template-files`) and Queue `TEMPLATE_IMPORT_QUEUE` (`utilora-template-import`). **No bucket, queue, paid plan or deployment has been provisioned.** The API/runtime returns `STORAGE_NOT_CONFIGURED` when R2 is absent and records queue jobs in D1 when the queue binding is absent.
- Heavy Office/PDF/Typst conversion runs in the isolated local pipeline (`scripts/template-acquisition/`), never in a Worker. The Queue consumer only orchestrates import-job state for the local runner and performs single bounded GET source-health checks. Cron triggers enqueue daily checks for approved sources when the queue binding exists.
