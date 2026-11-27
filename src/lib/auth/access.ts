/**
 * Roles and permissions.
 *
 * Better Auth's admin plugin owns the access control; this project adds one
 * resource of its own (`page`), so a route can ask for a permission instead of
 * a role name. The roles below are the ones a route guard understands.
 */

import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/** Resources and actions a role can hold. */
export const statement = {
  ...defaultStatements,
  page: ["read", "write"],
} as const;

/** The access controller both the plugin and the route guard work with. */
export const ac = createAccessControl(statement);

/** Signed-in users: read pages, touch nothing else. */
export const user = ac.newRole({ page: ["read"] });

/** Editors: can write content pages they own. */
export const editor = ac.newRole({ page: ["read", "write"] });

/** Administrators: the admin plugin's permissions plus every page action. */
export const admin = ac.newRole({ ...adminAc.statements, page: ["read", "write"] });

/** All roles, keyed by the name stored in `user.role`. */
export const roles = { user, editor, admin };

/** Name of a role this project defines. */
export type RoleName = keyof typeof roles;

/**
 * What a route demands of its caller.
 *
 * A route without access is public. `roles` and `permissions` imply a session:
 * they are checked against the signed-in user.
 */
export interface Access {
  /** Require a signed-in user. */
  session?: boolean;
  /** Require one of these roles. */
  roles?: readonly RoleName[];
  /** Require these permissions, keyed by resource. */
  permissions?: Record<string, readonly string[]>;
}

/** The access of the pages that need the permission to write pages. */
export const editorAccess: Access = { permissions: { page: ["write"] } };

/** The access of the pages that need the admin role. */
export const adminAccess: Access = { roles: ["admin"] };

/** True when the user holds the admin role. */
export function isAdmin(user: RoleHolder): boolean {
  return rolesOf(user).includes("admin");
}

/** Why a user may not open a page. */
export type Denial = "role" | "permission" | null;

/** The user of a session, or anything that carries the role of a user. */
export interface RoleHolder {
  /** The comma-separated role list of the user. */
  role?: string | null;
}

/** The roles the user holds, without the names this project does not know. */
export function rolesOf(user: RoleHolder): RoleName[] {
  return (user.role ?? "")
    .split(",")
    .map((role) => role.trim())
    .filter((role): role is RoleName => role in roles);
}

/** The reason the user may not open the page, or null when the user may. */
export function denialFor(user: RoleHolder, access: Access): Denial {
  const held = rolesOf(user);
  const wanted = access.roles ?? [];
  if (wanted.length > 0 && !wanted.some((role) => held.includes(role))) {
    return "role";
  }
  const permissions = access.permissions;
  if (permissions) {
    const request = Object.fromEntries(
      Object.entries(permissions).map(([resource, actions]) => [resource, [...actions]]),
    );
    const granted = held.some((role) => roles[role].authorize(request).success);
    if (!granted) {
      return "permission";
    }
  }
  return null;
}

/** True when the user may open the page. */
export function mayAccess(user: RoleHolder, access: Access): boolean {
  return denialFor(user, access) === null;
}
