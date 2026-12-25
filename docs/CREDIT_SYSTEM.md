# Credit System

Development accounts have configured credit balances and quotas. A reservation consumes one credit through a trigger; failed execution settlement refunds that credit. Failed attempts continue counting toward request quotas. Tenant-bound idempotency prevents duplicate reservations. A cron refunds expired pending reservations. Pricing, purchases and full ledger revisions remain pending.
