# Community templates

`/templates` lists 1,043 templates written by other authors, next to the 90 imported designs that open in the Utilora editor and 1,055 official forms. None of the 1,043 were authored for Utilora. Imported 2026-12-25.

| Source                                                                                   | Templates | License evidence                                              |
| ---------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------- |
| [Typst Universe](https://typst.app/universe)                                             | 822       | SPDX `license` field of each package in the registry index    |
| [draw.io templates](https://github.com/jgraph/drawio/tree/dev/src/main/webapp/templates) | 149       | CC BY 4.0 `LICENSE` in the templates folder, pinned by commit |
| [HTML5 UP](https://html5up.net/license)                                                  | 44        | CC BY 3.0, stated for all site templates                      |
| [Start Bootstrap](https://github.com/StartBootstrap)                                     | 28        | MIT, from the license GitHub reports for each repository      |

## What is stored

- `packages/tool-registry/community-templates.json`: title, author, license, category and source reference. Generated; do not edit.
- `apps/web/public/templates-previews/community/*.webp`: resized previews (26 MB). Website and diagram previews are rendered from the original in Chrome.
- Template files are not copied. Open and Download go to the original publisher, so a template that its author removes will stop working here.

## Import rules

- Only permissive licenses are accepted (`PERMISSIVE` in the import script). GPL, LGPL, AGPL, MPL, EUPL and ShareAlike packages are skipped.
- A named author is required. Email addresses and profile links in author fields are dropped.
- Blank previews, identical previews, games, and packages that already have an editable Utilora version are skipped.
- `EXCLUDED` lists previews that show third-party characters.
- Many Typst templates follow a university's or publisher's format. Listing one does not mean that institution endorses it.
- MJML email templates were reviewed and left out because the repository states no license.

## Update

```bash
node scripts/template-acquisition/import-community.mjs
```

It needs Google Chrome (or `UTILORA_CHROME_PATH`). Downloads are cached in the system temp folder; delete `utilora-community-templates` there to fetch current versions. Then update the counts above and run `tests/templates.test.ts` and `playwright.templates.config.ts`.
