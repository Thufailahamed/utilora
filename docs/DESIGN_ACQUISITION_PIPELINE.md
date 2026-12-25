# Design library: acquisition pipeline

```bash
node --experimental-strip-types scripts/design/vectors.ts
node --experimental-strip-types scripts/design/vectors-extra.ts
node --experimental-strip-types scripts/design/patterns.ts
node --experimental-strip-types scripts/design/mockups.ts
node --experimental-strip-types scripts/design/fonts.ts
node --experimental-strip-types scripts/design/images.ts polyhaven   # one run per source
node --experimental-strip-types scripts/design/finish.ts
node --experimental-strip-types scripts/design/docs.ts
```

- **Resuming.** Each image has a state file in `node_modules/.cache/design/items`. A stopped run continues where it ended. Network failures are tried again on the next run.
- **Hosting.** A picture is linked when its publisher allows that. Its small preview is kept only in `node_modules/.cache/design/thumbs`, for duplicate checks and review sheets.
- **Politeness.** Requests are limited for each source, retried with pauses and follow `Retry-After`. A refusal (401, 403) is final and is never worked around.
- **Validation.** SVG goes through an allowlist that refuses scripts, event handlers, external links, embedded HTML and entities. Fonts must have a valid signature and are re-saved with fontTools. Hosted pictures are decoded and re-encoded. Linked pictures are checked at import and come unchanged from the publisher.
- **Duplicates.** Vectors are compared by their normalised paths, pictures by a perceptual hash with a colour check.
- **Colours.** Palettes are measured from the picture.
- **Publication.** `finish.ts` stops on a record without an accepted licence, author or source link.
- **Pruning.** `finish.ts --prune` removes previews without a record. Never use it while an importer is running, because that importer has not recorded its files yet.

Downloaded code is never executed.
