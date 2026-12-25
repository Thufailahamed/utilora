import type { NextConfig } from "next";
const config: NextConfig = {
  distDir: process.env.UTILORA_NEXT_DIST_DIR || ".next",
  transpilePackages: [
    "@utilora/deals-desk",
    "@utilora/deals-engine",
    "@utilora/product-infrastructure",
    "@utilora/template-acquisition",
    "@utilora/tool-registry",
    "@utilora/pdf-engine",
    "@utilora/image-engine",
    "@utilora/file-core",
  ],
  poweredByHeader: false,
  async headers() {
    const csp =
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
  webpack(config, { isServer }) {
    if (!isServer) {
      // Admin's client registry explorer imports registry metadata; stub Node
      // built-ins that browser-compatible tool libraries only reference behind
      // runtime Node checks (for example PptxGenJS).
      config.resolve = config.resolve ?? {};
      config.resolve.alias = {
        ...(config.resolve.alias ?? {}),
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
        apply(compiler: {
          hooks: {
            normalModuleFactory: {
              tap: (
                name: string,
                callback: (nmf: {
                  hooks: {
                    beforeResolve: {
                      tap: (
                        name: string,
                        handler: (result: { request?: string }) => void,
                      ) => void;
                    };
                  };
                }) => void,
              ) => void;
            };
          };
        }) {
          compiler.hooks.normalModuleFactory.tap(
            "UtiloraNodeSchemeFallback",
            (nmf) => {
              nmf.hooks.beforeResolve.tap(
                "UtiloraNodeSchemeFallback",
                (result) => {
                  if (result.request?.startsWith("node:")) {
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
};
export default config;
