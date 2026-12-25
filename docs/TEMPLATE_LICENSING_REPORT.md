# Template licensing report (Phase 15.1)

Reviewed on **2026-12-24** from the repository's collected evidence. This report describes engineering/licensing checks performed on the acquired files; it is not a substitute for jurisdiction-specific legal advice. No files were copied from platforms whose terms prohibit template redistribution or competing template libraries.

## License policy enforced by the pipeline

Allowed for the automatic publication gate: **CC0-1.0, CC-BY-4.0, CC-BY-3.0, MIT, MIT-0, Apache-2.0, BSD-2-Clause, BSD-3-Clause, Unlicense, ISC**. Share-alike licenses (CC-BY-SA-3.0/4.0) require individual review and are quarantined by the automatic gate; GPL/LGPL/AGPL/MPL/proprietary/non-commercial or ambiguous “BSD”/missing licenses are rejected or quarantined. Compound `MIT AND MIT-0` package declarations are treated as MIT (the stricter attribution term) with both notices retained in the evidence.

| License ID       | Label                                       | Commercial | Modification | Redistribution | Attribution | Pipeline treatment |
| ---------------- | ------------------------------------------- | ---------- | ------------ | -------------- | ----------- | ------------------ |
| CC0-1.0          | CC0 1.0 Universal                           | yes        | yes          | yes            | optional    | auto gate eligible |
| CC-BY-4.0        | Creative Commons Attribution 4.0            | yes        | yes          | yes            | required    | auto gate eligible |
| CC-BY-3.0        | Creative Commons Attribution 3.0            | yes        | yes          | yes            | required    | auto gate eligible |
| CC-BY-SA-4.0     | Creative Commons Attribution-ShareAlike 4.0 | yes        | yes          | yes            | required    | manual/none        |
| CC-BY-SA-3.0     | Creative Commons Attribution-ShareAlike 3.0 | yes        | yes          | yes            | required    | manual/none        |
| MIT              | MIT License                                 | yes        | yes          | yes            | required    | auto gate eligible |
| MIT-0            | MIT No Attribution                          | yes        | yes          | yes            | optional    | auto gate eligible |
| Apache-2.0       | Apache License 2.0                          | yes        | yes          | yes            | required    | auto gate eligible |
| BSD-2-Clause     | BSD 2-Clause                                | yes        | yes          | yes            | required    | auto gate eligible |
| BSD-3-Clause     | BSD 3-Clause                                | yes        | yes          | yes            | required    | auto gate eligible |
| Unlicense        | The Unlicense                               | yes        | yes          | yes            | optional    | auto gate eligible |
| ISC              | ISC License                                 | yes        | yes          | yes            | required    | auto gate eligible |
| Utilora-Original | Utilora original template                   | yes        | yes          | yes            | optional    | auto gate eligible |
| NOASSERTION      | Unidentified license                        | no         | no           | no             | optional    | manual/none        |
| PROPRIETARY      | Proprietary / all rights reserved           | no         | no           | no             | optional    | manual/none        |
| UNKNOWN          | Unknown or unsupported license              | no         | no           | no             | optional    | manual/none        |

## What was verified per template

Each imported/published template records: original source URL, original file URL, original author, author evidence, exact license identifier and URL, the source field and value observed (for example the LibreOffice release license cell or `typst.toml license`), verification date, embedded license notices found inside the file, detected conflicts, required attribution text, conversion limitations, source SHA-256, stored original source path and generated preview. The pipeline never assumes the repository's software license automatically covers template contents or embedded images/fonts.

## Batch 1 outcomes

- **Published imported templates:** 90
- **Original Utilora templates:** 0 published
- **Total published:** 90
- **Quarantined templates:** 136
- **License-conflict candidates:** 52 (52 candidates)
- **Missing verifiable author:** 84
- **Duplicate candidates removed:** 2
- **Conversion failures:** 40 (includes macro/script-bearing files that were rejected as unsafe as well as malformed or oversized packages)

### Published imported license mix

- **CC-BY-4.0**: 58
- **MIT**: 12
- **MIT-0**: 9
- **CC0-1.0**: 7
- **Unlicense**: 3
- **Apache-2.0**: 1

### Quarantine reasons

- **84×** Original author could not be verified
- **41×** Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.
- **6×** Source page license conflicts with embedded license notice
- **4×** Source page CC-BY vs embedded CC0 credit
- **1×** Source metadata declares Creative Commons Attribution 4.0, but the file contains embedded metadata: CC BY-SA notice — "meta.xml me

Quarantine is not deletion: records remain in the collection manifest and admin dashboard with their evidence and explicit lifecycle state, excluded from the public site. A rights-holder or operator can move a quarantined record to license review or takedown.

### Representative license conflicts (quarantined)

| Template                                                              | Candidate ID                                                   | Source                                                                                           | Source-page license | Conflict detected                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personal Budget                                                       | `cand-lo-personal-budget`                                      | https://extensions.libreoffice.org/en/extensions/show/personal-budget-template                   | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file references embedded metadata: CC0 notice — "meta.xml dc:description: This template was created by Ron Faile and is licensed under the Creative Commons (CC0) license. 13 Dec 2016". |
| Curriculum Vitae (Resume, CV) filets turquoise                        | `cand-lo-curriculum-vitae-resume-cv-filets-turquoise`          | https://extensions.libreoffice.org/en/extensions/show/4042                                       | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.                                                                                                                                                              |
| Basic Operating Budget                                                | `cand-lo-basic-operating-budget`                               | https://extensions.libreoffice.org/en/extensions/show/basic-operating-budget                     | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.                                                                                                                                                              |
| Personal Checkbook Register                                           | `cand-lo-personal-checkbook-register`                          | https://extensions.libreoffice.org/en/extensions/show/personal-checkbook-register                | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file references embedded metadata: CC0 notice — "meta.xml dc:description: This template was created by Ron Faile and is licensed under the Creative Commons (CC0) license. 13 Dec 2016". |
| Curriculum Vitae (Resume, CV) Garance et bleu horizon                 | `cand-lo-curriculum-vitae-resume-cv-garance-et-bleu-horizon`   | https://extensions.libreoffice.org/en/extensions/show/99201                                      | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.                                                                                                                                                              |
| Curriculum Vitae (Resume, CV) deux col photo traits bleus             | `cand-lo-curriculum-vitae-resume-cv-deux-col-photo-traits-ble` | https://extensions.libreoffice.org/en/extensions/show/4051                                       | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.                                                                                                                                                              |
| Elegant CV with styles                                                | `cand-lo-elegant-cv-with-styles`                               | https://extensions.libreoffice.org/en/extensions/show/510                                        | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.                                                                                                                                                              |
| CV (Resume, Curriculum Vitae) Jade                                    | `cand-lo-cv-resume-curriculum-vitae-jade`                      | https://extensions.libreoffice.org/en/extensions/show/4041                                       | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.                                                                                                                                                              |
| Curriculum Vitae (Resume, CV) simple avec un cadre pour les objectifs | `cand-lo-curriculum-vitae-resume-cv-simple-avec-un-cadre-pour` | https://extensions.libreoffice.org/en/extensions/show/4054                                       | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.                                                                                                                                                              |
| Goal-oriented budget                                                  | `cand-lo-goal-oriented-budget`                                 | https://extensions.libreoffice.org/en/extensions/show/betterbudget-goal-oriented-budget-template | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file references embedded metadata: CC0 notice — "meta.xml dc:description: This template was created by Ron Faile and is licensed under the Creative Commons (CC0) license. 13 Dec 2016". |
| Book B6                                                               | `cand-lo-book-b6`                                              | https://extensions.libreoffice.org/en/extensions/show/27342                                      | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.                                                                                                                                                              |
| Modern Curriculum Vitae (Resume, CV)                                  | `cand-lo-modern-curriculum-vitae-resume-cv`                    | https://extensions.libreoffice.org/en/extensions/show/4047                                       | CC-BY-4.0           | Source metadata declares Creative Commons Attribution 4.0, but the file contains CC-BY-SA-4.0.                                                                                                                                                              |

Examples include source pages labeled CC-BY-4.0 whose ODF metadata contained a CC BY-SA notice (`Licence CC by - sa` in embedded metadata) or a CC0 credit, as well as other conflicting embedded notices. All were quarantined rather than resolved by assumption.

## Attribution and redistribution handling

- CC-BY-4.0, MIT, ISC, Apache-2.0 and similar licenses display the original author, license link, source link and attribution text on each public template detail page and in every stored `ATTRIBUTION.md`.
- CC0, MIT-0 and Unlicense templates state attribution is optional but still retain a provenance record.
- No share-alike or non-commercial template was published in this batch.
- Original source files are stored separately under `templates/acquired/<id>/source/` with attribution and evidence; runtime conversion does not fetch remote sources.
- No third-party font binaries were redistributed. Imported templates map to the three system fonts supported by the editor (Arial, Georgia, Courier New); any original font is named only in conversion notes. Embedded images are converted locally to bounded PNG data URLs within editor limits.
- Several LibreOffice templates contained embedded Basic macros or `office:event-listeners` / StarBasic references; these were rejected as unsafe, never executed.

## Takedown and unresolved issues

The admin API records audited takedowns, deletes configured R2 objects, and reports that the static website must be rebuilt. The repository script `scripts/template-acquisition/takedown.mjs <design-id> "<reason>"` removes a published imported template from generated registry/output files and records the reason. Remaining legal caveats: individual source pages can change terms; embedded third-party brands/photos in older office templates may need a rights-holder takedown if identified; this is not a legal opinion and no lawyer reviewed the collection. Share-alike, GPL and non-commercial sources remain excluded pending deliberate review.
