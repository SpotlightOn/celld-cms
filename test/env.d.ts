declare namespace Cloudflare {
  interface Env {
    /** The sign-up secret of the test run; defined in `vitest.config.ts`. */
    BETTER_AUTH_SECRET: string;
    /** The migrations the setup file applies; defined in `vitest.config.ts`. */
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
  }
}

/**
 * The config of the tests runs in Node; the project has no Node types, so the
 * one function it uses is declared here.
 */
declare module "node:fs/promises" {
  export function readFile(path: string, encoding: "utf8"): Promise<string>;
}
