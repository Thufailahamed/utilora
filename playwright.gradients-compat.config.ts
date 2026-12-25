import { devices } from "@playwright/test";
import base from "./playwright.gradients.config";

export default {
  ...base,
  projects: [
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
};
