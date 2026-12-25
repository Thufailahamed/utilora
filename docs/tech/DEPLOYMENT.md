# Tech: before launch

Nothing is deployed. Each step below needs approval.

1. Have a lawyer read `/tech/about/privacy`, `/tech/about/disclosure` and the share-alike question in `DATA_SOURCES.md`. Remove the draft notes from the pages after the review.
2. Apply `apps/api/migrations/0013_tech.sql` to the D1 database.
3. Deploy the API, then the website. The catalogue is part of the website's static files.
4. Check `/sitemap.xml`, one product page and `/tech-api/settings` on the live address.
5. Deploy the admin application.

## Optional, off until set up

| Feature               | Needs                                                                |
| --------------------- | -------------------------------------------------------------------- |
| Prices, deals, alerts | A written agreement with at least one shop, and a price file         |
| Alert email           | The email sender and confirmed addresses that Deals uses             |
| Paid links            | Affiliate agreements, a reviewed disclosure, and the switch in admin |
| Reviews and questions | A person who reads posts each day, and the switch in admin           |
| Advertising           | Publisher approval, consent, and the existing monetisation settings  |

## Take it back

Deploy the previous website version. The tables of migration 0013 are separate and can stay.
