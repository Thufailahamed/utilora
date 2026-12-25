/**
 * Versioned social-media dimension presets and passport/ID photo requirements.
 * Verified against official platform/authority pages on 2026-12-21.
 * Platforms and authorities change requirements; UI must keep source links and
 * the verification date visible and never promise acceptance.
 */

export const PRESET_REGISTRY_VERSION = "2026.12.21";

export type SocialPresetCategory =
  "profile" | "post" | "story" | "cover" | "thumbnail" | "banner" | "pin";

export type SocialPreset = {
  id: string;
  platform:
    | "Instagram"
    | "Facebook"
    | "YouTube"
    | "TikTok"
    | "LinkedIn"
    | "Pinterest"
    | "X"
    | "WhatsApp"
    | "Open Graph";
  label: string;
  category: SocialPresetCategory;
  width: number;
  height: number;
  /** Safe-area fractions (0-1) of width/height that stay visible on most devices. */
  safeArea?: { top: number; bottom: number; left: number; right: number };
  note: string;
  source: string;
  verifiedAt: string;
};

export const SOCIAL_PRESETS: readonly SocialPreset[] = [
  {
    id: "instagram-post-square",
    platform: "Instagram",
    label: "Instagram post — square (1:1)",
    category: "post",
    width: 1080,
    height: 1080,
    note: "Square feed post; stays sharp in the profile grid.",
    source: "https://help.instagram.com/1631821640426723",
    verifiedAt: "2026-12-21",
  },
  {
    id: "instagram-post-portrait",
    platform: "Instagram",
    label: "Instagram post — portrait (4:5)",
    category: "post",
    width: 1080,
    height: 1350,
    note: "Instagram accepts feed posts from 1.91:1 up to 3:4 (1080 × 1440 max); 4:5 is the common tall feed format.",
    source: "https://help.instagram.com/1631821640426723",
    verifiedAt: "2026-12-21",
  },
  {
    id: "instagram-post-tall",
    platform: "Instagram",
    label: "Instagram post — tall (3:4)",
    category: "post",
    width: 1080,
    height: 1440,
    note: "Tallest feed ratio accepted by Instagram (3:4).",
    source: "https://help.instagram.com/1631821640426723",
    verifiedAt: "2026-12-21",
  },
  {
    id: "instagram-post-landscape",
    platform: "Instagram",
    label: "Instagram post — landscape (1.91:1)",
    category: "post",
    width: 1080,
    height: 566,
    safeArea: { top: 0, bottom: 0, left: 0, right: 0 },
    note: "Widest feed ratio accepted by Instagram (1.91:1).",
    source: "https://help.instagram.com/1631821640426723",
    verifiedAt: "2026-12-21",
  },
  {
    id: "instagram-story",
    platform: "Instagram",
    label: "Instagram Story / Reel cover (9:16)",
    category: "story",
    width: 1080,
    height: 1920,
    safeArea: { top: 0.14, bottom: 0.2, left: 0.05, right: 0.05 },
    note: "9:16 story canvas. Keep key text away from the top and bottom interface overlays.",
    source:
      "https://www.facebook.com/business/ads-guide/update/image/instagram-story",
    verifiedAt: "2026-12-21",
  },
  {
    id: "instagram-profile",
    platform: "Instagram",
    label: "Instagram profile picture (circle-safe)",
    category: "profile",
    width: 1080,
    height: 1080,
    safeArea: { top: 0.08, bottom: 0.08, left: 0.08, right: 0.08 },
    note: "Instagram does not publish an official profile pixel size; 1080 × 1080 stays sharp and is displayed as a circle.",
    source: "https://help.instagram.com/1631821640426723",
    verifiedAt: "2026-12-21",
  },
  {
    id: "facebook-profile",
    platform: "Facebook",
    label: "Facebook Page profile picture",
    category: "profile",
    width: 320,
    height: 320,
    note: "Facebook Page profile upload is 320 × 320 and is shown as a circle.",
    source: "https://www.facebook.com/help/125379114252045",
    verifiedAt: "2026-12-21",
  },
  {
    id: "facebook-cover",
    platform: "Facebook",
    label: "Facebook Page cover photo",
    category: "cover",
    width: 851,
    height: 315,
    safeArea: { top: 0.08, bottom: 0.08, left: 0.12, right: 0.12 },
    note: "Facebook states 851 × 315 loads fastest on Page covers (minimum 400 × 150). Phones and computers crop differently.",
    source: "https://www.facebook.com/help/125379114252045",
    verifiedAt: "2026-12-21",
  },
  {
    id: "facebook-link",
    platform: "Facebook",
    label: "Facebook link preview image",
    category: "post",
    width: 1200,
    height: 630,
    note: "Meta recommends 1200 × 630 (1.91:1) for shared link previews.",
    source: "https://developers.facebook.com/docs/sharing/webmasters/images/",
    verifiedAt: "2026-12-21",
  },
  {
    id: "facebook-story",
    platform: "Facebook",
    label: "Facebook Story (9:16)",
    category: "story",
    width: 1080,
    height: 1920,
    safeArea: { top: 0.14, bottom: 0.2, left: 0.05, right: 0.05 },
    note: "9:16 story canvas; Meta ad guidance uses the same ratio.",
    source:
      "https://www.facebook.com/business/ads-guide/update/image/facebook-story",
    verifiedAt: "2026-12-21",
  },
  {
    id: "youtube-thumbnail-hd",
    platform: "YouTube",
    label: "YouTube thumbnail — 1280 × 720",
    category: "thumbnail",
    width: 1280,
    height: 720,
    note: "Common 16:9 export. YouTube recommends up to 3840 × 2160, minimum width 640 px, JPG or PNG.",
    source: "https://support.google.com/youtube/answer/72431",
    verifiedAt: "2026-12-21",
  },
  {
    id: "youtube-thumbnail-4k",
    platform: "YouTube",
    label: "YouTube thumbnail — 3840 × 2160 (4K)",
    category: "thumbnail",
    width: 3840,
    height: 2160,
    note: "YouTube's current recommended maximum thumbnail size (16:9, 16:9 JPG/PNG, ≤ 50 MB).",
    source: "https://support.google.com/youtube/answer/72431",
    verifiedAt: "2026-12-21",
  },
  {
    id: "youtube-shorts",
    platform: "YouTube",
    label: "YouTube Shorts thumbnail (9:16)",
    category: "story",
    width: 1080,
    height: 1920,
    safeArea: { top: 0.1, bottom: 0.18, left: 0.05, right: 0.05 },
    note: "9:16 still for Shorts; YouTube lists 2160 × 3840 as the maximum 9:16 recommendation.",
    source: "https://support.google.com/youtube/answer/72431",
    verifiedAt: "2026-12-21",
  },
  {
    id: "youtube-banner",
    platform: "YouTube",
    label: "YouTube channel banner",
    category: "banner",
    width: 2560,
    height: 1440,
    safeArea: { top: 0.3, bottom: 0.3, left: 0.2, right: 0.2 },
    note: "Recommended 2560 × 1440, minimum 2048 × 1152, ≤ 6 MB. Keep text inside the central safe area (1235 × 338 at minimum size).",
    source: "https://support.google.com/youtube/answer/2972003",
    verifiedAt: "2026-12-21",
  },
  {
    id: "youtube-profile",
    platform: "YouTube",
    label: "YouTube channel picture",
    category: "profile",
    width: 800,
    height: 800,
    note: "Shown as a circle at 98 × 98; 800 × 800 stays sharp. Up to 15 MB, no animated GIFs.",
    source: "https://support.google.com/youtube/answer/2972003",
    verifiedAt: "2026-12-21",
  },
  {
    id: "tiktok-video",
    platform: "TikTok",
    label: "TikTok vertical cover (9:16)",
    category: "story",
    width: 1080,
    height: 1920,
    safeArea: { top: 0.12, bottom: 0.22, left: 0.05, right: 0.18 },
    note: "9:16 vertical cover; keep captions clear of the right-side action buttons and bottom caption area.",
    source: "https://ads.tiktok.com/help/article/video-ad-specifications",
    verifiedAt: "2026-12-21",
  },
  {
    id: "tiktok-square",
    platform: "TikTok",
    label: "TikTok square post (1:1)",
    category: "post",
    width: 1080,
    height: 1080,
    note: "Square in-feed image post.",
    source: "https://ads.tiktok.com/help/article/image-ad-specifications",
    verifiedAt: "2026-12-21",
  },
  {
    id: "linkedin-profile",
    platform: "LinkedIn",
    label: "LinkedIn profile photo",
    category: "profile",
    width: 400,
    height: 400,
    note: "LinkedIn recommends at least 400 × 400; shown as a circle.",
    source: "https://www.linkedin.com/help/linkedin/answer/a563309",
    verifiedAt: "2026-12-21",
  },
  {
    id: "linkedin-cover",
    platform: "LinkedIn",
    label: "LinkedIn profile background",
    category: "cover",
    width: 1584,
    height: 396,
    note: "LinkedIn's current 4:1 profile background size (under 8 MB).",
    source: "https://www.linkedin.com/help/linkedin/answer/a563309",
    verifiedAt: "2026-12-21",
  },
  {
    id: "linkedin-company-cover",
    platform: "LinkedIn",
    label: "LinkedIn Company Page cover",
    category: "cover",
    width: 1512,
    height: 256,
    note: "LinkedIn Company Page cover size (up to 3 MB).",
    source: "https://www.linkedin.com/help/linkedin/answer/a563309",
    verifiedAt: "2026-12-21",
  },
  {
    id: "linkedin-post",
    platform: "LinkedIn",
    label: "LinkedIn post image (1.91:1)",
    category: "post",
    width: 1200,
    height: 627,
    note: "LinkedIn shared link/post image; accepts ratios from 3:1 to 4:5, recommends width 1080.",
    source: "https://www.linkedin.com/help/linkedin/answer/a563309",
    verifiedAt: "2026-12-21",
  },
  {
    id: "pinterest-pin",
    platform: "Pinterest",
    label: "Pinterest standard Pin (2:3)",
    category: "pin",
    width: 1000,
    height: 1500,
    note: "Standard 2:3 Pin; Pins taller than 2:3 can be cut off in the feed.",
    source:
      "https://help.pinterest.com/en/business/article/pinterest-product-specs",
    verifiedAt: "2026-12-21",
  },
  {
    id: "x-header",
    platform: "X",
    label: "X profile header (3:1)",
    category: "cover",
    width: 1500,
    height: 500,
    safeArea: { top: 0.12, bottom: 0.12, left: 0.08, right: 0.08 },
    note: "X recommends 1500 × 500; about 60 px at the top and bottom may be cropped on some displays.",
    source:
      "https://help.x.com/en/managing-your-account/common-issues-when-uploading-profile-photo",
    verifiedAt: "2026-12-21",
  },
  {
    id: "x-profile",
    platform: "X",
    label: "X profile photo",
    category: "profile",
    width: 400,
    height: 400,
    note: "X recommends 400 × 400, up to 2 MB.",
    source:
      "https://help.x.com/en/managing-your-account/common-issues-when-uploading-profile-photo",
    verifiedAt: "2026-12-21",
  },
  {
    id: "x-post",
    platform: "X",
    label: "X post image (16:9)",
    category: "post",
    width: 1600,
    height: 900,
    note: "Common 16:9 post size; X publishes no official organic size, so this is a practical export preset.",
    source:
      "https://help.x.com/en/managing-your-account/common-issues-when-uploading-profile-photo",
    verifiedAt: "2026-12-21",
  },
  {
    id: "open-graph",
    platform: "Open Graph",
    label: "Website link preview (Open Graph)",
    category: "post",
    width: 1200,
    height: 630,
    note: "Widely supported 1.91:1 Open Graph image for link previews across social platforms.",
    source: "https://ogp.me/",
    verifiedAt: "2026-12-21",
  },
  {
    id: "whatsapp-status",
    platform: "WhatsApp",
    label: "WhatsApp Status (9:16)",
    category: "story",
    width: 1080,
    height: 1920,
    safeArea: { top: 0.08, bottom: 0.12, left: 0.05, right: 0.05 },
    note: "Full-screen vertical status image; WhatsApp does not publish a strict image pixel size.",
    source: "https://faq.whatsapp.com/status",
    verifiedAt: "2026-12-21",
  },
] as const;

export type PassportPreset = {
  id: string;
  country: string;
  document: string;
  widthMm: number;
  heightMm: number;
  widthPx300: number;
  heightPx300: number;
  dpi: number;
  headHeightMm: { min: number; max: number };
  faceHeightPercent?: { min: number; max: number };
  background: string;
  backgroundHex: string;
  printSheet: { widthMm: number; heightMm: number };
  note: string;
  source: string;
  verifiedAt: string;
};

export const PASSPORT_PRESETS: readonly PassportPreset[] = [
  {
    id: "us-passport",
    country: "United States",
    document: "Passport / visa (2 × 2 in)",
    widthMm: 50.8,
    heightMm: 50.8,
    widthPx300: 600,
    heightPx300: 600,
    dpi: 300,
    headHeightMm: { min: 25, max: 35 },
    background: "Plain white or off-white",
    backgroundHex: "#ffffff",
    printSheet: { widthMm: 101.6, heightMm: 152.4 },
    note: "Head 25–35 mm (1 to 1⅜ in) from chin to top of head. US visa digital uploads commonly accept 600 × 600 to 1200 × 1200 px.",
    source: "https://travel.state.gov/en/passports/apply/help/photos.html",
    verifiedAt: "2026-12-21",
  },
  {
    id: "uk-passport",
    country: "United Kingdom",
    document: "Passport (35 × 45 mm)",
    widthMm: 35,
    heightMm: 45,
    widthPx300: 413,
    heightPx300: 531,
    dpi: 300,
    headHeightMm: { min: 29, max: 34 },
    background: "Plain cream or light grey",
    backgroundHex: "#f2f2ee",
    printSheet: { widthMm: 101.6, heightMm: 152.4 },
    note: "Printed size 35 × 45 mm; head 29–34 mm chin to crown. Online applications may ask for the uncropped original (at least 600 × 750 px).",
    source: "https://www.gov.uk/photos-for-passports/photo-requirements",
    verifiedAt: "2026-12-21",
  },
  {
    id: "canada-passport",
    country: "Canada",
    document: "Passport (50 × 70 mm)",
    widthMm: 50,
    heightMm: 70,
    widthPx300: 591,
    heightPx300: 827,
    dpi: 300,
    headHeightMm: { min: 31, max: 36 },
    background: "Plain white or light-coloured",
    backgroundHex: "#ffffff",
    printSheet: { widthMm: 101.6, heightMm: 152.4 },
    note: "Print size 50 × 70 mm; face 31–36 mm from chin to crown. Online renewal photos have separate digital rules from the photographer.",
    source:
      "https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-passports/photos.html",
    verifiedAt: "2026-12-21",
  },
  {
    id: "australia-passport",
    country: "Australia",
    document: "Passport (35 × 45 mm)",
    widthMm: 35,
    heightMm: 45,
    widthPx300: 413,
    heightPx300: 531,
    dpi: 300,
    headHeightMm: { min: 32, max: 36 },
    background: "Plain white or light grey",
    backgroundHex: "#f5f5f5",
    printSheet: { widthMm: 101.6, heightMm: 152.4 },
    note: "Australian Passport Office accepts 35–40 mm wide by 45–50 mm high; 35 × 45 mm is the common base. Head 32–36 mm chin to crown.",
    source: "https://www.passports.gov.au/passport-photos",
    verifiedAt: "2026-12-21",
  },
  {
    id: "india-passport",
    country: "India",
    document: "Passport (35 × 45 mm)",
    widthMm: 35,
    heightMm: 45,
    widthPx300: 413,
    heightPx300: 531,
    dpi: 300,
    headHeightMm: { min: 31.5, max: 36 },
    faceHeightPercent: { min: 80, max: 85 },
    background: "Plain white",
    backgroundHex: "#ffffff",
    printSheet: { widthMm: 101.6, heightMm: 152.4 },
    note: "Passport Seva specifies 4.5 × 3.5 cm with the face filling roughly 80–85% of the frame and no spectacles. Digital portal uploads may use 630 × 810 px.",
    source:
      "https://mportal.passportindia.gov.in/pdf/Guidelines_for_ICAO_Compliant_Photographs_for_Passport_Applications.pdf",
    verifiedAt: "2026-12-21",
  },
  {
    id: "sri-lanka-passport",
    country: "Sri Lanka",
    document: "Passport (35 × 45 mm)",
    widthMm: 35,
    heightMm: 45,
    widthPx300: 413,
    heightPx300: 531,
    dpi: 300,
    headHeightMm: { min: 31.5, max: 36 },
    faceHeightPercent: { min: 70, max: 80 },
    background:
      "Plain light colour (missions: white; local studios use light blue)",
    backgroundHex: "#ffffff",
    printSheet: { widthMm: 101.6, heightMm: 152.4 },
    note: "Overseas missions accept 35 × 45 mm prints with the face filling 70–80% of the frame and no spectacles. Inside Sri Lanka, authorised studios submit digital photos.",
    source:
      "https://stockholm.embassy.gov.lk/wp-content/uploads/2026/04/Photo-1.pdf",
    verifiedAt: "2026-12-21",
  },
  {
    id: "uae-passport",
    country: "United Arab Emirates",
    document: "Passport (35 × 45 mm)",
    widthMm: 35,
    heightMm: 45,
    widthPx300: 413,
    heightPx300: 531,
    dpi: 300,
    headHeightMm: { min: 31.5, max: 36 },
    faceHeightPercent: { min: 70, max: 80 },
    background: "Plain white",
    backgroundHex: "#ffffff",
    printSheet: { widthMm: 101.6, heightMm: 152.4 },
    note: "ICP's FAQ cites 3.5 × 4.5 cm on white; some u.ae pages list 45 × 55 mm, so confirm with the specific ICP service before printing. Face fills 70–80% of the frame.",
    source: "https://icp.gov.ae/en/faq/",
    verifiedAt: "2026-12-21",
  },
  {
    id: "schengen-visa",
    country: "Schengen visa / EU",
    document: "Schengen visa (35 × 45 mm)",
    widthMm: 35,
    heightMm: 45,
    widthPx300: 413,
    heightPx300: 531,
    dpi: 300,
    headHeightMm: { min: 32, max: 36 },
    faceHeightPercent: { min: 70, max: 80 },
    background: "Plain light colour (some countries require light grey)",
    backgroundHex: "#f4f4f4",
    printSheet: { widthMm: 101.6, heightMm: 152.4 },
    note: "ICAO-compliant 35 × 45 mm; face 70–80% of the frame. Individual consulates may add background or recency rules — check the consulate handling your application.",
    source:
      "https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy_en",
    verifiedAt: "2026-12-21",
  },
];

export function getSocialPreset(id: string) {
  return SOCIAL_PRESETS.find((preset) => preset.id === id);
}

export function getPassportPreset(id: string) {
  return PASSPORT_PRESETS.find((preset) => preset.id === id);
}

/** Common printable sheet sizes used by the passport photo tool. */
export const PHOTO_SHEET_SIZES = [
  {
    id: "4x6",
    label: "4 × 6 in (102 × 152 mm)",
    widthMm: 101.6,
    heightMm: 152.4,
  },
  {
    id: "5x7",
    label: "5 × 7 in (127 × 178 mm)",
    widthMm: 127,
    heightMm: 177.8,
  },
  { id: "a4", label: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297 },
  { id: "a5", label: "A5 (148 × 210 mm)", widthMm: 148, heightMm: 210 },
] as const;

export const INSTAGRAM_GRID_LAYOUTS = [
  { id: "3x3", columns: 3, rows: 3, tileSize: 1080 },
  { id: "3x1", columns: 3, rows: 1, tileSize: 1080 },
  { id: "3x2", columns: 3, rows: 2, tileSize: 1080 },
  { id: "3x4", columns: 3, rows: 4, tileSize: 1080 },
  { id: "2x1", columns: 2, rows: 1, tileSize: 1080 },
  { id: "2x2", columns: 2, rows: 2, tileSize: 1080 },
  { id: "4x4", columns: 4, rows: 4, tileSize: 1080 },
] as const;
