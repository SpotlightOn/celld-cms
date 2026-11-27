import { currentSession, getAuth } from "../../lib/auth/context";
import type { Route } from "../route";

export const profileGetRoute: Route = {
  path: "/api/profile",
  access: { session: true },
  handler: async (c) => {
    const session = currentSession(c);
    const u = session.user as any;
    return Response.json({
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      image: u.image ?? null,
      role: session.user.role ?? "user",
      emailVerified: u.emailVerified ?? false,
      createdAt: u.createdAt ?? null,
    });
  },
};

export const profileUpdateRoute: Route = {
  path: "/api/profile",
  method: "PUT",
  access: { session: true },
  handler: async (c) => {
    const session = currentSession(c);
    const body = (await c.req.json().catch(() => ({}))) as { name?: unknown; image?: unknown };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return Response.json({ error: "Name is required." }, { status: 400 });
    }
    const image =
      body.image === null ? null : typeof body.image === "string" && body.image.trim() ? body.image.trim() : (session.user as any).image ?? null;
    try {
      const auth = await getAuth(c);
      const res = await (auth.api as any).updateUser({
        body: { name, image },
        headers: c.req.raw.headers,
      });
      if (res?.error) {
        return Response.json({ error: "Could not update profile." }, { status: 400 });
      }
      const updatedSession = await auth.api.getSession({ headers: c.req.raw.headers });
      if (updatedSession) c.set("session", updatedSession);
      const user = (updatedSession?.user ?? { ...session.user, name, image }) as any;
      return Response.json({
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image ?? null,
        role: user.role ?? "user",
        emailVerified: user.emailVerified ?? false,
        createdAt: user.createdAt ?? null,
      });
    } catch {
      return Response.json({ error: "Could not update profile." }, { status: 400 });
    }
  },
};
