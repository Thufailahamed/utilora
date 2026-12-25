# Design library: licensing report

This is an engineering record, not legal advice.

## Rule

A file is published only when its source states one of these licences for that file or set: CC0, public domain, NASA media guidelines, CC BY 2.0 to 4.0, MIT, ISC, Apache 2.0, BSD 3-Clause, SIL Open Font License 1.1 or Ubuntu Font Licence 1.0. Each record keeps the author, source link, licence and import version. The importer refuses anything else, and `finish.ts` checks it again.

## Decisions that need attention

- **Fonts with a Reserved Font Name** are previewed with their complete character set. Making a subset would be a modified version that may not use the name. Downloads link to the unmodified files.
- **Brand icons.** Logo sets are marked as trademarks. The drawing licence does not give permission to use a brand.
- **Historic textiles and paintings** come from the Cleveland Museum of Art and are marked CC0 by the museum. Textiles are photographs, so they are not described as seamless.
- **NASA pictures** are filtered for third-party credits. NASA's name and insignia have separate rules, and a picture must not suggest endorsement.
- **Wikimedia Commons** files use the licence of each file. Share-alike files, files with a restriction notice and files without an author are refused.
- **Poly Haven** files are CC0. Pages name Poly Haven as the source, as its API terms ask.
- **Licence statements can be wrong.** The importer trusts the source's own statement. Nobody has reviewed every file by hand.

## Effects

Utilora wrote 99 effects, 22 of them UI components, and publishes them under the MIT licence. Another 496
are shaders from GL Transitions. Each states its author and the MIT licence in its
own header, and copies keep both. Five shaders were left out: they need an extra
picture or carry another licence.

The library also holds pages from eleven open-source projects. Each project states
the MIT licence in its repository. `/design/sources` lists them with the pinned
version, and every page and copy contains the licence text, the author and a link
to the original file. The React demos contain npm packages under MIT, ISC,
Apache-2.0, BSD-3-Clause, 0BSD and Unlicense terms;
`/design/effects/licenses/packages.txt` has their notices. As with other sources,
the licence is the project's own statement. Contributors may have uploaded work
that was not theirs to these projects, and that was not checked item by item.

madewithgsap.com sells its effects. It served only as a reference for the idea of
an effects gallery. No code, video, picture or text was taken from it.

ui.unlumen.com sells part of its component set. Its public list of component
names was a reference for which kinds of component to offer. The 22 components
were written from scratch. No code, picture or text was taken from it.

The 18 demo pictures are in the public domain or CC0. `/design/sources` credits them.

## Attribution

Every resource page and the editor offer a ready credit line. `/design/favorites` exports all credits for saved items. `NOTICE.txt` carries the notices that MIT, Apache, BSD and the font licences require.

## Takedown

1. Add the key (`category/id` or `category/set/name`) and a reason to `scripts/design/review.json`.
2. Run the importer for that source, then `finish.ts --prune`.
3. Redeploy the website.
