# Developer Security

Developer inputs can contain source code, API keys, JWTs, private keys and production configuration.

- Local-first processing: pure tools run in the browser; network tools are restricted to browser, local MCP, CLI and SDK.
- No automatic uploads, analytics payloads or history of sensitive inputs. Downloads and copies are explicit.
- Secret-pattern warnings flag private keys, common API tokens and JWTs without echoing the secret into logs.
- XML uses a bounded parser that rejects DOCTYPE, entity declarations, stylesheet PIs and excessive depth/nodes (XXE-safe).
- JSON is sanitised against `__proto__`, `constructor` and `prototype` pollution.
- Regex patterns reject nested quantifiers and the engine caps pattern length, input and matches. JavaScript regexes are not claimed to be fully ReDoS-proof.
- CSV exports neutralise cells beginning with `=`, `+`, `-` or `@`.
- Batch/table workflows are bounded; text fields and output sizes are capped by the registry schemas.
- HTML/CSS/SVG previews use `iframe sandbox=""`; user JavaScript is never executed in the app.
- Cryptographic randomness uses `crypto.getRandomValues`; ciphers use WebCrypto or Noble, never custom algorithms.
- Private keys and passphrases are not persisted. The demo key material in `demo-keys.ts` is public test material and must never be used for anything real.
- JWT decoding is presented as inspection only, never signature verification.
