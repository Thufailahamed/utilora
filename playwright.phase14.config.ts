import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PHASE14_BASE_URL ?? "http://127.0.0.1:5490";
const specs = (process.env.PHASE14_SPECS ?? "phase14.spec.ts")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

export default defineConfig({
  testDir: "./e2e",
  testMatch: specs,
  timeout: 120_000,
  workers: Number(process.env.PHASE14_WORKERS ?? 2),
  use: {
    baseURL,
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: process.env.UTILORA_CHROME_PATH
          ? { executablePath: process.env.UTILORA_CHROME_PATH }
          : undefined,
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["iPhone 13"],
        defaultBrowserType: "chromium",
        launchOptions: process.env.UTILORA_CHROME_PATH
          ? { executablePath: process.env.UTILORA_CHROME_PATH }
          : undefined,
      },
    },
  ],
});
