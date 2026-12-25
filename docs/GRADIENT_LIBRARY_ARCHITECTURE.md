# Gradient library architecture

## Data

`scripts/gradients/import.ts` (licensed sources) and `scripts/gradients/studio.ts` (Utilora originals) write everything. Nothing is hand edited.

- `packages/tool-registry/gradients/catalog.json`: published designs.
- `packages/tool-registry/gradients/report.json`: sources, rejections, duplicates.
- `apps/web/public/gradients/`: client index, licence texts, previews and the studio originals. Raster originals of other projects are linked through jsDelivr at a fixed commit.

`gradients/index.ts` is platform-neutral (types, CSS safety, SVG markup, colour distance, search, similarity). `gradients/server.ts` adds bounded retrieval for API and MCP.

## Rendering

A CSS design is wrapped in an SVG `foreignObject` and shown as an `<img>`, so the browser's CSS engine draws the source definition with no script access. PNG export draws the same SVG to a canvas at the chosen size. Raster designs use the original PNG and are never enlarged.

Layer blur is scaled from a 400px reference width. Aura designs use the compositing of that project's gallery cards.

## Studio originals

`gradients/studio.ts` holds one WebGL fragment shader for each of 12 families and 12 palettes per family, blended in OKLab: 144 designs. The files (2400×1500 WebP) and previews (800×500) are rendered from it in headless Chrome. The website loads the same module on demand for motion (`components/gradients/live.tsx`) and for exports, so other sizes are redrawn, not enlarged. Without WebGL the still file is used. Motion stops off screen and is not started for reduced motion.

No artwork, code or palette was taken from grainient.supply; it stays an external link.

## Surfaces

- Web: `/gradients`, `/gradients/[id]`, `/gradients/collections/[slug]`, `/gradients/sources`.
- Editor: "Gradient background" in the template editor adds a PNG layer, at most 900px on the long edge, with the credit in the layer label.
- API: `GET /api/v1/gradients` and `/api/v1/gradients/:id`.
- MCP (local and remote): `search_gradients`, `get_gradient`.
- Admin: `/gradients`, a read-only view of the last import.

Favorites, collection, recents and usage ranking stay in local storage.

## Infrastructure choice

Data ships in the Worker bundle and static assets. D1, R2, Queues and KV are not used: the catalog is small, changes only on import, and no paid resource was authorised. Revisit R2 when raster originals approach the static asset limits.

## Not built

JPEG, AVIF, TIFF, PSD, Figma, Sketch, GIMP, Adobe, GLSL, video and GIF assets; video export of studio motion; admin approval queues, download analytics and a takedown form; hand-off into the image, poster and thumbnail tools; upload-based visual search; use-case tags; SDK and CLI commands.
