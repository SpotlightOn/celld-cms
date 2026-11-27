import { requireAccess } from "../lib/auth/guard";
import type { App } from "../types";
import { adminRoutes } from "./admin";
import { apiRoutes } from "./api";
import { authRoutes } from "./auth";
import { routes as contactRoutes } from "./contact";
import { routes as contentRoutes } from "./pages";
import { routes as emojisRoutes } from "./emojis";
import { routes as homeRoutes } from "./home";
import { routes as sitemapRoutes } from "./sitemap";
import { routes as feedRoutes } from "./feed";
import { routes as searchRoutes } from "./search";
import { routes as previewRoutes } from "./preview";
import { notFoundHandler } from "./not-found";
import { mediaFileRoute } from "./media-file";
import type { Route } from "./route";

/** All web routes, composed from area modules. */
const routes: readonly Route[] = [
  ...homeRoutes,
  ...emojisRoutes,
  ...contactRoutes,
  ...authRoutes,
  ...contentRoutes,
  ...sitemapRoutes,
  ...feedRoutes,
  ...searchRoutes,
  ...previewRoutes,
  mediaFileRoute,
  ...adminRoutes,
  ...apiRoutes,
];

/** Mounts a route on the app for its HTTP method. */
function mountRoute(app: App, route: Route): void {
  const { path, method = "GET", handler, access } = route;
  const guard = access ? requireAccess(access) : undefined;

  if (guard) {
    switch (method) {
      case "POST":
        app.post(path, guard, handler);
        return;
      case "PUT":
        app.put(path, guard, handler);
        return;
      case "DELETE":
        app.delete(path, guard, handler);
        return;
      default:
        app.get(path, guard, handler);
    }
    return;
  }

  switch (method) {
    case "POST":
      app.post(path, handler);
      return;
    case "PUT":
      app.put(path, handler);
      return;
    case "DELETE":
      app.delete(path, handler);
      return;
    default:
      app.get(path, handler);
  }
}

/** Mounts all web routes and the not-found handler. */
export function registerPages(app: App): void {
  for (const route of routes) {
    mountRoute(app, route);
  }
  app.notFound(notFoundHandler);
}
