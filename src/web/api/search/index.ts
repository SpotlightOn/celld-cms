import type { Route } from "../../route";
import { searchEntries } from "../../search/backend";

/** `GET /api/search?q=...` — basic published-entry search. */
export const searchApiRoute: Route = {
  path: "/api/search",
  handler: async (c) => {
    const q = String(c.req.query("q") ?? "").trim();
    const results = await searchEntries(c.env, q);
    return c.json({
      q,
      results: results.map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        href: r.href,
        snippet: r.snippet,
        modifiedAt: r.modifiedAt instanceof Date ? r.modifiedAt.toISOString() : r.modifiedAt,
      })),
    });
  },
};

export const searchApiRoutes: readonly Route[] = [searchApiRoute];
