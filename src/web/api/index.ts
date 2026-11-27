import type { Route } from "../route";
import { contactApiSubmitRoute } from "./contact";
import { formApiSubmitRoute } from "./form";
import {
  pagesApiCreateRoute,
  pagesApiDeleteRoute,
  pagesApiGetRoute,
  pagesApiListRoute,
  pagesApiUpdateRoute,
} from "./pages/index";
import { settingsApiGetRoute, settingsApiUpdateRoute } from "./settings";
import { taxonomiesApi } from "./taxonomies";
import { termsApi } from "./terms";
import { menusApi } from "./menus";
import { menuItemsApi } from "./menu-items";
import { mediaApi } from "./media";
import { meRoute } from "./me";
import { profileGetRoute, profileUpdateRoute } from "./profile";
import { usersApi } from "./users";
import { entriesApi } from "./entries";
import { postsApi } from "./posts";
import { searchApiRoutes } from "./search";

/** API routes mounted in the web manifest. */
export const apiRoutes: readonly Route[] = [
  meRoute,
  profileGetRoute,
  profileUpdateRoute,
  pagesApiListRoute,
  pagesApiGetRoute,
  pagesApiCreateRoute,
  pagesApiUpdateRoute,
  pagesApiDeleteRoute,
  ...postsApi,
  ...entriesApi,
  ...searchApiRoutes,
  settingsApiGetRoute,
  settingsApiUpdateRoute,
  contactApiSubmitRoute,
  formApiSubmitRoute,
  ...taxonomiesApi,
  ...termsApi,
  ...menusApi,
  ...menuItemsApi,
  ...mediaApi,
  ...usersApi,
];
