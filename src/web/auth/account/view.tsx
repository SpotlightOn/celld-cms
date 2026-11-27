import { renderPage } from "../../../layout/default";
import { visiblePages } from "../../../components/user-menu";
import type { Session } from "../../../lib/auth";
import type { SiteShell } from "../../../layout/default";

interface AccountViewOptions {
  saved?: boolean;
  error?: string;
  name?: string;
}

/** `/account` — the profile of the signed-in user. */
export function renderAccount(
  path: string,
  session: Session,
  site?: SiteShell,
  options: AccountViewOptions = {},
): string {
  const name = options.name ?? session.user.name ?? "";
  return renderPage(
    { title: `${site?.siteName ?? "celld-hono"} — Profile`, path, session, site },
    <div class="card prose">
      <h1>Profile</h1>
      {options.saved ? <p class="form__message form__message--success">Profile updated.</p> : null}
      {options.error ? <p class="form__message form__message--error">{options.error}</p> : null}
      <form method="post" action="/account" class="form" style={{ display: "grid", gap: "12px", maxWidth: "32rem" }}>
        <label style={{ display: "grid", gap: "4px" }}>
          <span>Name</span>
          <input type="text" name="name" value={name} required />
        </label>
        <label style={{ display: "grid", gap: "4px" }}>
          <span>Email</span>
          <input type="email" value={session.user.email} disabled readOnly />
        </label>
        <p style={{ margin: 0 }}>
          Role: <code>{session.user.role}</code>
        </p>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <button type="submit">Save profile</button>
        </div>
      </form>
      <p style={{ marginTop: "16px" }}>
        {visiblePages(session)
          .filter((page) => page.href !== "/account")
          .map((page) => (
            <a href={page.href}>{page.label}</a>
          ))
          .reduce<unknown[]>((links, link) => [...links, link], [])
          .map((link, index) => (
            <>
              {index > 0 ? " · " : null}
              {link}
            </>
          ))}
      </p>
      <form method="post" action="/logout">
        <button type="submit">Sign out</button>
      </form>
    </div>,
  );
}
