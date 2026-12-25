# Google AdSense Integration

**Status:** Official async AdSense integration implemented and consent-gated; inactive in the default build. No live publisher ID, ad request, impression, click, revenue or approval exists in this repository.

## 1. Official implementation method

The website uses the current asynchronous AdSense loader:

```
https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-<16 digits>
```

Injecting the script is centralized in `apps/web/lib/monetization/adsense-loader.ts` (`loadAdSenseScript`):

- One script element per publisher; existing DOM tags are reused and module-level promises prevent duplicate initialization.
- `async`, `crossOrigin="anonymous"`, `data-utilora-adsense="true"`, `data-utilora-publisher` attributes.
- No inline script is duplicated per page or per slot. No `eval`.
- Google Consent Mode v2 defaults are pushed to `window.dataLayer` **before** the script loads; consent updates use the standard `gtag('consent', 'update', ...)` interface.

Manual slot units use `<ins class="adsbygoogle">` with:

- `data-ad-client` (validated publisher)
- `data-ad-slot` (validated numeric unit ID)
- `data-ad-format` (`auto` for responsive display, `fluid` for in-article/in-feed when configured)
- `data-full-width-responsive="true"` unless disabled on the unit
- `data-ad-layout="in-article"` for in-content fluid units when no layout key is set
- `data-ad-layout="in-feed"` + `data-ad-layout-key` when an operator supplies a valid fluid layout key

Each eligible unit is pushed exactly once with `(window.adsbygoogle = window.adsbygoogle || []).push({})`. No automatic refresh, artificial clicks, traffic generation or impression manipulation is implemented.

## 2. Supported formats

| Format                                                  | Support                              | Notes                                                                                                                   |
| ------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Responsive display                                      | Manual placement                     | `homepage_between_sections`, `category_below_content`, `tool_below_result`, `article_end`                               |
| In-content / in-article                                 | Manual placement                     | `tool_related_content`, `article_incontent`; uses fluid/in-article or optional layout key                               |
| In-feed                                                 | Manual placement                     | `category_infeed`; layout key optional, defaults to responsive `auto` when absent                                       |
| Desktop sidebar                                         | Manual placement                     | `tool_desktop_sidebar`, `category_desktop_sidebar`; desktop ≥ 1880px only                                               |
| Dismissible anchor                                      | Manual placement, off by default     | `mobile_anchor`; mobile/tablet only, session-dismissible, hidden in fullscreen/dialogs/active processing                |
| Development placeholder                                 | Local only                           | Protocol/inspection preview with no provider script, request or impression                                              |
| Auto Ads                                                | Compatibility only, off by default   | Script loader can initialize when explicitly enabled; AdSense account-side settings remain authoritative                |
| Auto Ads anchor/side rail/vignette/multiplex/ad-intents | Guardrail flags, all default `false` | Intrusive formats remain off by default; operator must explicitly enable and keep AdSense account settings aligned      |
| Rewarded / interstitial / native                        | Not implemented on web               | Rewarded is a future mobile-only contract and is not active; vignette is only represented as an Auto Ads guardrail flag |

## 3. Configuration and activation

### Build-time mode

1. Set `NEXT_PUBLIC_ADS_ENABLED=true`.
2. Set a valid `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-<16 digits>`.
3. Configure numeric slot IDs for the placements you intend to serve (see environment table in `MONETIZATION_ARCHITECTURE.md`).
4. Keep `NEXT_PUBLIC_ADS_DEV_PLACEHOLDER` unset in production.
5. Deploy CSP origins are added only when advertising is configured (or runtime config is opted in).
6. Visitors must opt in; default/denied consent never loads the script.
7. Only after AdSense approves the account/site and the operator explicitly authorizes activation.

### Runtime D1 mode (no page rebuilds)

1. Deploy API with migration `0006_monetization.sql`.
2. Set `NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG=true` for the web deployment and configure the API origin.
3. In Admin → Monetization → Providers & consent, set the AdSense publisher ID and provider status; save units in Admin → Monetization → Ad units.
4. Enable the master switch only after approval and authorization.
5. The public route `/api/monetization/config` supplies sanitized configuration to the website; `/ads.txt` emits the authorized seller record only when a valid publisher is enabled.

### No-activation gate

Even when the master switch and provider are enabled, an ad cannot serve unless all of the following are true:

- placement, page type, path, category, device, viewport and content-length rules allow it;
- the visitor has active advertising consent, GPC is not forcing opt-out, and (in EEA/UK/CH with AdSense) a certified CMP supplies TCF consent;
- the unit is enabled, belongs to AdSense, and has a valid 6–20 digit numeric slot ID;
- the visitor's entitlement is not ad-free;
- the page is not fullscreen/modal and (for tool placements) the tool is not actively processing;
- the page density budget still allows the placement.

## 4. `ads.txt`

`apps/web/app/ads.txt/route.ts` is dynamic:

- Valid, enabled publisher: returns `google.com, pub-<16 digits>, DIRECT, f08c47fec0942fa0`.
- Unconfigured/invalid/disabled publisher: returns HTTP 404 with `text/plain`.
- Tested default build returns 404.
- Do not publish a publisher ID you are not authorized to sell for. The file must match the final approved AdSense publisher.

## 5. CSP and security

`apps/web/next.config.ts` keeps the default build strict (`default-src 'self'`, no AdSense origins). AdSense script/image/connect/frame origins are added only when build-time advertising is validly configured or runtime configuration is explicitly enabled. Cloudflare Web Analytics origins are added only when its token is configured. External CMP script origin and Google Funding Choices origins are added only when configured. Production CSP never adds `'unsafe-eval'`; `'wasm-unsafe-eval'` and existing worker/tool compatibility are preserved.

Slot failures, script blockers, unfilled units and unavailable providers render a reserved neutral container with an honest fallback message (or nothing for anchors) and never block tool execution. Tools continue to work with ads blocked or unconfigured.

## 6. Duplicate script prevention and testing

- `loadAdSenseScript` returns an existing promise for the same publisher and reuses an existing DOM script element.
- `pushAdSenseSlot` runs once per mounted `<ins>` via a ref guard.
- Playwright intercepts all provider network requests; tests never request live Google ad code or generate impressions.
- Unit tests cover configuration validation, slot resolution, eligibility and consent; API tests cover runtime configuration and credentials; E2E covers single script load, slot rendering, rejection, withdrawal, GPC, placeholders, exclusions, dismissible anchor and provider failure.

## 7. Official references reviewed

- AdSense site approval / eligibility: https://support.google.com/adsense/answer/9724
- AdSense Program policies: https://support.google.com/adsense/answer/48182
- Google Publisher Policies: https://support.google.com/adsense/answer/9335564
- Connecting a site / code verification: https://support.google.com/adsense/answer/7584263
- Auto Ads settings and overlay formats: https://support.google.com/adsense/answer/9305577
- Google CMP / certified CMP requirement: https://support.google.com/adsense/answer/13554116
- Consent Mode for AdSense: https://support.google.com/adsense/answer/10961068

Policy pages change; the operator must re-review official documentation before activation.
