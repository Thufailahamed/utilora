import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  testMatch: [
    "phase2.spec.ts",
    "phase4-compat.spec.ts",
    "phase6.spec.ts",
    "phase7.spec.ts",
    "phase8.spec.ts",
    "phase9.spec.ts",
    "phase10.spec.ts",
    "phase11.spec.ts",
    "phase12.spec.ts",
  ],
  timeout: 180_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://127.0.0.1:5488",
    reducedMotion: "reduce",
  },
  webServer: {
    command:
      "pnpm --filter @utilora/web start --hostname 127.0.0.1 --port 5488",
    url: "http://127.0.0.1:5488",
    reuseExistingServer: false,
    timeout: 60000,
  },
  projects: [
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
