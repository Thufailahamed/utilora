# Developer Engine

`packages/text-engine/developer/` is the shared implementation.

| Module          | Responsibility                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| `types.ts`      | Capability, field, input, output, table, tree and preview contracts                                        |
| `core.ts`       | Bounded input helpers, safe JSON, YAML, bounded XML (XXE-safe), CSV, tree building and secret warnings     |
| `structured.ts` | JSON/YAML/XML/TypeScript/CSV/JSONPath/schema transformations                                               |
| `code.ts`       | Prettier-backed formatters, conservative minifiers, syntax highlighting                                    |
| `encoding.ts`   | Base64/32/58/85, URL, entities, Unicode, hex, binary, quoted-printable, Punycode, data URI, JWT inspection |
| `crypto.ts`     | Noble hashes/HMAC and WebCrypto AES-GCM, RSA-OAEP, ECDSA, secure tokens                                    |
| `web.ts`        | CSS generators, color conversion, WCAG contrast, sandboxed viewport preview                                |
| `api.ts`        | Restricted HTTP, header inspection, cURL generation/import, IP/CIDR math, DNS, WebSocket helper            |
| `database.ts`   | SQL builders/generators, schema visualization, CSV tools, XML schema subset                                |
| `debugging.ts`  | Bounded regex, diff, line count, stack traces, cron, SemVer and constraints                                |
| `devops.ts`     | Docker/Compose/Kubernetes/Git/env/gitignore/Actions/OpenAPI/TOML helpers                                   |
| `catalog.ts`    | The canonical 120-entry catalog and group definitions                                                      |

All capability examples execute in Node. Heavy or specialized libraries are imported lazily inside execution (`prettier`, `yaml`, `ajv`, `diff`, Noble modules). The engine is platform-neutral and does not import React or the registry.
