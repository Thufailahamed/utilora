# Gradient acquisition pipeline

```bash
node --experimental-strip-types scripts/gradients/import.ts
```

```bash
node --experimental-strip-types scripts/gradients/docs.ts
```

To render only the Utilora Studio originals (about 40 seconds, no network):

```bash
node --experimental-strip-types scripts/gradients/studio.ts
```

The importer runs it at the end, because an import replaces the whole catalog. To add a design, add a palette or a family in `packages/tool-registry/gradients/studio.ts` and rerun it.

1. Sources are listed in `scripts/gradients/sources.json` with a pinned commit. Discovery of new sources is manual.
2. The licence policy from `packages/template-acquisition/licenses.ts` must allow automatic redistribution, and the repository's MIT text must still be present.
3. Clones are cached in `node_modules/.cache/gradients` and reused (resumable, three retries). Tailwind 3.4.17 is fetched from npm for Hypercolor's palette.
4. Definitions are read as data: JSON, CSS text or TypeScript AST literals. No downloaded code runs. Symlinks and oversized files are refused.
5. Validation: CSS allowlist, browser `CSS.supports`, PNG signature and dimensions.
6. Each design is rendered in Chrome; flat renders are rejected and near-identical renders of one type are merged.
7. Colours and categories are derived from the render.
8. Each run appends to `scripts/gradients/history.json`.

To reject or take down a design, add `"id": "reason"` under `rejected` in `scripts/gradients/review.json`, rerun, and redeploy. To add a source, add it to `sources.json`, write an adapter, and update `sources.json` with the commit it printed in the report.

Colour ramps (`scripts/gradients/ramps.ts`) are read from cpt, SVG, Photoshop gradient, lookup table and hex files. Stepped palettes are refused, because they are not gradients. Extra stops are removed only when the colour stays within 2 of 255.

Publication is automatic for approved sources. There is no per-design human approval step.
