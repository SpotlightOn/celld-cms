/**
 * The stylesheets of a page are loaded as text by the module rules of the
 * bundler, so the Worker can serve them. The generated types of the runtime
 * declare the other text modules; this one is the project's own.
 */
declare module "*.css" {
  const content: string;
  export default content;
}

/** Injected from package.json by scripts/build-client.ts. */
declare const __APP_VERSION__: string;
