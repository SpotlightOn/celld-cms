import { readFile } from "node:fs/promises";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig, type Plugin } from "vitest/config";

/**
 * Loads the assets of a page as text.
 *
 * The Worker gets them from the module rules of the bundler; Vite would
 * compile a stylesheet and hand out the path of a script, so the tests load
 * them the way the Worker does.
 */
function rawAssets(): Plugin {
  return {
    name: "raw-assets",
    enforce: "pre",
    async load(id) {
      if (!id.endsWith(".css") && !id.endsWith(".txt")) {
        return null;
      }
      const content = await readFile(id.split("?")[0] ?? id, "utf8");
      return `export default ${JSON.stringify(content)};`;
    },
  };
}

export default defineConfig(async () => {
  // The migrations live next to the schema, in the folder Wrangler and celld read.
  const migrations = await readD1Migrations({ projectPath: ".", migrationsDir: "drizzle" });

  return {
    plugins: [
      rawAssets(),
      cloudflareTest({
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: {
            /** The sign-up secret; the tests never talk to a real deployment. */
            BETTER_AUTH_SECRET: "test-secret-for-the-vitest-run",
            /** The address that gets the admin role in the tests. */
            ADMIN_EMAILS: "root@example.com",
            /** The test keys of Turnstile: the check always passes. */
            TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
            TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
            /** No mail server: the tests write the mails to the log. */
            SMTP_HOST: "",
            SMTP_USER: "",
            SMTP_PASSWORD: "",
            /** The migrations, applied by the setup file. */
            TEST_MIGRATIONS: migrations,
          },
        },
      }),
    ],
    test: {
      setupFiles: ["./test/apply-migrations.ts"],
      /** The browser tests of the editor live in `e2e/` and run with Playwright. */
      include: ["test/**/*.test.{ts,tsx}"],
    },
  };
});
