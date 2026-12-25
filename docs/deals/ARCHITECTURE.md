# Utilora Deals: architecture

Deals is a section of the existing website, not a separate product. It adds pages, API routes, tables and one engine package to the current Utilora applications.

## Parts

| Part       | Place                                                          | Work                                                                                                                               |
| ---------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Engine     | `packages/deals-engine`                                        | Contracts, cleaning, prices, classification, checks, scoring, safe fetching, source adapters, seed catalogue. No platform imports. |
| API        | `apps/api/deals`                                               | Public, member, merchant and staff routes; pipeline; jobs; notices.                                                                |
| Database   | `apps/api/migrations/0011_deals.sql`, `0012_deals_catalog.sql` | 46 tables in the existing D1 database, plus the catalogue seed.                                                                    |
| Offers     | `infrastructure/d1/deals-offers.sql`                           | The collected offers. Written by `scripts/deals/collect.mjs`.                                                                      |
| Website    | `apps/web/app/deals`, `components/deals`, `lib/deals`          | All public and member pages.                                                                                                       |
| Staff desk | `packages/deals-desk`                                          | One interface, used by `/deals/desk` on the website and `/deals` in the admin application.                                         |

## How an offer gets in

1. The timer runs every 15 minutes. It starts a job for each source that is enabled, approved and due.
2. The adapter reads one page through `safeFetch`. The job stores its position, so a stopped job continues where it was.
3. The pipeline checks the fields, cleans text and address, and finds the store, category and offer type.
4. The same offer, address or product from another source updates the first record instead of adding a second one.
5. Risk checks look at the address and the price claim. A finding sends the offer to a person.
6. The evidence is stored: what was checked, on which page, when, and the words found there.
7. Score and search index are updated.
8. Later runs renew the check date. An offer that passes its end date, or that its source no longer lists, is marked as ended.

### Open lists

Three sources are openly licensed lists of startup, student and AI offers. A list only says where to look. An entry becomes an offer when all of these points are true:

- `robots.txt` of the provider allows the page, and the page opens on the same domain.
- The page shows every amount and percentage of the entry. "$5K" and "$5,000" count as the same. An entry without figures needs its time span or clear wording for "free" on the page.
- The page mentions students or startups when the offer is only for them.
- The page does not say that the programme is closed.

The words found on the page are stored as evidence, and the offer page names the list and its licence. "Up to 50%" is never stored as a discount of 50%. Loans, grants, tax services and plain prices are left out. The rule proves that the claim stands on the page. It does not prove that a person will be accepted into a programme.

A failed page is tried up to five times with growing pauses. The pause requested by the source is respected. After that the job stops, the failure appears in the desk, and staff can start it again. With a queue, messages that keep failing go to the dead-letter queue.

## Decisions

| Decision                                       | Reason                                                                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Reuse the Play profile as the account          | It exists already, needs no email or password, and gives one profile for the whole site. Roles are stored in `deal_members`.  |
| The staff desk is one shared package           | The website version works with roles. The admin version uses the operator token, which stays on the server.                   |
| D1 full-text search (FTS5)                     | Enough for this size and free of a second service. A list of known words corrects typing errors.                              |
| No KV                                          | Public answers are cached at the edge with a data version in the key. A change of data makes old answers unreachable at once. |
| No Workers AI                                  | Rules classify offers. A model could invent facts, and every fact here must come from a source.                               |
| The queue is optional                          | Without one, the timer moves each open job forward by a few pages.                                                            |
| Unknown stays unknown                          | Empty values are `null` in the database and "Not stated" on the page.                                                         |
| Featured offers mix categories                 | One offer of each category comes first, so one good category cannot fill the section.                                         |
| Trending spreads stores                        | Each better offer of the same store costs a little, so one large catalogue cannot fill the first page.                        |
| Pictures go through our own address            | The store does not see the visitor, and only allowed picture types pass.                                                      |
| Live game prices load in the visitor's browser | CheapShark discourages copying its catalogue, so only a small part is stored.                                                 |
| No root `loading.tsx`                          | A loading boundary above a page sends status 200 before the page can answer 404.                                              |

## Order of offers

The score uses the check status, trust of the source, age, value, votes, interest, availability and end date. Reports, old checks, unclear prices and duplicates lower it. An administrator can change the weights. Commission and payment are not inputs, and a test checks that a paid campaign changes neither score nor order. Paid placements are stored in their own table, returned apart from results and labelled.

## Security and privacy

- Outside addresses are opened only by `safeFetch`: public hosts, ports 80 and 443, five redirects at most with a check of each, limited time and size, and no credentials sent to another host.
- Member actions need the profile cookie and a request from our own site. Limits per member and per address apply.
- Staff routes check the role on every request. Staff cannot approve their own offers.
- The outgoing link is stored on the server. No link parameter can send a visitor elsewhere.
- Clicks store no address. The visitor hash changes every day. Clicks are removed after 400 days, notices and viewed offers after 90 days, search totals after 60 days.
- A member can download all data, delete the deals data or delete the whole profile.
- Merchants and rights holders ask for removal on `/deals/how-it-works#removal`. The report reaches the staff queue.

## Growth to 100,000 offers

Lists use indexes that match their order, pages hold 24 offers, page depth is limited, and scoring runs in portions. Results with 100,000 offers are in `TESTING.md`.
