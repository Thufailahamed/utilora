# Folder Studio

`/folders` offers original 3D folder icons. Each has a page at `/folders/<id>` where people shift the colour, add a symbol, initials or a logo, and download ICNS, ICO or PNG. Several can be selected and downloaded as one ZIP. Everything runs in the browser; logos are never uploaded.

## Artwork

All icons are original. `scripts/art/render-folders.py` models, shades and renders each one in Blender from code, using one shared folder shape. No third-party artwork, textures, logos or characters are used. Keep it that way: name and draw subjects generically, and never trace another icon set.

- `render-folders.py` holds the shared helpers and the 102 hand-listed icons (`packages/tool-registry/folders/classics.ts`; `art` is the design id).
- `folders_more.py` holds the larger families: objects, animals, scenes, patterns and materials. Each object comes in five finishes (toy, pop, golden, carved, neon); animals, patterns and materials come in several colourways. They are listed in the generated `packages/tool-registry/folders/library.ts`. When counting, treat versions of one subject as one design.
- `folders_unique_a.py`, `folders_unique_b.py` and `folders_unique_c.py` hold 296 one-off designs, where the whole folder becomes the subject. Each has its own material, composition and palette, and no colour versions. Prefer adding these over adding more versions.
- Served files: `apps/web/public/folders/icons` (1024 px) and `thumbs` (400 px).

## Adding a family

1. Add an `@obj`, `pal`, `@scene`, `@pat` or `@stuff` entry to `folders_more.py`, or an `@one` or `@pal1` entry to a `folders_unique_*.py` file.
2. Write the catalog: `blender -b -P scripts/art/render-folders.py -- <out> catalog`.
3. Render what is missing with `--samples 28`, then run `node --experimental-strip-types scripts/art/folder-library.mjs <out>`. It measures colour tags from the renders.
4. Continue from step 4 below.

## Adding a hand-listed folder

1. Add a `@design("collection-name")` function to `render-folders.py`.
2. Add its entry to `CLASSICS`.
3. Render: `blender -b -P scripts/art/render-folders.py -- <out> --samples 80 collection-name`. Without ids it renders every design missing from `<out>`; `PART=0/2` and `PART=1/2` split that over two processes.
4. Run `node --experimental-strip-types scripts/art/finish-folders.mjs <out>`. It only rewrites icons older than their render, and adds the glow to neon icons.
5. Regenerate the page inventory.

## Code

- `apps/web/lib/folder-art.ts`: recolouring, emblems, export and ZIP.
- `packages/file-core/icon-containers.ts`: ICNS and ICO writers.
- `apps/web/components/folders`: hero, gallery, studio and instructions. The gallery shows one card per design (`folderDesigns`) with a versions label; the folder page lists the other versions.

## Tests

`tests/folders.test.ts` and `e2e/folders.spec.ts` (`playwright.folders.config.ts`, needs a web build).
