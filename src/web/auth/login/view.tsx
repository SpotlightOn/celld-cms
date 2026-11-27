import { renderPage } from "../../../layout/default";
import type { NavItem } from "../../../components/navigation";
import type { Session } from "../../../lib/auth";
import type { SiteShell } from "../../../layout/default";

export interface LoginMessages {
  /** The sign-in failed; the message says why. */
  error?: string;
  /** The address is not confirmed yet; the page links to the code form. */
  unconfirmed?: string;
  /** The mail server refused the code. */
  noCode?: boolean;
  /** The menus of the site shell. */
  site?: SiteShell;
}

/** `/login` — sign-in form. */
export function renderLogin(
  path: string,
  session: Session | null,
  { error, unconfirmed, noCode, site }: LoginMessages = {},
): string {
  return renderPage(
    { title: `${site?.siteName ?? "celld-hono"} — Sign in`, path, styles: ["form.css", "form-message.css"], session, site },
    <div class="card prose">
      <h1>Sign in</h1>
      {error ? <p class="form-message form-message--error">{error}</p> : null}
      {unconfirmed ? (
        <p class="form-message form-message--notice">
          The address <strong>{unconfirmed}</strong> is not confirmed yet.{" "}
          {noCode ? (
            "The code did not go out, please try again."
          ) : (
            <>
              We sent a code to it —{" "}
              <a href={`/verify?email=${encodeURIComponent(unconfirmed)}`}>enter the code</a>.
            </>
          )}
        </p>
      ) : null}
      <form class="form form--narrow" method="post" action="/login">
        <label class="form__label" for="email">Email</label>
        <input class="form__input" id="email" name="email" type="email" autocomplete="email" required />
        <label class="form__label" for="password">Password</label>
        <input
          class="form__input"
          id="password"
          name="password"
          type="password"
          autocomplete="current-password"
          required
        />
        <button class="form__button" type="submit">Sign in</button>
      </form>
      <p>
        No account yet? <a href="/register">Create one</a>.
      </p>
    </div>,
  );
}
