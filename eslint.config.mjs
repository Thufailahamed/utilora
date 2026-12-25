import tseslint from "typescript-eslint";
export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/.next-p14/**",
      "**/.next-*/**",
      "**/dist/**",
      ".turbo/**",
      "**/.open-next/**",
      "**/.wrangler/**",
      "apps/mobile/ios/**",
      "apps/mobile/android/**",
      "test-results/**",
      "apps/play-games/games/**",
      "apps/play-games/.cache/**",
      "playwright-report/**",
      "apps/web/public/pdfjs/**",
      "apps/web/public/ocr/**",
      "apps/web/public/image-models/**",
      "apps/web/public/design/effects/vendor/**",
      "**/*.generated.ts",
      "packages/tool-registry/templates-acquired.ts",
      "packages/tool-registry/templates-catalog.ts",
      "packages/template-acquisition/collection.generated.ts",
      "packages/template-acquisition/data/**",
      "scripts/template-acquisition/data/**",
      "infrastructure/d1/**",
      "apps/web/public/templates-previews/**",
      "apps/admin/public/templates-previews/**",
      "templates/acquired/**",
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: [
      "packages/tool-registry/**/*.ts",
      "packages/tool-runtime/**/*.ts",
      "packages/workflow-engine/**/*.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "node:*",
                "react",
                "react-dom",
                "react-native",
                "react-native/*",
                "expo",
                "expo-*",
                "next",
                "next/*",
              ],
              message:
                "Keep shared registry and execution logic platform-independent.",
            },
          ],
        },
      ],
    },
  },
];
