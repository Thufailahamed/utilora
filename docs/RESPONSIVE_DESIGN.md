# Responsive Design

## 1. Breakpoints

| Range       | Web behaviour                                                                                                                                                                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ≥1181px     | Full 1200px content shell, 3–4 column tool grids, 3-col docs layout with TOC, 6-column footer, full mega menus                                                                                                                                             |
| 1041–1180px | Search trigger collapses to icon, footer 3 columns, docs TOC hidden (2-column docs)                                                                                                                                                                        |
| 901–1040px  | Desktop nav hidden; mobile header (menu/search icons), quick tool grids 3 cols, category/trust grids 2–4 cols, pricing 2 cols                                                                                                                              |
| 761–900px   | Main width `100% - 32px`; page headers stack; workspace/account/filter sidebars become top/horizontal; home hero single column; docs mobile details nav; tool workbench/playground stack; footer 3 cols                                                    |
| ≤760px      | Section headings wrap actions; mobile filter toggle appears; tool grid 2 cols (helpers) or 1 col; category/collection grids 1 col; tool page stacks; form grid 1 col; footer 2 cols; dialogs anchor bottom; docs/search tables scroll in focusable regions |
| ≤520px      | Tool grids single column; metric grids single column at 430–520 where needed; quick tiles stack; smaller brand mark; hero keys hints hidden                                                                                                                |
| ≤360px      | Narrower shell gutters and slightly smaller header controls/brand                                                                                                                                                                                          |

Admin: 2-column shell >980px; single-column shell with horizontal sidebar strip ≤980px; stat grid 2 cols then 1 col ≤460px; card/form grids single column ≤720px.

Native: iPhone 402×874 simulator tested; tablet support flag enabled in `app.json`; all cards use flexible widths, detail grids wrap, workspaces use horizontal scrolling chips; larger Android/iOS small-phone layouts not exhaustively device-tested.

## 2. Automated overflow tests

`e2e/responsive.spec.ts` runs Playwright at **320, 375, 390, 430, 768, 1024, 1280, 1440, 1920px** across:

- `/`
- `/tools`
- `/calculators`
- `/calculators/percentage`
- `/search?q=percent`
- `/developers`
- `/agents`
- `/pricing`
- `/explore`
- `/topics/calculators/everyday`
- `/roadmap`

It asserts `document.documentElement.scrollWidth <= window.innerWidth + 1` for every width/path combination; final website-first run: **11 paths × 9 widths = 99 combinations per project, 198 total across desktop + mobile projects, 0 failures**.

## 3. Issues found and fixed during Phase 1 QA

1. **320px homepage:** section heading + “Explore all divisions” action exceeded viewport → section headings wrap on ≤760px and actions can move below.
2. **≤430px `/developers`:** code blocks in two-column support grid had intrinsic min-content width (~644px) blowing out the grid → grid children set `min-width: 0`, code blocks constrained with internal horizontal scroll.
3. **≤390px `/agents`:** same code-block/grid overflow in support grid → same global fix.
4. **Mobile tools filters inaccessible:** filter panel defaulted closed on ≤760px while the “Filters” toggle remained `display:none`, and category group was hidden on mobile → toggle now displays and all filter groups (including categories) are available.
5. **Mobile admin nav:** sidebar becomes horizontal scroll strip so all groups remain reachable without overflow (admin overview verified at 390px).
6. **Native result header clipping:** “Processed on device” badge overflowed result header on iPhone → shortened badge to “On device”.
7. **Workspace/account/doc sidebars:** converted to horizontal scrollers or `<details>` navigation instead of shrinking into unusable columns.

## 4. Component-level responsive rules

- **Header:** full desktop mega menu >1040px; mobile search/menu buttons ≤1040px; drawer `min(430px, 100vw)`.
- **Hero:** 2-col with artwork ≥901px, single col ≤900px with artwork hidden on web mobile; heading sizes clamp with viewport.
- **Tool workbench:** 2-col grid ≥901px, stacked ≤900px; converter selects stack and swap rotates on ≤760px; diff panels stack.
- **Tools directory:** sidebar 252px + content >900px; filter panel full width with 2/3-col grid 761–900px; collapsed toggle panel ≤760px.
- **Category pages:** hero side stacks ≤760px; task grid auto-fit; preview/related grids 2 cols ≤900px then 1 col ≤760px.
- **Tables:** always inside horizontally scrollable focusable `.table-wrap`; key-value `<dl>` stacks on ≤720px admin.
- **Dialogs:** centered card desktop; bottom-sheet style padding ≤760px; command dialog aligned top on mobile.
- **Footer:** 6 → 3 → 2 columns; signature scales with `vw`.
- **Mobile native:** screen gutters 16px; cards 20px radius; action rows wrap; horizontal chip/tab rows for dense filters; tool result metrics wrap at ~47% basis.

## 5. Responsive website & PWA (website-first mobile experience)

Native iOS/Android development is deferred. The responsive website and installable PWA are the current mobile experience:

- **Manifest** (`app/manifest.ts`): standalone display, `start_url`/scope `/`, lang/dir, categories, 192×192, 512×512 and 1024×1024 icons derived from the existing brand icon, and shortcuts to `/tools`, `/workspace` and `/developers`. Layout adds `appleWebApp` metadata and an apple touch icon.
- **Offline cache** (`app/sw.js/route.ts`): cache `utilora-public-v3` includes populated subcategory routes as well as live categories, tools, collections and public docs; E2E verifies a visited subcategory page reopens and renders offline.
- **Mobile browser controls:** existing responsive drawer, search, touch-friendly tool workbench, file picker and workspace managers remain unchanged; new subcategory and roadmap pages reuse the existing responsive grid/panel classes and pass the overflow matrix at 320–1920px.
- **Deferred native app:** `apps/mobile` preserved; see [FUTURE_MOBILE_DEVELOPMENT.md](FUTURE_MOBILE_DEVELOPMENT.md). No native screens were redesigned for this update.

## 6. Remaining responsive verification gaps

- Browser engine coverage: Playwright ran with installed Google Chrome (Chromium) only; Firefox and Safari/WebKit were not available in the environment and remain unverified.
- Physical mobile devices, tablets and landscape orientations were not exhaustively tested.
- Zoom/reflow at 400% and Windows High Contrast were not manually tested.
- Very large admin tables (3,500+ tools) rely on pagination (8–10 rows/page) and horizontal scroll; virtualization is not implemented in admin.
