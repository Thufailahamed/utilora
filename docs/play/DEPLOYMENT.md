# Deployment (not yet done)

1. Choose the games hostname, ideally on a different registrable domain from the site.
2. `cd apps/play-games`, then
   `NEXT_PUBLIC_SITE_URL=https://<site> node scripts/import.mjs` to write `_headers`
   and `wrangler deploy` to publish the bundles.
3. Build and deploy the website with `NEXT_PUBLIC_GAMES_ORIGIN=https://<games>`.
4. For the online service: apply migration `0010_play.sql` to D1, deploy the API Worker,
   and build the website with `UTILORA_PLAY_API_URL=https://<api>`.
5. Check that a game loads and that `/play` appears in the sitemap.

The original brief's separate staging and production environments, CI pipeline,
monitoring and backups are not set up for Play.
