# Tech: data sources and imports

The build refuses a record from a source that is not listed in `packages/tech-engine/sources.ts`.

| Source            | Used for                                                       | Licence                                                      | Products with a value from it |
| ----------------- | -------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------: |
| BuildCores OpenDB | PC parts, monitors, keyboards, mice, headphones                | ODC-By 1.0, pinned to the last commit the owner names ODC-By |                        32,876 |
| ENERGY STAR       | Laptops, desktops, displays, TVs, printers, servers, UPS, EV   | US Government data                                           |                         9,053 |
| Lensfun           | Lenses, camera mounts, crop factors                            | CC BY-SA 3.0                                                 |                         2,213 |
| Wikidata          | Dates, sizes, weights, generations                             | CC0                                                          |                           837 |
| LineageOS wiki    | Phones, tablets, watches                                       | CC BY-SA 3.0                                                 |                           744 |
| Blender Open Data | CPU and GPU rendering medians, from 43,591 runs                | CC0                                                          |     476 CPU and 231 GPU chips |
| Hugging Face      | Facts of 604 AI models                                         | Facts from public model cards                                |                             - |
| Wikimedia Commons | 673 product photos and 181 example photos, credited one by one | CC0, CC BY, CC BY-SA                                         |                           673 |

`name` and `derived` are not outside sources. They mark a value read from the product's full name or calculated from other values.

## Not used, and why

GSMArena, RTINGS, TechPowerUp, Notebookcheck, PCPartPicker, Geekbench and PassMark do not allow copying their databases without an agreement. Later releases of BuildCores OpenDB are non-commercial. Shop prices need an agreement with each shop.

## Licence duties

- CC BY-SA 3.0 (Lensfun, LineageOS) asks that adapted data stays under the same licence. A lawyer should confirm how this affects the merged records before launch.
- Every product page names the source of each value. Every product photo names its author and licence, and `/tech/about/photos` credits every example photo. Keep both. An example photo always carries a label, because it shows another product.

## Repeat the import

Choose a folder outside the repository for the downloads.

```bash
node scripts/tech/collect.mjs /path/to/cache
```

```bash
node --experimental-strip-types scripts/tech/build.mjs /path/to/cache
```

```bash
node --experimental-strip-types scripts/tech/builds.mjs
```

The Blender archive is 1.9 GB unpacked. Download it by hand and summarise it with `scripts/tech/blender.py`. `scripts/tech/photos.mjs` converts the photos. `scripts/tech/examples.mjs` adds the hand-checked photos in `scripts/tech/photo-picks.json`: photos of the very product, and example photos for products without one. Run it after `build.mjs` too. Always run `builds.mjs` after `build.mjs`, because the build clears its output.

Run `node_modules/.bin/vitest run tests/tech.test.ts` before you publish the new files.

## Prices

The admin page `/tech` imports CSV, JSON or flat XML. The columns are `product`, `country`, `currency`, `price` and `url`, and optionally `shipping`, `condition`, `stock`, `coupon` and `hours`. A shop needs a recorded permission first. An offer disappears after its hours.
