# Typescript Sdk

Import `UtiloraClient` from `@utilora/sdk-typescript`. Construct with API URL and optional API key. Methods `tools`, `search`, `describe`, `execute`, `status`, and `usage` call API endpoints. Use `executeTyped` with known registry IDs for inferred argument and output types. Execution supports caller AbortSignal and configured timeout; writes are not automatically retried because idempotency is pending. `UtiloraError` provides HTTP status and code. Distribution and generated per-tool types are pending.
