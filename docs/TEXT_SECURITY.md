# Text Security

All text is treated as sensitive and potentially hostile.

## Threats and mitigations

| Threat                            | Where                            | Mitigation                                                                                                                                                        |
| --------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| XSS through Markdown/HTML         | Markdown preview, HTML→Markdown  | Raw HTML escaped before rendering; output built from fixed tags; no `dangerouslySetInnerHTML` of user input (only of the already-sanitized renderer output)       |
| Unsafe URLs                       | Links and images                 | Scheme allowlist (`http`, `https`, `mailto`, `tel`, relative); blocked URLs reported; `rel="noopener noreferrer nofollow"`; remote images opt-in with no-referrer |
| ReDoS                             | Regex replace                    | Heuristic ReDoS screen, 200-char pattern cap, 50,000-char input cap, 10,000 replacement cap, output cap; worker execution in the web app                          |
| Resource exhaustion               | Large text, repetition, chunking | 250,000-character input limit, repetition and split caps, bounded diff/LCS cells, bounded extraction matches                                                      |
| Prototype pollution               | JSON tools                       | Existing `parseJsonSafe` rejects `__proto__`, `constructor` and `prototype` keys                                                                                  |
| XML entities / XXE                | DOCX/XLSX parsing                | Strict bounded XML parser rejects DOCTYPE/ENTITY; no external resolution; no network                                                                              |
| Malicious archives                | ZIP/TAR extractors               | Path traversal, absolute paths, symlinks, bombs, entry counts and ratios validated before extraction                                                              |
| Spreadsheet formula injection     | XLSX export                      | Text cells are written as literal strings (`inlineStr`), never as formulas                                                                                        |
| Macro execution                   | DOCX/XLSX readers                | Macro parts are detected, reported and ignored; never executed                                                                                                    |
| Spear-phishing via extracted data | Extraction tools                 | Output explicitly labelled candidates, not verified contacts                                                                                                      |

## Privacy

- No text, extracted email address, phone number, filename, document content
  or checksum is logged or sent to analytics.
- Engines perform no network requests.
- Work runs locally; the API/MCP receives data only when a user deliberately
  calls those interfaces.
- The temporary file store is owner-scoped and expires entries; files can be
  cleared in Settings.
- No user content is used for marketing or model training.

## Residual risks

- JavaScript cannot pre-empt a pathological regex mid-execution; the caps and
  worker isolation are the boundary.
- Markdown rendering is a custom implementation; the escaping-first design is
  tested against script tags and unsafe URLs but has not been fuzzed
  exhaustively.
- Unicode homograph/spoofing detection is not implemented.
- Clipboard content is untrusted input like any other text.
