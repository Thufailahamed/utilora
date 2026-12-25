# Phase 13 Advertising Placement Screenshots

Captured from the built website with the **development placeholder provider** so no live AdSense script, request, impression or click is generated. All canonical placements are temporarily enabled for these previews; in production the defaults are off unless configured, consented and authorized.

| #   | Screenshot                                  | Placement                   | Format                          | Template / Viewport                                              |
| --- | ------------------------------------------- | --------------------------- | ------------------------------- | ---------------------------------------------------------------- |
| 01  | `01-homepage_between_sections-desktop.png`  | `homepage_between_sections` | Responsive display              | Homepage · 1440×1000                                             |
| 02  | `02-category_desktop_sidebar-desktop.png`   | `category_desktop_sidebar`  | Desktop sidebar                 | Tools directory · 1440×1000                                      |
| 03  | `03-category_infeed-desktop.png`            | `category_infeed`           | In-feed                         | Tools directory grid after 8th tool · 1440×1000                  |
| 04  | `04-category_below_content-desktop.png`     | `category_below_content`    | Responsive display              | PDF category bottom · 1440×1000                                  |
| 05  | `05-tool_desktop_sidebar-wide-desktop.png`  | `tool_desktop_sidebar`      | Fixed desktop sidebar (≥1880px) | Percentage calculator · 1920×1080                                |
| 06  | `06-tool_below_result-desktop.png`          | `tool_below_result`         | Responsive display              | Percentage calculator below workspace/result · 1440×1000         |
| 07  | `07-tool_related_content-desktop.png`       | `tool_related_content`      | In-content                      | Percentage calculator after FAQ before related tools · 1440×1000 |
| 08  | `08-article_incontent-desktop.png`          | `article_incontent`         | In-content / in-article         | Blog article between sections · 1440×1000                        |
| 09  | `09-article_end-desktop.png`                | `article_end`               | Responsive display              | Blog article after content · 1440×1000                           |
| 10  | `10-mobile_anchor-mobile.png`               | `mobile_anchor`             | Dismissible anchor overlay      | Homepage · 390×844                                               |
| 11  | `11-developer_docs_article_end-desktop.png` | `article_end`               | Responsive display              | Developer documentation · 1440×1000                              |
| 12  | `12-pdf_tool_below_result-desktop.png`      | `tool_below_result`         | Responsive display              | PDF tool page · 1440×1000                                        |

Recreate with:

```bash
# Start the built web app on port 5487, then:
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
MONETIZATION_BASE_URL="http://127.0.0.1:5487" \
node scripts/capture-monetization-screenshots.mjs
```
