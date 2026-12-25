# Utilora Deals: deployment

Nothing of this section has been deployed. The steps below are for the owner of the account. Follow `docs/PRODUCTION_DEPLOYMENT.md` for the rest of the platform, because a deployment ships everything in the working tree.

## Needed

- The existing D1 database, website Worker and API Worker.
- Migrations `0011_deals.sql` and `0012_deals_catalog.sql`, then the offers file.

## Order

Try every step on staging first. The staging database in `apps/api/wrangler.toml` still has a placeholder id. Create the database and enter its id.

1. Save a copy of the database.

```bash
npx wrangler d1 export utilora-production --remote --env production --output backup-before-deals.sql
```

2. Look at the list of migrations that are waiting. Earlier phases may have some too.

```bash
npx wrangler d1 migrations list utilora-production --remote --env production
```

3. Apply them. Deals only adds tables. It changes no existing table.

```bash
npx wrangler d1 migrations apply utilora-production --remote --env production
```

4. Load the offers. The file only inserts, and skips rows that exist.

```bash
npx wrangler d1 execute utilora-production --remote --env production --file ../../infrastructure/d1/deals-offers.sql
```

5. Deploy the API, then the website, then the admin application.
6. Open `/deals`, one offer, `/deals/desk` and the Health page of the desk.

Run the commands of steps 1 to 4 in `apps/api`. The offers file was collected on 25 December 2026. Collect again before the launch, because offers end:

```bash
node --experimental-strip-types scripts/deals/collect.mjs
```

## Optional services

Each one is off until it is configured. The interface says so and offers no control that does nothing.

| Service                 | Setting                                                                                                     | Without it                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Queue for jobs          | Binding `DEALS_QUEUE`                                                                                       | The 15-minute timer runs the jobs          |
| Pictures from merchants | R2 binding `DEAL_IMAGES`                                                                                    | Merchants cannot add pictures              |
| Email                   | Binding `EMAIL`, variable `DEALS_EMAIL_FROM`                                                                | Notices stay on the website; no newsletter |
| Turnstile               | Secret `TURNSTILE_SECRET`, variable `TURNSTILE_SITE_KEY`, website variable `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Request limits only                        |
| Awin feed               | Secret `DEALS_AWIN_FEED_URL`                                                                                | Source stays off                           |
| Partner feed            | Secret `DEALS_PARTNER_FEED_URL`                                                                             | Source stays off                           |

Create the queue with a dead-letter queue, and the bucket:

```bash
npx wrangler queues create utilora-deals-dead
```

```bash
npx wrangler queues create utilora-deals
```

```bash
npx wrangler r2 bucket create utilora-deals-images
```

Then add this to the environment in `apps/api/wrangler.toml`:

```toml
[[env.production.queues.producers]]
binding = "DEALS_QUEUE"
queue = "utilora-deals"

[[env.production.queues.consumers]]
queue = "utilora-deals"
max_batch_size = 1
max_retries = 3
dead_letter_queue = "utilora-deals-dead"

[[env.production.r2_buckets]]
binding = "DEAL_IMAGES"
bucket_name = "utilora-deals-images"
```

Set secrets with `npx wrangler secret put NAME --env production`. Never write them into a file.

## First administrator

Make a profile on the website, open the admin application, go to Deals and then People, and choose the role. After that, use the desk on the website.

## Affiliate programmes

1. Get the approval of the network and of each advertiser.
2. Add the programme under Affiliate in the desk, with its link pattern.
3. Check a few links. Links are labelled for visitors on the offer page.

CheapShark offers cannot have our affiliate links. The API refuses them.

## Limits of the free plan

The free plan allows 100,000 D1 rows written per day and 10 ms of processor time per request. Loading the offers writes tens of thousands of rows, because indexes count too. Load on the paid plan, or on a day without other writes. Jobs may need the paid plan for processor time. This was not measured on Cloudflare.

## Watching

- The Health page of the desk shows the last success and failures of every source, jobs of the last seven days, and offers without a check for 30 days.
- Turn on `observability` for the API Worker to keep logs. Logs hold no offers' contents, member text or keys.
- Good alarms: a source with three failures, no successful job for 24 hours, messages in the dead-letter queue.

## Going back

- Hide the section: deploy the previous website version with `npx wrangler rollback`. The tables can stay; nothing else reads them.
- Stop collecting: switch off the sources in the desk.
- Restore data: D1 Time Travel, or the copy from step 1. A restore changes the whole database, including other sections.
