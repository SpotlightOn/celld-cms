import { renderPage } from "../../../layout/default";
import type { NavItem } from "../../../components/navigation";
import { TurnstileWidget, turnstileScripts } from "../../../components/turnstile";
import type { Session } from "../../../lib/auth";
import type { SiteShell } from "../../../layout/default";

export interface RegisterMessages {
  /** The site key of Turnstile; without it the widget is left out. */
  siteKey?: string;
  /** The sign-up failed; the message says why. */
  error?: string;
  /** The account exists already; the message says what to do. */
  notice?: string;
  /** The menus of the site shell. */
  site?: SiteShell;
}

/** `/register` — sign-up form. */
export function renderRegister(
  path: string,
  session: Session | null,
  { siteKey, error, notice, site }: RegisterMessages = {},
): string {
  return renderPage(
    {
      title: `${site?.siteName ?? "celld-hono"} — Register`,
      path,
      styles: ["form.css", "form-message.css"],
      scripts: turnstileScripts(siteKey),
      session,
      site,
    },
    <div class="card prose">
      <h1>Create an account</h1>
      {error ? <p class="form-message form-message--error">{error}</p> : null}
      {notice ? <p class="form-message form-message--notice">{notice}</p> : null}
      <form class="form form--narrow" method="post" action="/register">
        <label class="form__label" for="name">Name</label>
        <input class="form__input" id="name" name="name" type="text" autocomplete="name" required />
        <label class="form__label" for="email">Email</label>
        <input class="form__input" id="email" name="email" type="email" autocomplete="email" required />
        <label class="form__label" for="password">Password</label>
        <input
          class="form__input"
          id="password"
          name="password"
          type="password"
          autocomplete="new-password"
          required
          minlength={8}
        />
        <TurnstileWidget siteKey={siteKey} />
        <button class="form__button" type="submit">Create account</button>
      </form>
      <p>
        Already registered? <a href="/login">Sign in</a>.
      </p>
    </div>,
  );
}
