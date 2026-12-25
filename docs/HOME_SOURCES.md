# Utilora Home: sources and licences

## Rules

- **Hosted** entries have a verified licence that allows copying, changing and
  commercial use: CC0, public domain, CC BY or CC BY-SA. Creator, source page,
  licence and evidence are stored with each record.
- **External** entries hold a title, a publisher and a link. Text, pictures and
  files are not copied.
- Licences with NC or ND terms are rejected. So are files with a personality,
  trademark or other restriction note, and files with an unclear licence.
- A publisher that refuses automated access is not used. Access blocks are not
  bypassed.
- Facts such as bedrooms or area come from the source text. They are never read
  from a photograph.
- "Inspiration" plans are historic drawings or sketches. None is a construction
  document.

## In use

| Source                                 | Used for                                                   | Licence check                               |
| -------------------------------------- | ---------------------------------------------------------- | ------------------------------------------- |
| Wikimedia Commons                      | Houses, plans, interiors, gardens, exteriors, organization | Licence fields of each file through the API |
| The Metropolitan Museum of Art         | Furniture                                                  | `isPublicDomain` on each record             |
| The Cleveland Museum of Art            | Furniture                                                  | `share_license_status = CC0` on each record |
| Poly Haven                             | 3D furniture, textures                                     | CC0 for every asset                         |
| ambientCG (through the design library) | Materials                                                  | CC0 for every asset                         |
| USDA PLANTS                            | Growing requirements                                       | Public domain; bulk characteristics file    |
| GBIF                                   | Accepted plant names and families                          | Name lookup                                 |
| ArchDaily, Dezeen                      | External links                                             | Public RSS headline and address only        |
| National Park Service, Planning Portal | External guide links                                       | Public index, title and address only        |

## Checked and not used

| Source                                                 | Reason                                                 |
| ------------------------------------------------------ | ------------------------------------------------------ |
| Library of Congress, University of Minnesota Extension | Answered 403 to the importer                           |
| Flickr through Openverse                               | Results stopped after three searches; nothing was kept |
| energy.gov, yourhome.gov.au, the live USDA site        | Not reachable at import time                           |

## Not used yet

| Source                                   | What is needed first                                          |
| ---------------------------------------- | ------------------------------------------------------------- |
| Houzz, Architectural Designs, Houseplans | Commercial catalogues: written permission                     |
| Sketchfab                                | An account token for downloads, and a licence check per model |
| OpenBuildingModels, Sweet Home 3D        | A licence check per model and author                          |

## Withdrawing an entry

Add `"<category>/<id>": "<reason>"` to `scripts/home/review.json`, run
`node --experimental-strip-types scripts/home/finish.ts --prune`, then deploy.
