# Social Media, Passport Photos and Practical Image Tools

**Group G (6 tools):** `passport_photo`, `social_media_resizer`, `youtube_thumbnail`, `instagram_grid`, `profile_picture`, `favicon_generator`. All local and published.

## 1. Tools

### `social_media_resizer` — `/image/social-media-resizer`

- Resizes/crops to versioned presets from `SOCIAL_PRESETS` in `packages/image-engine/presets.ts` (commercial/platform presets plus open-graph and custom dimensions), with fit/background/format/quality settings.
- Single image downloads directly; multiple files produce a ZIP (`social-resized.zip` naming derived from tool output) with per-file success/failure reporting.
- Presets are convenience dimensions, not claims of platform endorsement; verify current platform specs before publishing.

### `passport_photo` — `/image/passport-photo`

- Uses versioned `PASSPORT_PRESETS` (US, UK, Canada, Australia, India, Sri Lanka, UAE, Schengen visa + custom mm dimensions) with head-height ranges and official source URLs verified 2026-12-21.
- Settings: preset, custom mm width/height, DPI (300/600), output mode (`photo` or `sheet`), copies, zoom/offset positioning, background mode (keep or solid), background color/removal option.
- `photo` mode exports one print-ready crop; `sheet` mode repeats it on a 4×6, 5×7, A4 or A5 sheet at chosen DPI. Result summary reports sheet size, copies and preset verification date.
- **Not official compliance verification:** no facial geometry validation or biometric checks are performed; users must verify against current authority requirements.

### `youtube_thumbnail` — `/image/youtube-thumbnail`

- Exports a real 1280×720 JPG/PNG with original Utilora template styling and optional title text; no copyrighted logos, channel art or scraped assets.
- Title text auto-fits; inspect the preview before upload. Not a guarantee of platform acceptance.

### `instagram_grid` — `/image/instagram-grid`

- Aspect-corrects the source then slices it into rows × columns tiles (1–12 per axis, within pixel caps) with optional overlap; returns a ZIP of row-major tiles (PNG/JPG/WebP configurable).
- Designed for grid planning; it slices pixels rather than uploading/posting to Instagram.

### `profile_picture` — `/image/profile-picture`

- Produces circular/square avatar crops sized for profile images (PNG/WebP alpha supported) from a source photo using center/aspect crop and resizing.
- No face detection or automatic subject centering; users position/crop via preview.

### `favicon_generator` — `/image/favicon-generator`

- Generates a valid multi-size ICO (16/32/48/64 px PNG entries with directory offsets) via `encodeIco`, plus PNG sizes (16–512), WebP, `site.webmanifest`, a README/HTML snippet and a JSON metadata manifest in `favicon-package.zip`.
- The result renderer shows the HTML `<link>` snippet and file list; `inspectIco` validates the ICO structure before packaging.

## 2. Privacy and limits

- All inputs stay local; no social platform API, upload, login or posting is integrated.
- Pixel caps and file caps (16 MB each) apply; bulk social resizing accepts up to 20 files sequentially.
- Metadata is not copied into re-encoded outputs.

## 3. Tests

Engine tests cover presets, sheets, thumbnails, grid splitting and favicon packages; tool tests cover every tool example and ICO/manifest structure. Playwright verifies passport sheet, social custom resize, YouTube thumbnail and favicon ZIP with HTML snippet; screenshots are stored in `docs/screenshots/phase4/`.
