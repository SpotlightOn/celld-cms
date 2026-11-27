import type { Route } from "../route";
import {
  adminSpaCatchAllRoute,
  adminSpaRoute,
  editorSpaCatchAllRoute,
  editorSpaRoute,
} from "../admin-spa";

/** Routes of the admin/editor SPA. */
export const adminRoutes: readonly Route[] = [
  adminSpaRoute,
  adminSpaCatchAllRoute,
  editorSpaRoute,
  editorSpaCatchAllRoute,
];
