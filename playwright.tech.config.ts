import { defineConfig, devices } from "@playwright/test";
// Needs a running site. See docs/tech/TESTING.md.
const launchOptions = process.env.UTILORA_CHROME_PATH
  ? { executablePath: process.env.UTILORA_CHROME_PATH }
  : undefined;
export default defineConfig({
  testDir: "./e2e",
  testMatch: "tech.spec.ts",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 4,
  use: {
    baseURL: process.env.UTILORA_TECH_SITE ?? "http://localhost:3040",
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
