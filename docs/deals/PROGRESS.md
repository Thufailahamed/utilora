# Utilora Deals: plan and progress

State on 25 December 2026. "Done" means built, connected to the backend and tested locally. Nothing is deployed.

| Phase | Work                                                              | State                                                                              |
| ----- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 0     | Inspect the repository, research sources, choose the architecture | Done. See [ARCHITECTURE](ARCHITECTURE.md) and [SOURCES](SOURCES.md)                |
| 1     | Tables, contracts, catalogue, roles                               | Done                                                                               |
| 2     | Adapters, pipeline, jobs, checks, end of offers                   | Done for the live sources. Feed adapters are ready but off                         |
| 3     | Public pages, search, filters, countries                          | Done                                                                               |
| 4     | Free Radar, collections, guides                                   | Done                                                                               |
| 5     | Members, saved offers, follows, alerts                            | Done. Email is off until configured                                                |
| 6     | Votes, comments, reports, submissions                             | Done                                                                               |
| 7     | Price history and product prices                                  | Done. History starts on the first day of collecting; older prices are not invented |
| 8     | Merchant area                                                     | Done. Pictures need R2                                                             |
| 9     | Affiliate management and advertising places                       | Done, and empty. No programme has approved us, and no advertising is sold          |
| 10    | Staff desk                                                        | Done on the website and in the admin application                                   |
| 11    | Search pages for engines, speed, security, tests, deployment plan | Done locally. See [TESTING](TESTING.md) and [DEPLOYMENT](DEPLOYMENT.md)            |

## Offers

The collection holds 3,350 published offers of 878 stores. 1,521 of them are free. 37 have a coupon code, and each code was printed on the page of its store.

| Source                                               | Offers |
| ---------------------------------------------------- | ------ |
| StartupPerks list, proved on provider pages          | 510    |
| itch.io sales of tools, assets, books and music      | 384    |
| itch.io game sales                                   | 363    |
| Open Textbook Library                                | 338    |
| Official pages of stores                             | 305    |
| CheapShark (PC games)                                | 305    |
| Microsoft Learn courses                              | 300    |
| itch.io free tools, assets, books and music          | 189    |
| LibriVox audiobooks                                  | 173    |
| GamerPower giveaways                                 | 107    |
| itch.io free games                                   | 105    |
| Awesome Free AI Tools list, proved on provider pages | 98     |
| Project Gutenberg                                    | 95     |
| TheStudentRepo list, proved on provider pages        | 63     |
| Standard Ebooks                                      | 15     |

The collection is strong in games, books, courses and software. It now has some offers for household goods (39), food (16), travel (16), clothing (15), electronics (14), beauty (10) and health (5). Large numbers of such offers come almost only from affiliate networks, which need an approved account. The research file lists 43 network sources and 27 partner sources for this step.

## Open

These points need the owner of the platform:

- Approval for a deployment.
- Accounts at affiliate networks, then their feed addresses as secrets.
- Email service and sender address.
- Turnstile keys, the queue and the R2 bucket.
- A legal check of the privacy text and the affiliate notice before the launch.

Known limits:

- Three offers wait in the desk. The text on two pages changed, and one shop shows a sale price above its list price.
- Many shop offers are seasonal. Shops often change them within days, so run the collection again shortly before a launch. The regular check moves an offer to the desk when its wording disappears.
- Sites that refuse automated reading are not used. Examples are Nike, Columbia and several museums.
- Automatic checks compare a page with known words. They cannot prove that a checkout accepts a code. The page says so.
- Exchange rates are used only for sorting and for a rough comparison. The price of the store is always shown.
- KV and Workers AI are not used. The reasons are in the architecture document.
