import { editorAccess, adminAccess } from "../../../lib/auth/access";
import { getAuth } from "../../../lib/auth/context";
import type { Route } from "../../route";
import { dataResponse, readFilter, readRange, readSort } from "../ra";

function asArrayRole(role: unknown): string | string[] | undefined {
  if (Array.isArray(role)) return role.map(String).filter(Boolean);
  if (typeof role === "string" && role.trim()) return role.trim();
  return undefined;
}

function readBody(body: unknown): Record<string, any> {
  return (body && typeof body === "object" ? body : {}) as Record<string, any>;
}

export const usersApi: Route[] = [
  {
    path: "/api/users",
    access: adminAccess,
    handler: async (c) => {
      const auth = await getAuth(c);
      const filter = readFilter(c.req.query("filter"));
      const { field, order } = readSort(c.req.query("sort"), ["id", "name", "email", "createdAt", "role"], "createdAt");
      const { offset, limit } = readRange(c.req.query("range"));
      const q: Record<string, any> = {
        limit,
        offset,
        sortBy: field,
        sortDirection: order.toLowerCase(),
      };
      if (filter.q) {
        q.searchValue = String(filter.q);
        q.searchField = "name";
        q.searchOperator = "contains";
      }
      if (filter.email) {
        q.searchValue = String(filter.email);
        q.searchField = "email";
        q.searchOperator = "contains";
      }
      if (filter.role) {
        q.filterField = "role";
        q.filterValue = String(filter.role);
        q.filterOperator = "contains";
      }
      const res = await (auth.api as any).listUsers({ headers: c.req.raw.headers, query: q });
      const users = Array.isArray(res?.users) ? res.users : [];
      const total = Number(res?.total ?? users.length);
      return dataResponse(users, { total, offset, resource: "users" });
    },
  },
  {
    path: "/api/users/:id",
    access: adminAccess,
    handler: async (c) => {
      const auth = await getAuth(c);
      const id = c.req.param("id") ?? "";
      try {
        const user = await (auth.api as any).getUser({ headers: c.req.raw.headers, query: { id } });
        if (!user) return Response.json({ error: "Not found" }, { status: 404 });
        return dataResponse(user);
      } catch {
        return Response.json({ error: "Not found" }, { status: 404 });
      }
    },
  },
  {
    path: "/api/users",
    method: "POST",
    access: adminAccess,
    handler: async (c) => {
      const auth = await getAuth(c);
      const b = readBody(await c.req.json().catch(() => ({})));
      const body: Record<string, any> = {
        email: String(b.email ?? "").trim(),
        name: String(b.name ?? "").trim(),
      };
      if (typeof b.password === "string" && b.password) body.password = b.password;
      const role = asArrayRole(b.role);
      if (role) body.role = role;
      try {
        const res = await (auth.api as any).createUser({ headers: c.req.raw.headers, body });
        const user = res?.user ?? res;
        return dataResponse(user);
      } catch (e: any) {
        return Response.json({ error: e?.body?.message || e?.message || "Could not create user" }, { status: 400 });
      }
    },
  },
  {
    path: "/api/users/:id",
    method: "PUT",
    access: adminAccess,
    handler: async (c) => {
      const auth = await getAuth(c);
      const id = c.req.param("id") ?? "";
      const b = readBody(await c.req.json().catch(() => ({})));
      try {
        // fetch current to compare
        const current = await (auth.api as any).getUser({ headers: c.req.raw.headers, query: { id } });
        if (!current) return Response.json({ error: "Not found" }, { status: 404 });

        // role
        if (b.role !== undefined) {
          const role = asArrayRole(b.role) ?? "user";
          await (auth.api as any).setRole({ headers: c.req.raw.headers, body: { userId: id, role } });
        }

        // ban state
        if (b.banned === true && !current.banned) {
          await (auth.api as any).banUser({ headers: c.req.raw.headers, body: { userId: id, banReason: b.banReason ? String(b.banReason) : undefined } });
        } else if (b.banned === false && current.banned) {
          await (auth.api as any).unbanUser({ headers: c.req.raw.headers, body: { userId: id } });
        }

        // other updatable fields
        const data: Record<string, any> = {};
        if (b.name !== undefined) data.name = String(b.name ?? "").trim();
        if (b.email !== undefined) data.email = String(b.email ?? "").trim();
        if (b.image !== undefined) data.image = b.image == null ? null : String(b.image);
        if (Object.keys(data).length > 0) {
          await (auth.api as any).adminUpdateUser({ headers: c.req.raw.headers, body: { userId: id, data } });
        }

        const updated = await (auth.api as any).getUser({ headers: c.req.raw.headers, query: { id } });
        return dataResponse(updated);
      } catch (e: any) {
        return Response.json({ error: e?.body?.message || e?.message || "Could not update user" }, { status: 400 });
      }
    },
  },
  {
    path: "/api/users/:id",
    method: "DELETE",
    access: adminAccess,
    handler: async (c) => {
      const auth = await getAuth(c);
      const id = c.req.param("id") ?? "";
      try {
        await (auth.api as any).removeUser({ headers: c.req.raw.headers, body: { userId: id } });
        return dataResponse({ id });
      } catch (e: any) {
        return Response.json({ error: e?.body?.message || e?.message || "Could not delete user" }, { status: 400 });
      }
    },
  },
];
