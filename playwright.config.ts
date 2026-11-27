import { defineConfig } from "@playwright/test";

/**
 * The browser of the tests.
 *
 * By default the browser of Playwright is used; `pnpm exec playwright install
 * chromium` installs it once. `CHROMIUM_PATH` points to a browser of the
 * machine instead.
 */
const executablePath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://editor.test",
    browserName: "chromium",
    viewport: { width: 1280, height: 800 },
    launchOptions: executablePath ? { executablePath } : {},
  },
});
