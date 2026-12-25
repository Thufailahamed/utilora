# Image Toolkit Accessibility

Accessibility is a release gate for Utilora (see AGENTS.md rule 7). The image toolkit reuses shared accessible primitives, the existing workbench and native controls.

## 1. Implemented measures

- **Semantic structure:** `/image` uses a level-1 heading, landmark sections, a keyboard-operable upload studio that moves focus to each new step, grouped tool links, search status and JSON-LD; tool pages use one H1 and heading hierarchy from the shared page templates.
- **Native controls:** Workbench inputs use native `input[type=number]`, `select`, `textarea`, `input[type=checkbox]` for boolean fields, and labelled file inputs; validation errors use `aria-invalid`/`aria-describedby` through shared components.
- **Accessible names & state:** Icon-only workspace buttons (zoom +/−, fullscreen, close) have labels; active view buttons use `aria-pressed`; status/result text is visible (not color-only); transfer/apply and download actions are labelled.
- **Keyboard:** Dialog fullscreen uses the shared Dialog focus trap/focus return; buttons/links are focusable with visible `:focus-visible`; overlays supplement numeric inputs—crop/region editing remains fully possible via numeric `x/y/width/height` fields and textarea so pointer precision is not required.
- **Touch targets:** Shared button sizes maintain ≥44 px target requirement in mobile layouts; workspace toolbar wraps/stacks on narrow screens.
- **Responsive:** Image workspace stacks vertically on narrow viewports; tables scroll inside focusable regions; mobile axe/overflow checks run on `/image`, `/image/compress` result, `/image/crop`, `/image/passport-photo`, `/image/compare`, `/image/color-palette`.
- **Motion:** `prefers-reduced-motion: reduce` disables smooth scrolling (added in Phase 4), workspace transitions and existing animations; compat suite runs with reduced motion to verify this mode.
- **Color contrast:** Panels use existing neutral-ink/lime theme tokens; axe color-contrast checks pass on tested pages (toast contrast was caught and tested before download; final runs 0 violations).
- **No fake controls:** Unconfigured features and out-of-scope capabilities (HEIC encoding, face recognition, generic generative editing) are not rendered as working-looking controls; the `/image` homepage explains honest boundaries instead of dead routes.

## 2. Automated evidence

- `e2e/phase4.spec.ts` runs `@axe-core/playwright` on `/image`, `/image/compress-to-size`, `/image/metadata`, `/image/compare` and mobile image pages/result states; final full E2E run: **0 axe violations** on asserted pages and **0 horizontal overflow**.
- `e2e/tool-layout.spec.ts` checks each of the 144 published workbenches fits its viewport and exposes a primary action; full Chrome runs include this sweep and axe/responsive checks across desktop + mobile emulation.
- Shared Playwright suites verify skip link, landmarks, dialog focus handling, command palette keyboard use and accessibility scans across other routes.

## 3. Known gaps / manual checks still needed

- No manual screen-reader (VoiceOver/NVDA) walkthrough of the new crop/region pointer overlays; numeric alternatives exist but should be manually verified.
- No manual 400% browser zoom audit for image tool pages.
- Axe automated checks cannot detect all cognitive/keyboard usability issues; target-size touch accuracy on physical devices is unverified.
- Pointer drag interactions are mouse/touch only by design; keyboard users edit numeric fields. A fully keyboard-operable graphical crop box is not implemented.
- Phase 4 image flows were not run in Firefox/WebKit screen readers or physical mobile Safari/Chrome.
