# File Renaming

Renaming tools produce a validated **plan**. `bulk_file_renamer` can also emit a
ZIP of renamed copies. No tool modifies files on disk.

## Transformations (bulk renamer)

Applied in this order unless a template is provided:

1. Find/replace (literal).
2. Whitespace replacement (`keep`, `-`, `_`, space).
3. Case conversion (lower, upper, title, sentence, snake, kebab, camel, pascal).
4. Prefix and suffix.
5. Optional sequential numbering (`start`, `padding`) before the extension.

A template supports `{name}` (stem), `{ext}` (without dot) and `{index}`
(padded). When a template is set it replaces steps 1–5.

Other tools isolate one transformation: filename cleaning, case conversion,
and extension renaming. `file_extension_renamer` warns that renaming an
extension does not convert the content.

## Validation

Every proposed name is checked against:

- empty names and names that start or end with a dot or space;
- invalid cross-platform characters `< > : " / \ | ? *` and control characters;
- reserved Windows device names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`…);
- length over 255 characters;
- **case-insensitive collisions** with another proposed name in the same run.

Each entry gets a status (`ok`, `unchanged`, `conflict`, `invalid`, `too-long`)
and issue messages. The plan reports changed, conflict and invalid counts.

## Output

The bulk renamer can package renamed copies into a ZIP using the archive
engine (original bytes untouched, new entry names). The other tools return the
plan only. Applying names to a real filesystem is deliberately out of scope for
the browser; a CLI or MCP implementation would need explicit permissions and
overwrite protection.
