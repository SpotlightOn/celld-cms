import type { JSX } from "hono/jsx/jsx-runtime";

const asyncTreeMessage =
  "View rendered an async JSX tree; render the element in the route with c.html(<Component />) instead.";

/**
 * Renders a JSX element into an HTML string.
 *
 * Views return strings so routes can hand them straight to `c.html()` and tests
 * can assert on markup without a runtime. That only works for synchronous
 * trees: a promise child or an async component rejects here instead of silently
 * producing `[object Promise]`. A page that needs data should render its
 * element in the route with `c.html(<Page />)`, which awaits for free.
 */
export function renderToString(node: JSX.Element): string {
  if (node instanceof Promise) {
    throw new Error(asyncTreeMessage);
  }
  const rendered = node.toString();
  if (typeof rendered !== "string") {
    throw new Error(asyncTreeMessage);
  }
  return rendered;
}
