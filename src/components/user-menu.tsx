/**
 * The user menu of the header.
 *
 * Without a session the menu holds the sign-in link, with a session it holds
 * the name of the user and the pages of the account that the user may open.
 * The menu is a `details` element, so it opens without JavaScript.
 */

import type { JSX } from "hono/jsx/jsx-runtime";
import type { Session } from "../lib/auth";
import { mayAccess } from "../lib/auth/access";
import { accountPages, type AccountPage } from "../lib/auth/pages";

export interface UserMenuProps {
  /** The session of the request, or null when nobody is signed in. */
  session: Session | null;
}

/** The pages of the account the user may open. */
export function visiblePages(session: Session): AccountPage[] {
  return accountPages.filter((page) => !page.access || mayAccess(session.user, page.access));
}

/** The user menu of the header. */
export function UserMenu({ session }: UserMenuProps): JSX.Element {
  if (!session) {
    return (
      <nav class="user-menu" aria-label="Account">
        <a class="user-menu__login" href="/login">
          Login
        </a>
      </nav>
    );
  }

  return (
    <details class="user-menu">
      <summary class="user-menu__summary">{session.user.name}</summary>
      <div class="user-menu__panel">
        <p class="user-menu__mail">{session.user.email}</p>
        <ul class="user-menu__list">
          {visiblePages(session).map((page) => (
            <li>
              <a href={page.href}>{page.label}</a>
            </li>
          ))}
        </ul>
        <form method="post" action="/logout">
          <button type="submit">Sign out</button>
        </form>
      </div>
    </details>
  );
}
