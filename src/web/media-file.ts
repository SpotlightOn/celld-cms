import type { Route } from "./route";
import { findMediaFile } from "./admin/media/backend";

/** `/media/file/:key` — streams a file from R2; pages embed it publicly. */
export const mediaFileRoute: Route = {
  path: "/media/file/:key",
  handler: async (c) => {
    const found = await findMediaFile(c.env, decodeURIComponent(c.req.param("key") ?? ""));
    if (!found) {
      return c.notFound();
    }
    const headers = new Headers();
    if (found.file.httpMetadata?.contentType) {
      headers.set("Content-Type", found.file.httpMetadata.contentType);
    }
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    return new Response(found.file.body, { headers });
  },
};
