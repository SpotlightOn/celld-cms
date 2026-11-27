import { sessionOf } from "../../lib/auth/context";
import { editorAccess, isAdmin } from "../../lib/auth/access";
import type { Route } from "../route";

export const meRoute: Route = {
  path: "/api/me",
  handler: async (c) => {
    const session = sessionOf(c);
    if (!session) return Response.json({ authenticated: false }, { status: 401 });
    return Response.json({
      authenticated: true,
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: session.user.role ?? "user",
        isAdmin: isAdmin(session.user),
        canWritePages: isAdmin(session.user) || (session.user.role ?? "").split(",").includes("editor") || isAdmin(session.user),
      },
    });
  },
};
