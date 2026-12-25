# AdSense Approval Readiness Checklist

**Important:** This manual checklist and the Admin → Monetization → AdSense readiness page do not guarantee AdSense approval. Google reviews the entire site, content quality, traffic sources, policies and account details. Verify current official documentation before applying and before enabling ads. This is not legal advice.

## 1. Official requirements reviewed

- Eligibility requirements: https://support.google.com/adsense/answer/9724
- Program policies: https://support.google.com/adsense/answer/48182
- Google Publisher Policies: https://support.google.com/adsense/answer/9335564
- Site approval / connection: https://support.google.com/adsense/answer/7584263
- Site ownership verification: https://support.google.com/adsense/answer/91205
- EU consent / certified CMP: https://support.google.com/adsense/answer/13554116
- Privacy & messaging / European regulations messages: https://support.google.com/adsense/answer/10961068
- Auto Ads formats: https://support.google.com/adsense/answer/9305577
- Better Ads Standards: https://betterads.org/standards/
- ads.txt guide: https://support.google.com/adsense/answer/12171612

## 2. Repository-verifiable readiness (Phase 13 audit)

| Check                            | Current evidence                                                                                                                                                             | Status                        |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Original/functional tool content | 920 validated published tools across 12 live categories; every tool page has how-to steps, input/output explanation, example input/output, FAQ, limitations and privacy copy | Verified in registry/tests    |
| Editorial content                | 3 blog posts, 6 help articles, FAQ, about, contact, privacy, terms, cookies, accessibility, security and privacy choices pages                                               | Verified in source            |
| Navigation                       | Header, footer, category hubs, 112 populated subcategory routes, collections, search, developer portal and help                                                              | Verified in E2E/route sweeps  |
| Metadata/SEO audit               | Admin SEO audit asserts unique titles/descriptions and zero errors across tool/category/subcategory/collection routes                                                        | Verified in admin audit tests |
| Unpublished divisions            | Planned/empty divisions show honest empty states, noindex and are excluded from navigation/sitemap                                                                           | Verified by existing tests    |
| Consent infrastructure           | Consent Mode v2 default denied; consent banner/preferences/withdrawal/GPC; CMP requirement flag; privacy choices page                                                        | Verified in tests             |
| /ads.txt                         | Dynamic Google DIRECT record only for enabled valid publisher; 404 otherwise                                                                                                 | Verified in tests/default E2E |
| Runtime config safety            | Master/provider/publisher/unit/placement/page/category/device/consent gates; admin auth/audit/history                                                                        | Verified in tests             |
| Public legal pages               | Draft labels, privacy/cookie wording updated for optional analytics/ads; no live provider configured by default                                                              | Verified in source/routes     |
| Placeholder/fake content         | No fake tools, analytics, revenue, users, rev counts or ads in default build                                                                                                 | Verified                      |

## 3. Manual operator checklist (cannot be fully verified by repository code)

### Content and site

- [ ] Review every public page on the final production domain for originality, usefulness and accuracy.
- [ ] Confirm no unfinished, placeholder or misleading public pages are indexable; check `/roadmap`, planned divisions and draft legal pages are acceptable for review.
- [ ] Run a full production internal/external link crawl and fix every broken link or redirect loop.
- [ ] Confirm contact method is monitored and functional (current contact/feedback flow depends on configured API).
- [ ] Verify copyright/licensing for fonts, tool engines, images, copy and any third-party assets; retain notices/license files.
- [ ] Confirm no prohibited content (adult, hateful, deceptive, malware, unauthorized downloads, gambling/pharma without authorization, etc.).
- [ ] Confirm traffic sources are legitimate; never buy bot traffic, click ads yourself or incentivize clicks.

### Legal and privacy

- [ ] Have qualified counsel review/finalize privacy policy, cookie policy, terms, accessibility and security pages; remove draft labels only after approval.
- [ ] Add verified legal entity/contact details, retention, lawful basis, international transfer and data-subject request procedures.
- [ ] Document Google AdSense/Cloudflare data processing, cookies/local storage, retention and consent withdrawal in final policies.
- [ ] Confirm US state privacy obligations, GPC behavior and any required opt-out disclosures with counsel.
- [ ] Confirm age/eligibility requirements (publisher 18+) and account ownership.

### Consent and CMP

- [ ] Choose a Google-certified CMP integrated with IAB TCF (Google Privacy & messaging or certified partner) for EEA/UK/Switzerland.
- [ ] Configure the CMP in `Admin → Monetization → Providers & consent` (provider + HTTPS script URL) and validate TCF v2/Consent Mode signals in production.
- [ ] Confirm consent banner/preferences are reachable from every public page and withdrawal works.
- [ ] Test accept, reject, custom and withdrawal with real browser devtools; confirm no ad requests before opt-in and Consent Mode defaults denied.
- [ ] Confirm GPC opt-out behavior and that analytics/ads stay off when denied.

### Account and technical

- [ ] Create/verify AdSense account; add production site; complete ownership verification using the exact method provided by AdSense (ad code, ads.txt or meta tag) only after approval.
- [ ] Add approved publisher ID and unit IDs through secure runtime config; ensure `/ads.txt` matches authorized publisher.
- [ ] Verify production CSP includes only the required AdSense/CMP/analytics origins; no `'unsafe-eval'`.
- [ ] Keep Auto Ads vignette/anchor/side rail off by default; if evaluating, verify Better Ads Standards, mobile UX and Core Web Vitals.
- [ ] Measure production Core Web Vitals with ads enabled (targets LCP ≤2.5s, INP ≤200ms, CLS ≤0.1); re-run layout sweep.
- [ ] Verify physical iOS/Android devices and assistive technology manually (not yet performed).
- [ ] Confirm mobile responsive behavior, 44px targets and that ads are not confused with tool controls.
- [ ] Enable ads only after written operator authorization and approval.

### Post-activation monitoring

- [ ] Monitor AdSense Policy Center, invalid traffic, revenue vs forecast, complaints and Core Web Vitals.
- [ ] Use Admin → Ad performance and Consent statistics for first-party observations; use Revenue reports for provider-reported estimates.
- [ ] Pause problematic placements/experiments or the master switch immediately if policy/UX issues arise.
- [ ] Never place ads in API, MCP, SDK, CLI or future native code without separate review/approval.

## 4. Remaining blockers in this repository

1. No AdSense publisher account approval, publisher ID, ad unit IDs or OAuth reporting credentials exist in the default environment.
2. No Google-certified CMP is configured or live-verified for EEA/UK/CH.
3. Legal pages remain drafts pending counsel review.
4. Production deployment, ownership verification, link crawl, physical device review and live-ad performance measurement remain manual unverified steps.
