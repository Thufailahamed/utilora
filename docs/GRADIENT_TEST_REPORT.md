# Gradient test report

Run on 2026-12-24, macOS, local production build.

| Check                                                           | Result                |
| --------------------------------------------------------------- | --------------------- |
| Gradient unit tests (`tests/gradients.test.ts`)                 | Passed                |
| Playwright, Chrome desktop and phone emulation                  | 10 of 10              |
| Playwright, Firefox and WebKit desktop                          | 10 of 10              |
| Web and admin production builds                                 | Passed                |
| API dry-run bundle                                              | Built, 3,705 KiB gzip |
| Workspace boundaries                                            | Passed                |
| TypeScript, all workspaces except mobile, and mobile separately | Passed at time of run |

Browser tests cover gallery search, favorites, the fullscreen dialog, bulk CSS download, a 3840×2160 PNG, SVG and CSS downloads, the no-upscale rule for raster files, applying a gradient in the template editor, collections, sources, a 404 and axe on the gallery and one detail page. Run them with:

```bash
node_modules/.bin/playwright test -c playwright.gradients.config.ts
```

## Not passing or not run

- Full Vitest run: 1,581 passed, 3 failed, all in `tests/templates.test.ts`. That template code was being edited by separate work in the same folder during this session; a later rerun showed 1 failure.
- ESLint: one unused import in `packages/tool-registry/templates-original-extra.ts`, also from that work.
- The API bundle exceeds the 3 MiB Workers free-plan limit. The earlier local build was already about 3.6 MB gzip; the gradient data adds roughly 0.2 MB.
- `pnpm` was unavailable, so tools were run from `node_modules` directly. `format:check` was run on gradient files only.
- No physical devices, manual screen-reader pass, load test, deployed environment or real-Worker check.
- Visual quality was checked on a sample of 60 rendered designs and the first gallery screen, not design by design.

## Studio originals and gallery redesign (2026-12-24)

| Check                                                 | Result                                      |
| ----------------------------------------------------- | ------------------------------------------- |
| Playwright, Chrome desktop and phone                  | 16 of 16                                    |
| Playwright, Firefox and WebKit desktop                | 16 of 16                                    |
| Web production build                                  | Passed                                      |
| ESLint and workspace boundaries                       | Passed                                      |
| TypeScript: web, admin, API, MCP, mobile and registry | Passed                                      |
| Vitest, full run                                      | 1,586 passed, 4 failed; all 4 pass on rerun |

The browser tests now also cover a native 3840×2160 PNG from a studio design, motion, the hero artwork switcher, collection links, the style and colour filters, and axe at 375px.

Two of the four Vitest failures were 30 second timeouts (`image_upscale` and the PDF CLI test); each takes 22 to 26 seconds alone and passes with a longer limit. One was a formatter run that rewrote the generated catalog, now excluded in `.prettierignore`. One was an API template test being edited by separate work.

All 144 originals were reviewed on contact sheets before the final shader changes, and nine of the twelve families again after them. Not checked: physical devices, low-end GPUs, a manual screen-reader pass or a deployment.
