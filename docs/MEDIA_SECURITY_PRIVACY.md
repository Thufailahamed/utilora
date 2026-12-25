# Media Security and Privacy

Media files are often private (voice memos, family videos, client footage). Utilora treats them as sensitive by default.

## Local-first guarantees

- The browser workspace processes files locally; nothing is uploaded.
- Object URLs are revoked when a file is replaced or the page unmounts.
- The workspace never logs filenames, media contents or metadata to analytics.
- No microphone, camera or file access happens without an explicit user action.

## Validation

- File bytes are validated by magic bytes and container parsing (`inspectMedia`), never by extension alone.
- WAV, GIF and subtitle parsers bound their reads to buffer lengths and declared limits.
- Duration, channels, sample rate, rows, cues and frame counts are capped.
- Malformed files produce readable errors, not partial output.
- Subtitle text is never rendered as HTML; the workspace uses escaped text and a textarea.

## Explicit non-goals

- No DRM circumvention.
- No downloading from streaming platforms.
- No hidden transcription or uploading of recordings.

## Remote API and MCP

When a user explicitly calls the REST API or remote MCP, the existing API-key authentication, scopes, quotas, rate limits and idempotency apply. Execution metrics are payload-free: no filenames, media bytes, transcripts or private metadata are logged. File storage requires an authorized scoped key and a configured R2 binding.

## Permissions

Browser notifications and microphone access (future recorder) are requested only from a user click and can be denied without breaking the rest of the page.

## Verification

- Unit tests reject malformed WAV/GIF/subtitle input.
- Playwright checks that the workspace previews, exports and deletes files without leaving stale URLs.
- No secret, media byte or filename is written to logs in the engine or runtime.
