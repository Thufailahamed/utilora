# Future Mobile Development

**Status:** Native iOS and Android development is **deferred** under the website-first strategy.

Utilora currently follows a website-first development strategy. Prioritize the public website, backend, shared tool engines, developer APIs, MCP servers, developer portal and administrative dashboard. Native iOS and Android application development is deferred until explicitly authorized. Preserve cross-platform compatibility and existing mobile code, but do not implement new native mobile functionality during current development phases.

This document records the preserved mobile foundation so a future mobile track can resume without rediscovering the codebase. Nothing in this file authorizes native implementation, AdMob, store submissions or native testing in current phases.

## 1. Existing mobile application status

- Source directory: `apps/mobile` (Expo 58.1.4, React Native 0.88.2, Expo Router 58.1.1, TypeScript).
- Preserved and **not deleted or downgraded**. No new native screens, native redesigns or AdMob were added by the website-first update.
- Current navigation: five bottom tabs — Home, Explore, Search, Workspace, Profile — plus a stack tool screen at `app/tool/[id].tsx`.
- Current capabilities: native local execution of all 12 published tools, SQLite workspace (`utilora.db`, user_version 3; tables `local_tools`, `preferences`, `saved_results`, `collections`, `collection_tools`), theme and privacy preferences, document picker, share sheet, haptics, clipboard and secure storage adapter.
- Phase 1 verification record (historical, not repeated in website-first phases): TypeScript typecheck passed; Expo iOS + Android Hermes export passed; iOS Release simulator build passed on iPhone 17 Pro (iOS 26.5); Maestro fresh-install reference-tool and navigation/screenshot flows passed. Android physical-device testing, tablet layouts, VoiceOver/TalkBack audits and store release were not verified.
- Build configuration: `apps/mobile/app.json` (bundle identifier `com.utilora.app`), `apps/mobile/eas.json` (development/preview/production internal profiles, no credentials committed), prebuilt native `ios/` project (Pods are local and git-ignored).
- Current gaps that are expected while deferred: no subcategory pages in native navigation, no cloud sync, no self-service accounts, no notifications, no in-app purchases, no AdMob, no store listing.

## 2. Shared packages available for mobile reuse

| Package                           | Path                                                     | Mobile reuse notes                                                                                                                                                                             |
| --------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@utilora/tool-registry`          | `packages/tool-registry`                                 | Canonical categories, subcategories, collections, tool contracts, validation, search, examples and SEO helpers. Platform-neutral TypeScript; no React or DOM dependency.                       |
| `@utilora/tool-runtime`           | `packages/tool-runtime`                                  | Shared validation, size limits, timeout/cancellation, execution state and structured errors. Used with `environment: "native"`.                                                                |
| `@utilora/design-tokens`          | `packages/design-tokens`                                 | Canonical neutral-ink + lime palette, radii, typography and category tones mirrored by `apps/mobile/theme.ts`.                                                                                 |
| `@utilora/platform-adapters`      | `packages/platform-adapters`                             | Platform-neutral file, storage, secure storage, clipboard, sharing, network, notifications, haptics and `SyncRecord`/`mergeRecord` contracts.                                                  |
| `@utilora/product-infrastructure` | `packages/product-infrastructure`                        | Plan/entitlement types, advertising eligibility (`adEligible`, including mobile placements), analytics adapter contract, localization keys and disabled defaults.                              |
| `@utilora/workflow-engine`        | `packages/workflow-engine`                               | Reference JSON format + SHA-256 workflow composition. Can be reused for a future native workflow runner.                                                                                       |
| SDK/CLI                           | `packages/sdk-typescript`, `sdks/python`, `packages/cli` | Remote API clients are not native UI dependencies; native code that needs remote execution should call the REST API through a thin typed client or share a future platform-neutral API client. |

## 3. Compatible tool engines

- All 12 published tools are compatible with native execution today: percentage calculator, unit converter, word/character counter, JSON formatter/validator, QR code generator, image information inspector, SHA-256 checksum, UUID generator, Base64 encoder/decoder, URL encoder/decoder, CSV structure inspector and text difference analyzer.
- Engine architecture separates business logic and Zod input/output schemas (registry), execution lifecycle/limits (runtime), platform adapters and UI. New engines must keep calculation/transformation logic out of React components and out of web-only modules.
- Heavy optional dependencies (QR encoding, CSV parsing, diffing) are now loaded via dynamic `import()` inside tool execution so web routes do not ship them globally. Metro does not perform web-style route code splitting; on native these imports may still be bundled into the app. Keep bundle impact in mind when adding heavyweight engines.
- Browser-only APIs (DOM, Canvas, FileReader, Web Workers, IndexedDB, localStorage) must not leak into shared packages. Put them behind platform adapters or platform-specific entry points.
- Future file/PDF/image/video/audio engines should define pure contracts first with size limits, cancellation and progress semantics that work in both browser and native environments.

## 4. Native adapters required in the future

Existing adapter entry point: `apps/mobile/platform.ts` (Expo DocumentPicker, FileSystem, Sharing, SecureStore, Crypto) and `packages/platform-adapters` interfaces.

Future native work will need adapters for:

- **Files:** streaming/chunked reads for files above the current 1 MB in-memory cap; persistent local URIs; sandbox copy/cleanup; MIME sniffing; explicit consent before saving bytes; export/share.
- **Execution isolation:** long-running PDF/image/video/audio processing off the JS thread (native modules, workers or isolated service) with progress and cancellation.
- **Storage:** SQLite schema migrations, backup/restore, bulk import/export of workspace data, and cleanup of native temp files.
- **Security:** Keychain/Keystore-backed API key storage (SecureStore exists), biometric app lock if desired, no secrets in logs or URLs.
- **Network:** connectivity observation, retry/backoff for remote API/MCP calls, certificate handling, configurable API origin.
- **Platform services:** share sheet, clipboard, haptics, document scanner/camera if a real tool needs it, notifications, background refresh, deep links/universal links.
- **Monetization (later):** consent management (Google UMP / ATT on iOS), AdMob adapter behind `adEligible`, and store billing/entitlement adapter.
- **Analytics (later):** consent-gated adapter implementing `AnalyticsAdapter`; keep `disabledAnalytics` default until configured and approved.

## 5. Mobile-specific processing limitations

- Current file limit is 1 MB per tool input; bytes are held in JS memory and passed as JSON-serializable arrays.
- Synchronous CPU work on the React Native JS thread can block UI; future heavy engines require native modules or background execution, not larger synchronous loops.
- Web Workers, WebAssembly and browser Canvas pipelines are not available consistently in React Native; do not assume web media libraries run natively.
- Large PDF/video/audio/image transformations should either be native modules with explicit memory limits or remote isolated processing with clear consent, auth, quota and privacy boundaries.
- Local tool execution is guest-first and offline. Remote API/MCP calls require connectivity, an API key and quota/credit accounting; native UI must state this explicitly.
- Offline cache and SQLite storage grow on device; every destructive action needs confirmation and a clear local-data reset path.
- Background execution and large downloads are OS-restricted; design for foreground-first tools and resumable operations where needed.

## 6. Future navigation structure

Preserve the existing five-tab architecture unless user research requires a change:

```
Root Stack
├── (tabs)
│   ├── Home       — brand header, search, recents/favorites, editor picks, live categories, collections
│   ├── Explore    — searchable catalog, category groups, subcategories, collections, offline/favorites filters
│   ├── Search     — immediate search, recent/suggested searches, category chips
│   ├── Workspace  — Favorites, Recent, Saved, Collections (future: Projects, local files)
│   └── Profile    — guest status, appearance, privacy, local data, help/about
└── tool/[id]      — native tool screen with header, inputs, results, related tools
```

Future additions, only after native development is authorized: subcategory drill-down parity, collection detail screen, local files manager, workflow runner, and read-only developer/agent reference views. Deep links should map to web canonical paths where practical (`/tools`, `/collections/[slug]`, `/topics/[category]/[topic]`).

## 7. Offline functionality requirements

- Bundle the canonical registry metadata and local tool engines with the app; all published local tools should execute with no network.
- Keep favorites, recents, saved results, collections, preferences and download metadata in SQLite with privacy toggles respected.
- Cache static help/FAQ/reference content explicitly with a visible “last updated” marker; do not silently show stale remote data as live.
- Clearly label remote-only actions (API playground, remote MCP, account sync) and never simulate success offline.
- Provide export/import or backup before allowing large offline libraries.
- Service-worker-style web caching is separate from native SQLite; do not couple their implementations.

## 8. Mobile synchronization requirements

Cloud sync is **not implemented** and must not be faked. Before adding sync:

1. Configure real authentication (accounts, secure sessions, email verification/password reset) and an explicit opt-in boundary.
2. Use platform-neutral sync primitives from `packages/platform-adapters` (`SyncRecord` with `id`, `updatedAt`, `deletedAt`, `revision`, `value`; `mergeRecord` last-writer-wins with revision precedence) or evolve them with tests for conflict handling, tombstones and pagination.
3. Decide what syncs: favorites, collections, projects, preferences and optionally saved results. Files require explicit consent and ownership rules before any upload.
4. Encrypt data in transit and at rest; keep API keys in Keychain/Keystore, never in SQLite or logs.
5. Provide account export and deletion, device/session listing, sync status/errors, offline queue and a local-only mode that never uploads.
6. Test migration from existing local SQLite data to synced/unsynced states without deleting user work.

## 9. Future AdMob integration

AdMob is **deferred** and must not be integrated until explicitly authorized. When that happens:

- Use a config-plugin/dev build (not Expo Go) for the Google Mobile Ads SDK; configure iOS App ID and Android App ID in `app.json`/EAS secrets only for approved builds.
- Implement consent first: Google UMP for GDPR/EEA/UK, Apple App Tracking Transparency prompt before IDFA access, and a Settings control to change consent.
- Route every placement through the `adEligible` contract in `@utilora/product-infrastructure` (currently supports `mobile-banner` and `mobile-rewarded`; rewarded ads require explicit `rewardOptIn`).
- Never show ads for `adFree` plans, agent/API contexts, during critical tool execution, or for at least 60 seconds after the last impression; reserve layout space to prevent shifts.
- Keep ads away from tool execution buttons, file controls and download/share actions. No deceptive or accidental-click placements, no rewarded ads gating core tool execution.
- Use Google test ad unit IDs until final approval; no live ad units, real revenue claims or fake metrics in this repository.
- Update privacy/cookies policy, App Store privacy answers and Google Play data safety forms before enabling any live ad request.

## 10. Future subscription integration

No payment provider, prices or entitlements are configured today. Future work requires explicit product and legal approval:

- Choose a store-compliant billing path (StoreKit 2 / Google Play Billing, possibly through RevenueCat or a comparable server-validated layer).
- Map purchased entitlements to the existing `Entitlements` model (`plan`, `adFree`, `advancedTools`, `workflow`, `cloudWorkspace`, `apiCredits`) and enforce them server-side for remote API/MCP usage as well as in the app.
- Implement restore purchases, manage-subscription links, receipt validation, refunds/grace periods, cross-device account linking and transparent renewal disclosures.
- Do not enable paid plans until auth, entitlement enforcement, accounting, support and legal terms are ready; keep guest/local tools free as currently described.

## 11. App Store and Google Play requirements

- **Apple:** Apple Developer Program membership; confirmed bundle ID; signing certificates/profiles; App Store Connect record; privacy policy and support URLs; App Privacy nutrition labels; age rating; export-compliance answers (encryption); screenshots for required device sizes; TestFlight; ATT usage description if tracking/ads are added; App Review notes and demo credentials if accounts exist.
- **Google:** Play Console account; app signing/upload key or EAS-managed credentials; `applicationId` confirmation; Data safety form; content rating; target API level compliance; store listing assets; ads declaration; testing-track requirements for new personal developer accounts (closed test with required testers before production access); internal/closed testing first.
- **Repository:** keep EAS profiles, app version/build numbers, permissions, deep links and privacy manifests in sync; remove deprecated native APIs before submission (for example the deprecated React Native `Clipboard` usage noted in `apps/mobile/app/tool/[id].tsx`).
- **Authorization:** no app-store submission, store metadata publication or signing credential provisioning is authorized by current website-first phases.

## 12. Recommended mobile development phases (future, after explicit authorization)

1. **Phase M0 — Re-baseline and preservation audit:** verify the preserved app still typechecks/bundles, upgrade dependencies only as needed, confirm no drift from the canonical registry/design tokens, and record native tooling versions.
2. **Phase M1 — Parity with the website-first vocabulary:** add subcategory navigation/parity, collection detail, workspace files/projects parity where justified, accessibility audit and Android/tablet verification.
3. **Phase M2 — Shared engine and adapter hardening:** add progress/cancellation and native-safe adapters; prepare heavier document/image engines behind platform adapters without web-only assumptions.
4. **Phase M3 — Identity and optional sync:** configure real auth, encrypted sync with explicit opt-in, account export/delete, device management and conflict tests.
5. **Phase M4 — Monetization readiness:** consent management, AdMob adapter, store billing/subscriptions, entitlement enforcement, policy updates and staging tests with test IDs.
6. **Phase M5 — Store release readiness:** metadata, screenshots, privacy forms, TestFlight/closed testing, release candidate sign-off and authorized submission. Native development remains a separate future track; the website continues as the primary product.
