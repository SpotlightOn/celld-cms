/**
 * The pages of the account.
 *
 * The user menu, the home page and the account page link to them. A link
 * appears only for a user who may open the page — the same rule the guard of
 * the route applies.
 */

import { adminAccess, editorAccess, type Access } from "./access";

/** One page of the account. */
export interface AccountPage {
  /** The path of the page. */
  href: string;
  /** The label of the link. */
  label: string;
  /** The access the page needs. A page without it is open to every visitor. */
  access?: Access;
}

/** The pages of the account, in the order of the menu. */
export const accountPages: readonly AccountPage[] = [
  { href: "/account", label: "Profile" },
  { href: "/admin", label: "Admin", access: editorAccess },
];
