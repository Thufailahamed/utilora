import localFont from "next/font/local";
import type { Metadata, Viewport } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ToastProvider } from "@/components/ui/toast";
import { AdSlot } from "@/components/ads/ad-slot";
import { ConsentBanner } from "@/components/ads/consent-ui";
import { MonetizationProvider } from "@/components/ads/monetization-provider";
import { parsePublisherId } from "@/lib/ads";
import { initialWebMonetizationConfig } from "@/lib/monetization/server";
import { JsonLd } from "@/components/seo/json-ld";
import { OG_IMAGE, organizationJsonLd, siteOrigin } from "@/lib/seo";
import { OfflineFoundation } from "./components/offline";
import { HideOnWatch } from "@/components/watch/hide-on-watch";
import "./globals.css";
import "./motion.css";

const geist = localFont({
  src: "./fonts/geist-latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-geist",
});

const siteUrl = siteOrigin();
const initialAdConfig = initialWebMonetizationConfig();
// Emit the ownership meta tag whenever a valid publisher ID is configured,
// even while ad serving itself remains disabled pending review and consent.
const adsenseAccountId =
  parsePublisherId(process.env.NEXT_PUBLIC_ADSENSE_CLIENT) ??
  (initialAdConfig.enabled && initialAdConfig.provider.enabled
    ? parsePublisherId(initialAdConfig.provider.publisherId)
    : null);
const adsenseMeta = adsenseAccountId
  ? { "google-adsense-account": adsenseAccountId }
  : undefined;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ZappyKit — Everyday tools. One place.",
    template: "%s | ZappyKit",
  },
  description:
    "A complete digital toolkit for people, developers and AI agents. Use practical browser tools, save favorites locally and connect through the API, MCP, SDKs and CLI.",
  applicationName: "ZappyKit",
  authors: [{ name: "ZappyKit" }],
  creator: "ZappyKit",
  openGraph: {
    type: "website",
    siteName: "ZappyKit",
    locale: "en_US",
    title: "ZappyKit — Everyday tools. One place.",
    description:
      "Practical tools for text, images, files, calculations and code. Guest-first, local where possible, and available to developers and AI agents.",
    url: "/",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "ZappyKit — Everyday tools. One place.",
    description:
      "Practical tools for text, images, files, calculations and code.",
    images: [OG_IMAGE.url],
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    yandex: process.env.NEXT_PUBLIC_YANDEX_SITE_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
  other: adsenseMeta,
  icons: { icon: "/icon.png", apple: "/icon-192.png" },
  appleWebApp: {
    capable: true,
    title: "ZappyKit",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f7" },
    { media: "(prefers-color-scheme: dark)", color: "#181818" },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem('utilora.theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=d?'dark':'light';var s=JSON.parse(localStorage.getItem('utilora.settings')||'{}');if(s&&s.reduceMotion)document.documentElement.dataset.reduceMotion='true';}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialMonetizationConfig = initialWebMonetizationConfig();
  return (
    <html lang="en" className={geist.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <JsonLd data={organizationJsonLd()} />
        <OfflineFoundation />
        <MonetizationProvider initialConfig={initialMonetizationConfig}>
          <ToastProvider>
            <HideOnWatch>
              <SiteHeader />
            </HideOnWatch>
            <main id="main-content" className="site-main" tabIndex={-1}>
              {children}
            </main>
            <HideOnWatch>
              <SiteFooter />
              <AdSlot placement="mobile_anchor" />
            </HideOnWatch>
            <ConsentBanner />
          </ToastProvider>
        </MonetizationProvider>
      </body>
    </html>
  );
}
