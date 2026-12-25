# Offline Utilities

Utilora is installable as a PWA and the Daily utilities are designed to work offline once their pages have been cached.

## How offline works

- `apps/web/app/sw.js/route.ts` generates a service worker whose cache list includes the home page, every published category, every subcategory route, collections, developer pages and **every registry tool route**, including all Daily tools.
- Navigations and `/_next/static/` assets are network-first with a cache fallback, so a previously visited page opens without a network.
- The cache name is versioned; activating a new service worker deletes older caches.
- Personal data lives in `localStorage`, which works offline by definition.

## What works offline

Timers and stopwatches, planners, to-do lists, notes, journals, habit trackers, shopping lists, checklists, inventories, local calendars, the dashboard and every calculator that does not need a network.

## What does not

- REST API, remote MCP and any server-backed workflow need a network.
- Browser notifications and alarms cannot fire when the tab is closed.
- External data (exchange rates, market prices, holidays beyond the built-in US federal rules) is not fetched at all, so there is nothing stale to show.

## Offline indicators

The workbench already reports offline execution through its runtime status; the Daily workspace shows the same local-only privacy note. Nothing is queued for upload when the connection returns.

## Testing

The service worker's path list is generated from the registry, so a new Daily tool is cached automatically. Offline behavior is exercised by the PWA cache route tests and can be checked in DevTools → Application → Service Workers → Offline after one visit.
