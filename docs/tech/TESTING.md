# Tech: testing

```bash
node_modules/.bin/vitest run tests/tech.test.ts apps/api/tech.test.ts tests/edge-cache.test.ts
```

Browser tests need the API and a production build of the website.

```bash
ADMIN_ACCESS_TOKEN=local-test node scripts/deals/local-api.mjs --port=8799 --state=/tmp/tech-state --fresh
```

```bash
UTILORA_API_URL=http://127.0.0.1:8799 pnpm --filter @utilora/web start --port 3041
```

```bash
UTILORA_TECH_SITE=http://localhost:3041 node_modules/.bin/playwright test -c playwright.tech.config.ts
```

`scripts/tech/shots.mjs` saves screenshots for a review by eye.
