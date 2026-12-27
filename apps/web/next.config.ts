import { join } from "node:path";
import type { NextConfig } from "next";

type ModuleRequest = {
  request: string;
  contextInfo: { issuerLayer?: string | null };
  dependencies: { type: string }[];
};
type Compiler = {
  hooks: {
    normalModuleFactory: {
      tap: (
        name: string,
        callback: (factory: {
          hooks: {
            beforeResolve: {
              tap: (
                name: string,
                handler: (result: ModuleRequest) => void,
              ) => void;
            };
          };
        }) => void,
      ) => void;
    };
  };
};

const config: NextConfig = {
  distDir: process.env.UTILORA_NEXT_DIST_DIR || ".next",
  transpilePackages: [
    "@utilora/product-infrastructure",
    "@utilora/tool-registry",
    "@utilora/tool-runtime",
    "@utilora/workflow-engine",
    "@utilora/file-core",
    "@utilora/processing-router",
    "@utilora/worker-runtime",
    "@utilora/batch-engine",
    "@utilora/tool-transfer",
    "@utilora/archive-engine",
    "@utilora/text-engine",
    "@utilora/data-engine",
    "@utilora/calculator-engine",
    "@utilora/image-engine",
    "@utilora/pdf-engine",
    "@utilora/media-engine",
    "@utilora/deals-engine",
    "@utilora/deals-desk",
    "@utilora/tech-engine",
    "@utilora/watch-core",
    "@utilora/watch-db",
    "@utilora/watch-ingestion",
  ],
  poweredByHeader: false,
  // Utilora Play talks to the API same-origin, so its cookie stays first-party.
  env: { NEXT_PUBLIC_PLAY_API: process.env.UTILORA_PLAY_API_URL ? "1" : "" },
  webpack(config, { isServer, dev }) {
    config.resolve = config.resolve ?? {};
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
    };
    if (isServer) {
      const externals = Array.isArray(config.externals)
        ? config.externals
        : [config.externals].filter(Boolean);
      config.externals = [...externals, "node:sqlite"];
    }
    if (isServer && !dev) {
      // Client components are also built for the first render on the server.
      // What they load later with import() from our own packages (the tool
      // registry and the engines) runs only in the browser, so that copy is
      // replaced by a stub. Server components keep the real packages.
      const stub = join(import.meta.dirname, "lib/browser-only.cjs");
      config.plugins.push({
        apply(compiler: Compiler) {
          compiler.hooks.normalModuleFactory.tap("UtiloraBrowserOnly", (nmf) =>
            nmf.hooks.beforeResolve.tap("UtiloraBrowserOnly", (result) => {
              if (
                result.contextInfo.issuerLayer === "ssr" &&
                result.request.startsWith("@utilora/") &&
                result.dependencies[0]?.type === "import()"
              )
                result.request = stub;
            }),
          );
        },
      });
    }
    if (!isServer) {
      // Browser-only tool engines (for example PptxGenJS) lazy-load Node
      // built-ins behind a runtime Node check. Stub those branches so webpack
      // does not try to resolve node:fs / node:https for the browser bundle.
      config.resolve = config.resolve ?? {};
      config.resolve.alias = {
        ...(config.resolve.alias ?? {}),
        // Use the WASM-only ONNX Runtime build for local neural image models;
        // the default web bundle adds JSEP/WebGPU assets we do not ship.
        "onnxruntime-web$": "onnxruntime-web/wasm",
      };
      config.resolve.fallback = {
        ...(config.resolve.fallback ?? {}),
        fs: false,
        https: false,
        os: false,
        path: false,
        module: false,
        buffer: false,
        stream: false,
      };
      config.plugins = config.plugins ?? [];
      config.plugins.push({
        apply(compiler: Compiler) {
          compiler.hooks.normalModuleFactory.tap(
            "UtiloraNodeSchemeFallback",
            (nmf) => {
              nmf.hooks.beforeResolve.tap(
                "UtiloraNodeSchemeFallback",
                (result) => {
                  if (result.request.startsWith("node:")) {
                    result.request = result.request.slice(5);
                  }
                },
              );
            },
          );
        },
      });
    }
    return config;
  },
  async redirects() {
    return [
      {
        source: "/design/gradients",
        destination: "/gradients",
        permanent: true,
      },
      {
        source: "/design/gradients/:id",
        destination: "/gradients/:id",
        permanent: true,
      },
      {
        source: "/pdf/pdf-inspector",
        destination: "/pdf/info",
        permanent: true,
      },
      {
        source: "/pdf/pdf-page-extractor",
        destination: "/pdf/extract-pages",
        permanent: true,
      },
      {
        source: "/pdf/pdf-page-rotator",
        destination: "/pdf/rotate",
        permanent: true,
      },
      {
        source: "/image/image-resizer",
        destination: "/image/resize",
        permanent: true,
      },
      {
        source: "/image/image-compressor",
        destination: "/image/compress",
        permanent: true,
      },
      {
        source: "/image/image-converter",
        destination: "/image/convert",
        permanent: true,
      },
      {
        source: "/image/image-cropper",
        destination: "/image/crop",
        permanent: true,
      },
      {
        source: "/image/metadata-inspector",
        destination: "/image/metadata",
        permanent: true,
      },
      {
        source: "/image/image-inspector",
        destination: "/image/metadata",
        permanent: true,
      },
      // One page per conversion: these two repeated the tool pages.
      {
        source: "/heic-to-jpg",
        destination: "/image/heic-to-jpg",
        permanent: true,
      },
      {
        source: "/jpg-to-png",
        destination: "/image/jpg-to-png",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    const api = process.env.UTILORA_PLAY_API_URL?.replace(/\/$/, "");
    return api
      ? [
          {
            source: "/play-api/:path*",
            destination: `${api}/api/v1/play/:path*`,
          },
        ]
      : [];
  },
  async headers() {
    const apiOrigin = new URL(
      process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787",
    ).origin;
    // AdSense origins are only allowed when a valid publisher ID is configured
    // together with the explicit enable flag. Default builds keep the strict CSP.
    const adsConfigured =
      (process.env.NEXT_PUBLIC_ADS_ENABLED === "true" &&
        /^(?:ca-)?pub-\d{16}$/.test(
          (process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "").trim(),
        )) ||
      // Runtime-managed D1 configuration can supply the publisher/units after
      // deployment, so deployments opting into it must allow AdSense origins.
      process.env.NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG === "true";
    const cfAnalyticsConfigured = /^[A-Za-z0-9_-]{8,128}$/.test(
      (process.env.NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN ?? "").trim(),
    );
    const cfScriptSrc = cfAnalyticsConfigured
      ? " https://static.cloudflareinsights.com"
      : "";
    const cfConnectSrc = cfAnalyticsConfigured
      ? " https://cloudflareinsights.com"
      : "";
    const cmpProvider = (process.env.NEXT_PUBLIC_CMP_PROVIDER ?? "").trim();
    let cmpOrigin = "";
    try {
      const raw = (process.env.NEXT_PUBLIC_CMP_SCRIPT_URL ?? "").trim();
      if (raw) {
        const parsed = new URL(raw);
        if (parsed.protocol === "https:") cmpOrigin = ` ${parsed.origin}`;
      }
    } catch {
      cmpOrigin = "";
    }
    const fundingChoicesConfigured =
      cmpProvider === "google-funding-choices"
        ? " https://fundingchoicesmessages.google.com"
        : "";
    const adScriptSrc = adsConfigured
      ? " https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://www.googletagservices.com"
      : "";
    const adImgSrc = adsConfigured
      ? " https://*.googlesyndication.com https://*.doubleclick.net https://*.gstatic.com https://*.googleusercontent.com"
      : "";
    const adConnectSrc = adsConfigured
      ? " https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://*.googlesyndication.com"
      : "";
    const adFrameSrc = adsConfigured
      ? " frame-src 'self' blob: https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net;"
      : " frame-src 'self' blob:;";
    const cmpScriptSrc = `${cmpOrigin}${fundingChoicesConfigured}`;
    // Design previews and gradient originals stay with their publishers.
    // The list matches LINK_HOSTS and FONT_HOST in the design registry.
    const cdn = "https://cdn.jsdelivr.net";
    // Deals: live game prices come straight from CheapShark, and the human
    // check only needs an origin when it is configured.
    const cheapshark = "https://www.cheapshark.com";
    const turnstile = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
      ? " https://challenges.cloudflare.com"
      : "";
    const designImgSrc = ` https://upload.wikimedia.org https://openaccess-cdn.clevelandart.org https://images-assets.nasa.gov https://cdn.eso.org https://cdn.esahubble.org https://cdn.esawebb.org ${cdn}`;
    // Utilora Play frames games from a separate, isolated origin.
    const gamesOrigin =
      process.env.NEXT_PUBLIC_GAMES_ORIGIN ??
      (process.env.NODE_ENV === "production" ? "" : "http://localhost:3061");
    const frameSrc = adFrameSrc.replace(
      "blob:",
      `blob:${gamesOrigin ? ` ${new URL(gamesOrigin).origin}` : ""}${turnstile}`,
    );
    const csp = `default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}${adScriptSrc}${cfScriptSrc}${cmpScriptSrc}${turnstile}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:${designImgSrc}${adImgSrc}; font-src 'self' ${cdn}; media-src 'self' blob:; connect-src 'self' ${cdn} ${cheapshark} ${apiOrigin}${adConnectSrc}${cfConnectSrc}${cmpOrigin}${fundingChoicesConfigured};${frameSrc} worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`;

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          // Set for staging builds, so search engines skip them.
          ...(process.env.UTILORA_NOINDEX === "true"
            ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]
            : []),
          ...(process.env.NODE_ENV === "production"
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=31536000; includeSubDomains",
                },
              ]
            : []),
        ],
      },
      // Matches lib/design-media.ts, which answers for these files on
      // Cloudflare.
      ...["img", "vendor"].map((folder) => ({
        source: `/design/effects/${folder}/:path*`,
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      })),
      // Script-free specification tables that other sites may show in a frame.
      {
        source: "/tech/embed/:slug",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors *",
          },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      // Demo pages hold code from other projects, so they never run with
      // access to this site, even when opened on their own.
      {
        source: "/design/effects/pages/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `${csp}; sandbox allow-scripts allow-forms allow-modals`,
          },
        ],
      },
    ];
  },
};
export default config;
