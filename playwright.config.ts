import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/demo.spec.ts",
  workers: 1,
  timeout: 60000,
  use: {
    launchOptions: {
      executablePath:
        process.env.COY_CHROME_PATH ||
        (existsSync(chrome) ? chrome : undefined),
    },
  },
});
