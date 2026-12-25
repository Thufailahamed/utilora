# Api Architecture

Hono provides health, status, categories, tools, search, execution, execution metadata, usage, configuration, flags, generated OpenAPI, feedback and operator endpoints. D1 is required for authorized endpoints. Request bodies are limited to 4 MB; errors omit private payloads. Synchronous requests reserve quota/credits before execution. Async jobs and cancellation endpoints remain unexposed until processing is implemented.
