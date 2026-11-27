import { adminAccess } from "../../lib/auth/access";
import { getSettings, normalizeSettings, saveSettings } from "../../lib/settings";
import type { Route } from "../route";

/** `GET /api/settings` — global site settings. */
export const settingsApiGetRoute: Route = {
  path: "/api/settings",
  access: adminAccess,
  handler: async (c) => c.json(await getSettings(c.env)),
};

/** `PUT /api/settings` — updates global site settings. */
export const settingsApiUpdateRoute: Route = {
  path: "/api/settings",
  method: "PUT",
  access: adminAccess,
  handler: async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const settings = normalizeSettings(body);
    await saveSettings(c.env, settings);
    return c.json(settings);
  },
};
