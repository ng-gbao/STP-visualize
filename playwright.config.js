import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:8090",
    launchOptions: existsSync("/usr/bin/chromium")
      ? { executablePath: "/usr/bin/chromium" }
      : {},
  },
  webServer: {
    command: "npm run build && npx http-server dist -c-1 -p 8090",
    url: "http://127.0.0.1:8090",
  },
});
