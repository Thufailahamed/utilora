import { defineConfig, devices } from "@playwright/test";
// Needs a running site and API with the offers loaded. See docs/deals/TESTING.md.
const launchOptions = process.env.UTILORA_CHROME_PATH
  ? { executablePath: process.env.UTILORA_CHROME_PATH }
  : undefined;
export default defineConfig({
  testDir: "./e2e",
  testMatch: "deals.spec.ts",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 3,
  use: {
    baseURL: process.env.UTILORA_DEALS_SITE ?? "http://localhost:3071",
    reducedMotion: "reduce",
    launchOptions,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
});
