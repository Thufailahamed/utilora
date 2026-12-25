# Image Presets Registry

**Source of truth:** `packages/image-engine/presets.ts` \
**Current version:** `2026.12.21` (`PRESET_REGISTRY_VERSION`)

Both social and passport presets are code-defined, versioned data consumed by the engine, tool schemas/UI labels and tests. Changing dimensions or adding presets requires updating this registry, adding/updating tests, and bumping the version.

## 1. Social media presets (27)

| Platform   | Preset IDs (dimensions)                                                                                                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instagram  | `instagram-post-square` 1080×1080; `instagram-post-portrait` 1080×1350; `instagram-post-tall` 1080×1440; `instagram-post-landscape` 1080×566; `instagram-story` 1080×1920; `instagram-profile` 1080×1080 |
| Facebook   | `facebook-profile` 320×320; `facebook-cover` 851×315; `facebook-link` 1200×630; `facebook-story` 1080×1920                                                                                               |
| YouTube    | `youtube-thumbnail-hd` 1280×720; `youtube-thumbnail-4k` 3840×2160; `youtube-shorts` 1080×1920; `youtube-banner` 2560×1440; `youtube-profile` 800×800                                                     |
| TikTok     | `tiktok-video` 1080×1920; `tiktok-square` 1080×1080                                                                                                                                                      |
| LinkedIn   | `linkedin-profile` 400×400; `linkedin-cover` 1584×396; `linkedin-company-cover` 1512×256; `linkedin-post` 1200×627                                                                                       |
| Pinterest  | `pinterest-pin` 1000×1500                                                                                                                                                                                |
| X          | `x-header` 1500×500; `x-profile` 400×400; `x-post` 1600×900                                                                                                                                              |
| Open Graph | `open-graph` 1200×630                                                                                                                                                                                    |
| WhatsApp   | `whatsapp-status` 1080×1920                                                                                                                                                                              |

These are practical export dimensions; platforms can change recommendations. The tool UI labels presets as versioned convenience sizing, not official platform guarantees.

## 2. Passport / visa presets (8)

| Preset             | ID                   | Size (mm)            | Head height range (mm) | Official source (verified 2026-12-21) |
| ------------------ | -------------------- | -------------------- | ---------------------- | ------------------------------------- |
| US passport        | `us-passport`        | 50.8 × 50.8 (2×2 in) | 25–35                  | travel.state.gov                      |
| UK passport        | `uk-passport`        | 35 × 45              | 29–34                  | gov.uk                                |
| Canada passport    | `canada-passport`    | 50 × 70              | 31–36                  | canada.ca                             |
| Australia passport | `australia-passport` | 35 × 45              | 32–36                  | passports.gov.au                      |
| India passport     | `india-passport`     | 35 × 45              | 31.5–36                | passportindia.gov.in                  |
| Sri Lanka passport | `sri-lanka-passport` | 35 × 45              | 31.5–36                | embassy source PDF                    |
| UAE passport       | `uae-passport`       | 35 × 45              | 31.5–36                | icp.gov.ae                            |
| Schengen visa      | `schengen-visa`      | 35 × 45              | 32–36                  | European Commission home-affairs      |

Each preset stores `sourceUrl` and `verifiedAt` date; the passport photo result shows the date. The tool is formatting assistance only and explicitly does **not** certify official compliance or measure face geometry.

## 3. Other registries

- `PHOTO_SHEET_SIZES`: 4×6 in, 5×7 in, A4, A5 with physical mm dimensions.
- `INSTAGRAM_GRID_LAYOUTS`: grid row/column options for tile planning.
- DPI presets in the passport tool: 300 and 600 DPI.

## 4. Tests

`tests/phase4-image-engine.test.ts` asserts version, non-duplicate IDs, positive dimensions, explicit platform/category labels, source URLs and verification dates on passport presets. `tests/phase4-image-tools.test.ts` exercises preset-driven tools; E2E asserts the verified date appears in passport results.
