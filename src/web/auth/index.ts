import type { Route } from "../route";
import { accountRoute, accountSubmitRoute } from "./account";
import { loginRoute, loginSubmitRoute } from "./login";
import { logoutRoute } from "./logout";
import { registerRoute, registerSubmitRoute } from "./register";
import { verifyResendRoute, verifyRoute, verifySubmitRoute } from "./verify";

/** Routes of the authentication and account area. */
export const authRoutes: readonly Route[] = [
  loginRoute,
  loginSubmitRoute,
  registerRoute,
  registerSubmitRoute,
  verifyRoute,
  verifySubmitRoute,
  verifyResendRoute,
  logoutRoute,
  accountRoute,
  accountSubmitRoute,
];
