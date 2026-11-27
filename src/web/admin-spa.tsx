import { html } from "hono/html";
import { editorAccess } from "../lib/auth/access";
import type { Route } from "./route";

function adminHtml(): string {
  return "<!doctype html>" + html`<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex,nofollow" />
    <title>Admin</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/assets/admin.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/admin.js"></script>
  </body>
</html>`.toString();
}

export const adminSpaRoute: Route = {
  path: "/admin",
  access: editorAccess,
  handler: async (c) => c.html(adminHtml()),
};

export const adminSpaCatchAllRoute: Route = {
  path: "/admin/*",
  access: editorAccess,
  handler: async (c) => c.html(adminHtml()),
};

export const editorSpaRoute: Route = {
  path: "/editor",
  access: editorAccess,
  handler: async (c) => c.html(adminHtml()),
};

export const editorSpaCatchAllRoute: Route = {
  path: "/editor/*",
  access: editorAccess,
  handler: async (c) => c.html(adminHtml()),
};
