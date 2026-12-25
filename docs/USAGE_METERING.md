# Usage Metering

Each remote execution inserts a reservation with account, tool, day/month/minute bucket and identifier. SQLite triggers enforce account-level count limits atomically. The execution table records safe status and duration. Usage endpoint returns daily counts. Idempotency and expired-reservation recovery are implemented. Input/output sizes, interface separation and detailed resource costs remain pending.
