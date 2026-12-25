# Collected effects

These tools bring demos from open-source projects into the effects library. The
results are stored in the project, so a normal build does not need them. The
project names, repositories, licences and pinned commits are in
`packages/tool-registry/effects/sources.json`.

## How the demos were chosen

1. A script left out demos with known brand names or with outside files.
2. Every remaining demo ran in Chrome. Blank, still, broken and near-duplicate
   ones were left out by measurement.
3. Claude, an AI model, looked at contact sheets of the rest and left out weak
   ones, logos and known characters. It also wrote the names of many Uiverse
   items. No person has reviewed each demo or its code line by line.

The choice is stored in `data/`. To remove a demo later, add it to
`../refused.json`: `{ "<id>": "<reason>" }`.

## Steps to repeat the import

1. Clone each repository at its commit to `<clones>/<owner>_<name>`.
2. Make a folder `<kit>`, copy `kit-package.json` and `kit-package-lock.json`
   there as `package.json` and `package-lock.json`, and run
   `npm ci --ignore-scripts`.
3. In `<kit>`, make the folders `out` and `fin`. Run `vendor.mjs`, then
   `react.mjs <lib> <clones>` for each React library (files of this folder).
4. From the project: `node scripts/effects/collect/import.mjs <clones> <kit>`.
5. `node scripts/effects/collect/flashes.mjs 0 1` finds demos that flash more
   than three times in a second. It prints two numbers: the share of points, and
   the share of 75 px blocks. A high first number with a zero second one usually
   means that pictures or letters move past. Add the others to `../flashes.json`.
6. Run `build.ts` and `posters.ts --fast`.

## What changes in a demo

- Pictures are replaced with the public domain ones of this library.
- React demos are bundled. React and Motion are shared files in `vendor/`, and
  downloads contain them.
- Reduced motion is respected, small demos are enlarged, and SmoothUI's option
  panel is left out.
- The licence text, author and link to the original are written into every page.
- The demo page around the AOS animations is written for Utilora, not by AOS.
