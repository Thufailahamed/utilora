import base from "./playwright.config";
export default {
  ...base,
  webServer: undefined,
  workers: 4,
  outputDir: "/private/tmp/claude-501/s/506424575023/scratchpad/pw",
  reporter: "line",
  use: { ...base.use, baseURL: "http://localhost:5491" },
};
