# Procedural Graphics

All visual assets are original Utilora SVG geometry generated from parameters and an optional seed. No third-party artwork, icon fonts or stock assets are embedded.

| Capability                                              | Technique                                                                                                         |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Colour palette, complementary, analogous, shades, tints | HSL hue rotation, lightness ramps, contrast checks                                                                |
| Gradient and mesh gradient                              | SVG linear/radial gradients and blurred colour blobs                                                              |
| SVG wave                                                | Layered sine polygons with seeded phase                                                                           |
| SVG blob                                                | Smooth quadratic closed path with seeded radii                                                                    |
| Geometric and background patterns                       | SVG `<pattern>` tiles (triangles, hexagons, dots, grid, diamonds, stripes, checker, diagonal, crosshatch, scales) |
| Abstract background                                     | Seeded circles, rings, rectangles or wave paths                                                                   |
| Avatar                                                  | Hash-derived identicon, initials or rings                                                                         |
| Initials logo                                           | Monogram on circle, rounded square or hexagon                                                                     |
| Icon                                                    | Twelve original line symbols in a sized tile                                                                      |

Determinism: the same settings and seed produce the same geometry. Colours are validated as hex before interpolation, and all user labels are XML-escaped. Generated markup contains no scripts, event handlers, external references or `foreignObject`, so previews are safe inside a sandboxed iframe or as an `<img>` data URI.

Exports: SVG is the engine artifact; CSS and JSON accompany relevant generators. PNG conversion happens in the browser workspace through canvas, and document visuals can be printed or exported to PDF through the shared PDF engine.
