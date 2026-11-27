/**
 * Builds the client bundle of the admin SPA (react-admin + Puck).
 */

import { build } from "esbuild";
import { readFileSync } from "node:fs";
import path from "node:path";

const projectPath = path.join(import.meta.dirname, "..");
const { version } = JSON.parse(readFileSync(path.join(projectPath, "package.json"), "utf8")) as { version: string };

await build({
  absWorkingDir: projectPath,
  entryPoints: {
    admin: "src/client/admin.tsx",
  },
  bundle: true,
  minify: true,
  format: "esm",
  splitting: true,
  jsx: "automatic",
  jsxImportSource: "react",
  outdir: "public/assets",
  entryNames: "[name]",
  chunkNames: "chunk-[hash]",
  loader: { ".css": "css" },
  define: {
    "process.env.NODE_ENV": '"production"',
    __APP_VERSION__: JSON.stringify(version),
  },
});

console.log("Wrote the client bundles to public/assets/.");
