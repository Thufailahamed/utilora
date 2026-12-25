# Utilora Design System

**Status:** Canonical as of Phase 1 (2026-12-21).  
**Source of truth:** live website theme (`apps/web/app/globals.css`) mirrored by `packages/design-tokens/index.ts` and consumed by web, admin and mobile.

## 1. Brand and visual direction

Utilora’s visual identity is the existing neutral, ink-and-lime system that was live before Phase 1:

- Calm neutral surfaces, dark ink controls and a single lime accent.
- Confident, tightly tracked Geist typography.
- Rounded but restrained cards and controls (mostly 11–26px radii).
- Small dimensional category tiles that carry one established tone per category.
- The rotated asterisk mark with the lowercase `utilora` wordmark.
- The oversized `Letters` footer signature, used once at the end of the page.

Phase 1 did **not** introduce a new palette, font, logo, gradient family or visual language. It resolved inconsistencies by bringing documentation, mobile, admin and shared tokens into line with the live website.

## 2. Core palette

### Light theme

| Token                                  | Value                             | Use                                        |
| -------------------------------------- | --------------------------------- | ------------------------------------------ |
| `--bg`                                 | `#f7f7f7`                         | Page background                            |
| `--surface`                            | `#ffffff`                         | Cards, panels, inputs, header sheen        |
| `--surface-muted`                      | `#f1f1ef`                         | Table headers, quiet panels                |
| `--text`                               | `#121212`                         | Primary ink                                |
| `--muted`                              | `#626260`                         | Secondary copy and metadata                |
| `--line`                               | `#e5e5e5`                         | Default borders and dividers               |
| `--line-strong`                        | `#cfcfcb`                         | Hover/non-text borders                     |
| `--soft`                               | `#eaeaea`                         | Selected rows, quiet fills                 |
| `--accent`                             | `#d3fa72`                         | Brand highlight only                       |
| `--accent-soft`                        | `#eeffc4`                         | Soft highlight surfaces                    |
| `--accent-ink`                         | `#1c2408`                         | Text on accent                             |
| `--accent-deep`                        | `#52720f`                         | Accessible accent text (light theme)       |
| `--control`                            | `#1d1d1d`                         | Primary buttons, active chips, dark panels |
| `--control-text`                       | `#ffffff`                         | Text on control                            |
| `--danger` / `--success` / `--warning` | `#b42318` / `#166534` / `#8a4b0f` | Semantic states                            |
| `--focus`                              | `#557a12`                         | Focus ring (light)                         |

### Dark theme

| Token             | Value                 |
| ----------------- | --------------------- |
| `--bg`            | `#181818`             |
| `--surface`       | `#252525`             |
| `--surface-muted` | `#2d2d2c`             |
| `--text`          | `#f4f4f0`             |
| `--muted`         | `#b1b1ae`             |
| `--line`          | `#41413f`             |
| `--soft`          | `#333332`             |
| `--accent`        | `#d3fa72` (unchanged) |
| `--control`       | `#f3f3f0`             |
| `--control-text`  | `#1d1d1d`             |
| `--focus`         | `#d3fa72`             |

Theme resolution: `localStorage["utilora.theme"]` (`light` / `dark`) overrides `prefers-color-scheme`. An inline boot script sets `data-theme` before paint. Settings can also restore “System”. The web theme toggle, settings panel and mobile `PreferencesProvider` all write real persisted preferences.

### Existing category tones

Only the established tones are used. Planned categories reuse existing tones rather than adding new unrelated colors.

| Category                          | Tone                         |
| --------------------------------- | ---------------------------- |
| Converters / API / Learn / Career | `#425bff`                    |
| Text / Games                      | `#ff6937`                    |
| Developer / Studio / Video        | `#8656f5`                    |
| Files / Finance / Daily           | `#0eac81`                    |
| Image / Quizzes                   | `#ec4799`                    |
| Generators                        | `#bafa45` (dark ink on tile) |
| PDF / SHA-256 tile                | `#565866`                    |
| Base64 tile                       | `#da4b7d`                    |
| URL tile                          | `#06a8dc`                    |
| Templates                         | `#06a8dc`                    |
| Audio / Wellness                  | `#da4b7d`                    |
| Calculators / Studio / Default    | `#242424`                    |

## 3. Typography

- **Family:** Geist variable (`apps/web/app/fonts/geist-latin.woff2`; same asset copied into `apps/admin/app/fonts/`). Mobile uses the system font because Expo bundles no custom font package; hierarchy and tracking mirror Geist.
- **Display:** `h1` uses `clamp(40px, 5.3vw, 68px)` on shared pages; the homepage hero scales with the viewport (114px at 1440px wide); weight 520–530, letter spacing −0.06em to −0.072em.
- **Section headings:** 25–38px desktop, 19–24px mobile/tool panels, weight 560–700, tight tracking.
- **Body:** 15px/1.55, muted copy 13–15px.
- **Eyebrow / mono labels:** 10.5–13px uppercase or monospace for metadata and code.
- **Code:** system monospace stack with 12–13px body in `.code-block`/`.code-output`.

## 4. Spacing, shape and elevation

- Layout shell: `min(100% - 48px, 1200px)`; header/footer inner width 1200–1280px; 32px gutters on narrow screens.
- Spacing rhythm: 4, 8, 12, 16, 24, 32, 48, 64px. Sections use `clamp(42px, 5.5vw, 68px)` top spacing.
- Radii: controls 10–14px; cards/panels 17–22px; hero/docs tiles 24–34px; chips and badges pill.
- Shadows: three restrained levels (`--shadow-sm`, `--shadow-md`, `--shadow-lg`). Cards rest at `--shadow-sm`; overlays/mega menus use `--shadow-lg`.
- Focus: 3px outline using `--focus` with 3px offset; inputs add a 3px soft ring.
- Touch target: 44px minimum on web/mobile controls.

## 5. Layout and navigation patterns

- Sticky clear header with a tool ticker, brand, left-aligned primary nav, and search, account menu and workspace button on the right.
- Mega menus: full-width sheet with two or three columns of rows (icon, name, one-line description). Planned pages sit under an “In development” column title and are not presented as working tools.
- Mobile web drawer: full-width dark sheet under the header bar with live categories by group, more links and the appearance control. Workspace and search stay in the bar.
- Command palette: 720px dialog opened from header/hero/mobile search or Ctrl/Cmd+K. Grouped listbox with active highlight, keyboard navigation and masked result actions.
- Docs/Agent/Admin sidebars: grouped text links with a single dark active pill. On narrow screens they collapse into horizontal scrollers or a `<details>` navigation disclosure.
- Cards: consistent 1px border, 20–22px radius, subtle hover lift, dark title and muted description. Tool cards carry one 50px tone tile and at most a low-key metadata row (category, platforms, local status).

## 6. Motion

- Homepage headlines and the footer wordmark gain font weight under the pointer (`weight-text.tsx`).
- Hover feedback is limited to small translations, icon nudges/rotations and border/shadow changes.
- Skeleton loading, spinner, indeterminate progress bar and toast entry are the only functional animations.
- `prefers-reduced-motion: reduce` disables all animation/transition durations and smooth scrolling. The in-app “Reduce motion” setting sets `data-reduce-motion="true"` with the same effect.

## 7. Platform mapping

| Surface | Implementation                                                                                                                                                                                                                |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web     | CSS custom properties, `.button/.chip/.badge/.panel/.tool-card/.data-table` etc.; Lucide icons; Geist                                                                                                                         |
| Admin   | `apps/admin/app/globals.css` mirrors the same semantic variables and typography; inline SVG asterisk mark; no extra icon dependency                                                                                           |
| Mobile  | `@utilora/design-tokens` → `apps/mobile/theme.ts` (`lightTheme`/`darkTheme`, category tones). RN components use inline token colors, 16px screen gutters, 20px cards, 46–54px controls, custom geometric tab icons (no emoji) |

## 8. Rules for future work

1. Consume `@utilora/design-tokens` or the existing CSS variables; do not introduce a second palette.
2. Keep category tones in `packages/tool-registry/categories.ts` and `@utilora/design-tokens`.
3. Use the asterisk mark + lowercase wordmark; do not redesign the logo.
4. Build states from the shared components in `docs/COMPONENT_LIBRARY.md` before adding another variant.
5. Never use color alone for status; pair semantic color with text/badge labels.
6. Never show unconfigured features as active controls; use the boundary pattern (callout + explanation + link to available alternative).
7. See `AGENTS.md` for mandatory engineering constraints.

## Animated category shortcuts

The homepage lives in `components/home/*`. In order: hero and card board (`hero-stage.tsx`), feature tour (`features.tsx`), film (`film.tsx`), live cards (`bench.tsx`), category wheel (`tool-wheel.tsx`), search keyboard (`keyboard.tsx`) and file route (`file-route.tsx`). `hero-stage.css` and `tour.css` style the first three under `.hm`; `home.css` styles the rest under `.ut`. The live cards run real registry tools through `@utilora/tool-runtime`; never replace their results with fixed text.

The hero (`hero-stage.tsx`, `hero-stage.css`) is a centred two-line headline whose letters flip to coloured symbols under the pointer (`scramble.ts`), a strip of category links, and a board of twelve tilted picture cards on a diamond floor with notes, drawn arrows and one large striped link. `board-data.ts` groups the artwork into four colour families; the board moves through them, and the colour and pause buttons control that. The lower edge of the window and the board's sides dissolve in blur. Never show customer logos, ratings or activity here: the strip lists our own categories. Clips in `public/home` are encoded at 60 fps, because Chrome slows a page's animation to the frame rate of a playing video.

`home-cursor.tsx` replaces the native cursor on the homepage with a tilting arrow or hand and a name chip (`You`, or the text of `data-cur`). It runs only for a fine pointer with motion allowed. Dragging and coasting share `motion.ts`, and every draggable card is also a plain link. The tour, film and wheel can be paused. System and in-app motion preferences turn off the cursor, loops and entrances. Artwork in `public/home` is original and rendered by `scripts/art/render-home-art.py`. The lime footer (`home/footer.css`) appears on every page.

### Design landing page

`/design` is the one page with an aurora. `components/design/aurora.ts` draws it in WebGL from the existing category tones, and `home-motion.tsx` bends it toward a mouse, moves the library pieces beside the headline, and lights and tilts the tiles. Styles live in `app/design/home.css` under `.dsn-home`, so `/home` and the collection pages keep the plain hero and tiles. The pieces are real resources and each links to its page. The shader dims itself behind the headline; keep that text at 4.5:1 or better when changing the colours. Motion stops off screen, with the pause button, and under system or in-app reduced motion. A CSS wash stands in when WebGL is missing or cannot keep up.

`/deals` and its sub pages use one idea: an offer is a ticket. An offer without a picture shows its price as the picture, in the category tone. `components/deals/look.tsx` holds `Head` (page title with light and a fan of offers from that page), `MiniDeal`, `StoreTile` and `SetTile`. `components/deals/motion.tsx` holds `DealsMotion`, one pointer listener for the whole section, and `DealsStage`, the drifting wall on `/deals`. Decorative copies of offers are hidden from screen readers and the tab order. Entrances use CSS scroll timelines, so browsers without them show the content at once. Styles live in `app/deals/look.css`; layout and controls stay in `deals.css`.

`/discover` shows every site as a browser window. The home page opens with a ring of real homepages that turns, can be dragged and can be paused; it gives way to results while someone searches. Page light and cover mats take their colour from the site's own screenshot (`--mat`). `components/home/pointer-light.tsx` lights and tilts the tiles of a whole section with one listener. The styles live in `apps/web/app/discover/look.css`. All of it rests under reduced motion.

`/design/collections` shares that sky and tile light. Its hero is a hand of prints, one per image collection, and each tile is a pile that deals itself out under the pointer. The tile's tone is the most vivid colour in its own pictures. Overlapping collections never show the same picture twice; `lead` in `lib/design-collections.ts` picks the top print. Styles live in `app/design/collections/collections.css`.

`/design/effects` uses the sky, the tile light and `components/effects/ring.tsx`: a curved wall of posters that drifts, spins when dragged and leans with a mouse. The wall is a pointer shortcut and is hidden from assistive technology, because the gallery below lists every effect. The gallery's one pause button rests the previews, the wall and the sky together through `data-paused`. Styles live in `app/design/effects/gallery.css`; single effect pages use only `effects.css`.

`/folders` uses the sky and the tile light too. Its fan of folders bobs, rises and turns toward a mouse, and the irises of "Three-Eyed Fuzz" follow it (`components/folders/shelf.tsx`; `EYES` holds their places in the 1024 px art, so update it if that art changes). The fan sits in a glass drawer front that holds search and collections. On hover a card fills with the blurred colours of its own folder. One pause button rests the fan and the sky. Styles live in `app/folders/home.css`; single folder pages use only `folders.css`.

`/templates` uses the sky, the tile light and `components/templates/sheet-wall.tsx`: a tilted wall of 20 real templates whose columns slide in opposite directions, lean with a mouse and slow under it. A sheet opens the same preview as its gallery card, so the wall is hidden from assistive technology. Categories and filters share one glass panel. Styles live in `app/templates/home.css` over the shared `gallery.css`.

`/gradients` has no aurora: a live studio gradient fills the hero from edge to edge. `LiveGradient bend` lets a mouse push the artwork through the `M` and `V` uniforms in `gradients/studio.ts`; previews, files and exports never set them, so their pixels do not change. Picking another artwork opens it in a circle from the click. `HoverLive` plays one studio card at a time under a mouse. Styles live in `app/gradients/home.css`; other gradient pages use only `gradients.css`.

The seven `/design/[category]` pages each open with their own hero. `components/design/heroes.tsx` holds textures, patterns and wallpapers: a material wall lit by a lamp that follows the mouse, a quilt of recoloured tiles that turn over, and screens that light the room with their wallpaper. `components/design/graphic-heroes.tsx` holds icons (a canvas field that swells and takes colour near the mouse), illustrations (stickers that can be pushed, dragged and thrown), fonts (a headline whose letters change family) and mockups (one picture on four devices, which can be the visitor's own file and is never uploaded). `useFrames` in `hero-parts.tsx` gives them all the same eased pointer, off-screen rest, pause and reduced-motion still. Artwork is picked by id in `app/design/[category]/page.tsx`. Styles live in that folder's `home.css` under `.dsn-rich`, and reuse the stage, search panel and card light from `app/gradients/home.css`.

### Workspace

`/workspace`, its sections, `/favorites` and `/recent` use the homepage's type and spacing through `WorkspaceFrame` and `workspace-page.css`. Each section has one colour, set by `[data-section]`, used for its overview tile, active tab and page banner. The section pictures are rendered by `scripts/art/render-workspace-art.py`, which reuses the homepage builders, and are decorative. Overview tiles show only counts and names read from this browser.

### Play

`/play` uses `app/play/play.css` (`pl-` classes). Each game category has one existing tone, set as `--tone` with a readable `--on` in `[data-cat]`. Card pictures are the game's real board framed on that tone, made by `apps/play-games/scripts/card-art.mjs`; do not draw stand-in art. The home page runs: headline, showcase (`components/play/showcase.tsx`), category tiles, picks, the daily panel, rails, and mood cards.

Inside the games, `apps/play-games/scripts/skin.mjs` applies one look to the three shared families (`wavde`, `pixel`, `wg`) from `apps/play-games/sdk/{skin,pixel-skin,wg-skin}.css`: a ground of the category tone mixed into ink (`--tone`, `--depth`; the player's `--ground` uses the same mix), an ink `#1b1b1b` panel, Geist, pill controls and lime for the main action only. From 860px the board sits left and the scores and controls right; below that the board comes first. Rules open from "How to play" and never by themselves. Other games keep their own art. Edit the files in `sdk/`, then run `node scripts/skin.mjs`; never edit `games/` by hand.

On top of that, each type of game has a world in `sdk/worlds.css`, chosen by `themeOf` (`skin.mjs` for the games, `apps/web/lib/play/theme.ts` for the player frame): dice games are a slot machine, cards a casino table, arcade a cabinet, board games a wooden table, puzzles a cutting mat with a notepad, brain games a blueprint, word games a chalkboard, sports a stadium scoreboard. These worlds may use their own materials and main-button color; the rest of the site may not. A world only sets the `--w-` variables plus its own details, and must keep text readable and honor reduced motion.

### Tech

`/tech` uses `tc-` classes in `app/tech/tech.css` on top of the shared `gradients.css` type and spacing. `app/tech/look.css` and `components/tech/look.tsx` add the look: the home page has the aurora of `/design` with floating product photos, every other page has a soft glow that follows the pointer and a fan of photos beside its heading, and cards tilt and light up at the edge. All of it rests with reduced motion. Products without a licensed photo show one of a similar model or of the same kind (`lib/tech/examples.ts`), with a label that says so. Their own page adds a small drawing made from their specifications (`components/tech/art.tsx`). Bars use one blue for size. Pages that compare several things use `--s1` to `--s6` in fixed order, with a visible name beside each mark. Lime stays for the main action.

### Finance

`/finance`, `/topics/finance/*` and the Finance calculators use `fin-` classes in `components/finance/finance.css`. Each topic has one icon and one category tone (`lib/finance/topics.ts`), set as `--tone`; use `--tone-text` for text in that color. The home page has the aurora of `/design` and a small live calculator (`live.tsx`, `live-modes.ts`) that calls the shared Finance engine. The other pages have a soft glow that follows the pointer. Every drawing (`art.tsx`) and every figure on a card is the result of a registry example (`lib/finance/examples.ts`); never type one in by hand. Calculators open with their example already worked out and marked as the example, and it is not added to the recent calculations.

### Calculators

`/calculators`, `/topics/calculators/*` and the calculators share the Finance look: the same `fin-` classes, `ToolRows`, `TopicTiles`, `FinanceFinder` and `FinanceTopicHead`, with topic icons and tones in `lib/finance/topics.ts`. `components/calculators/` holds what is its own: a working keypad and graph (`pad.tsx`, `calc.ts`) that use the expression parser of the shared engine, and drawings to scale from registry examples (`art.tsx`). Cards show the formula and the example answer (`lib/calculators/examples.ts`). Large topics are split into the formula families of the engine. As in Finance, calculators open with their example worked out and marked as the example.

### Site header

`components/site-header.tsx`, `components/header/mega-menu.tsx` and `components/header/header.css` own the header on every page. A 20px dark ticker of real tool names (decorative, `aria-hidden`) sits above a 60px bar with no fill: a layered blur (`.sh-melt`) softens content passing under it. An open menu sets `--sheet` to its own height; `.sh-sheet` and `.sh-soft` pull the page color down and melt it into the page. Menu rows come from `lib/navigation.ts`. The theme toggle lives in the account menu on desktop and in the drawer on small screens. Below 1040px the menus are replaced by a dark drawer under the bar, in both themes. Only list planned features as "In development" while they are unpublished.
