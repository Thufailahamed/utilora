# Security

The runtime validates every input and output and bounds payload size. API keys are random and hashed; account quota checks use atomic SQL triggers. Execution records are scoped by account and remote MCP delegates to API. Secure headers and restricted CORS are configured. Operator operations require secret authorization. The web CSP restricts origins, framing and plugins, while allowing the inline bootstrap scripts required by the current static Next.js design. Cloudflare approximate edge rate-limit bindings cover public discovery and feedback; strict account quotas use D1. Dependency audit (`corepack pnpm audit --prod`) returned zero known vulnerabilities after the Phase 14 remediation (xlsx removed in favour of an internal OOXML writer; image-size overridden to 2.4.0). OAuth, nonce-based CSP hardening, key rotation and comprehensive threat review remain pending.

## AI crawler limits

The website Worker refuses or limits AI agents by the name in their user agent (`apps/web/lib/ai-crawlers.ts`), before the app, D1 or R2 does any work.

| Group                                                   | Binding                   | Answer       |
| ------------------------------------------------------- | ------------------------- | ------------ |
| Bulk and training crawlers (GPTBot, ClaudeBot, CCBot …) | None                      | Always `403` |
| Search and assistants (OAI-SearchBot, ChatGPT-User …)   | `AI_ASSISTANT_RATE_LIMIT` | 120 a minute |
| Claude-SearchBot, ExaSearchBot                          | `AI_SEARCH_RATE_LIMIT`    | 10 a minute  |

- Over the limit the answer is `429` with `Retry-After: 60`. Neither answer is ever cached. `/robots.txt` is always readable and disallows everything for training crawlers.
- A refused request still counts as a Worker request, but costs almost no CPU time.
- `Google-Extended` is not listed in `robots.txt`, because it also decides whether Gemini may use pages in its answers.
- Google, Bing, link previews and people are not limited here. GoogleOther, which does not serve Google Search, is only disallowed in `robots.txt` and never refused by the Worker: many `429` answers to any Google crawler make Google crawl the whole website more slowly.
- `robots.txt` keeps crawlers out of `/tech/compare/*?`, which only shows a comparison in another way, and asks Claude-SearchBot and ExaSearchBot for `Crawl-delay: 6`.
- In production, pages at the `workers.dev` address redirect to `NEXT_PUBLIC_SITE_URL`, so crawlers do not read the website twice. Static files there do not pass through the Worker and are not redirected.
- Cloudflare counts in each location separately and approximately, so the worldwide total can be higher and a short burst over many connections can pass.
- Static assets and cached pages are answered without the Worker, so they are not counted.
- A crawler that hides its name is not caught. That needs Cloudflare's bot settings on the `zappykit.com` zone.
- The API Worker does not use these limits. It keeps its limit of 120 a minute for each address.
