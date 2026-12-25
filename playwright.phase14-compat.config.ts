import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PHASE14_BASE_URL ?? "http://127.0.0.1:5490";
const specs = (process.env.PHASE14_SPECS ?? "phase4-compat.spec.ts")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

export default defineConfig({
  testDir: "./e2e",
  testMatch: specs,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  workers: 1,
  use: { baseURL, reducedMotion: "reduce" },
  projects: [
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
