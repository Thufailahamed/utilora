# PDF Encryption and Unlocking (Phase 3)

## Protect PDF (`protectPdf` / `pdf_protect`)

Implemented with `@cantoo/pdf-lib` 2.11.1 (MIT) standard security handler.

- **Algorithms:** `AES-256` (default, ISO 32000-2 revision 6) and `AES-128`; RC4 is not offered in the UI/tool (library RC4 requires explicit weak-crypto opt-in and is never used).
- **Passwords:** user password (to open), owner password (full access). At least one is required; both limited to 128 chars; equal user/owner passwords rejected. If only a user password is supplied, the engine derives a random owner password from `crypto.getRandomValues` so owner access cannot be trivially obtained; the user is warned the owner password cannot be recovered.
- **Permissions:** printing (`highResolution` / `lowResolution` / `none`), copying, modifying, annotating, form filling, accessibility extraction, document assembly. Mapped to `@cantoo/pdf-lib` `permissions`.
- Saves with `useObjectStreams: false` and verifies the output contains the `/Encrypt` marker; throws `ENCRYPTION_FAILED` otherwise.
- Output summary includes algorithm, permission flags, hasUserPassword/hasOwnerPassword booleans (never the passwords) and warning that permissions are advisory in some readers.
- Never logs, stores, URLs or analytics-captures passwords; UI password inputs use `type=password`, `autocomplete="new-password"` and are excluded from result saving/transfer payloads (file output only).

### Independent verification

- Engine test writes generated AES-256 encrypted PDF and runs Poppler `pdfinfo -upw user-secret` → `Encrypted: yes`, `Pages: 1`; `pdfinfo -upw wrong` fails with non-zero exit.
- Unlock test reloads via `@cantoo/pdf-lib` with correct password and validates extracted text.
- Wrong password fails with `INVALID_PASSWORD`; empty password fails with `PASSWORD_REQUIRED`.

## Unlock PDF (`unlockPdf` / `pdf_unlock`)

- Requires a **non-empty authorized password**; never cracks, brute-forces or bypasses passwords.
- Loads the encrypted PDF with the supplied password; `@cantoo/pdf-lib` decrypts in memory; saving produces a fresh unencrypted document (object streams enabled). Verifies the result no longer contains an encryption marker; throws `UNLOCK_FAILED` if still encrypted.
- Non-encrypted PDFs with a supplied password are re-saved unchanged with `wasProtected: false` (allowed; no security claim).
- Wrong passwords throw `INVALID_PASSWORD` with a clear message.
- Input policy for `pdf_unlock` (and `pdf_repair`) skips the strict EOF/structure front-end check so encrypted/damaged files can reach the engine; the encryption handler and parser validate them.
- UI: password field sensitive, warning that output is unprotected; result PDF preview/download. Password never persisted.

## Tests

- `tests/phase3-pdf-engine.test.ts` covers missing passwords, equal password rejection, AES-256 and AES-128 generation, marker/size checks, encrypted inspector status, unlock empty/wrong/correct password, extracted text after unlock, Poppler independent check.
- `tests/phase3-workflows.test.ts` secure preparation workflow ends with AES-256 protected output that fails plain validation and unlocks with user password after redaction/metadata stripping.
- `tests/phase3-cli.test.ts` not covering encryption; generic CLI `tools execute pdf_protect` works with JSON input (passwords in stdin only).
- E2E does not automate password form entry for protect/unlock (pages included in responsive/axe sweep; unit validation covers behavior).

## Limitations and caveats

- PDF permission flags are advisory and enforced inconsistently by third-party readers; encryption protects content when passwords are strong.
- The engine cannot recover owner/user passwords; no backdoor is implemented.
- Only standard security handler PDFs supported by `@cantoo/pdf-lib`; unsupported handlers fail with a clear error.
- Browser/Node/Worker-compatible pure JS/WebCrypto; passwords should never be included in API logs or shared JSON examples in production.
