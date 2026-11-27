import { renderPage } from "../../../layout/default";
import type { NavItem } from "../../../components/navigation";
import type { Session } from "../../../lib/auth";
import type { SiteShell } from "../../../layout/default";

export interface VerifyMessages {
  /** The address the code belongs to. */
  email?: string;
  /** The code did not work; the message says why. */
  error?: string;
  /** A new code went out. */
  notice?: string;
  /** The menus of the site shell. */
  site?: SiteShell;
}

/** `/verify` — the confirmation of the address by the code of the mail. */
export function renderVerify(
  path: string,
  session: Session | null,
  { email = "", error, notice, site }: VerifyMessages = {},
): string {
  return renderPage(
    { title: `${site?.siteName ?? "celld-hono"} — Confirm`, path, styles: ["form.css", "form-message.css"], session, site },
    <div class="card prose">
      <h1>Confirm your address</h1>
      <p>
        The account stays inactive until the address is confirmed. We sent a code to the address
        of the sign-up; enter it here.
      </p>
      {error ? <p class="form-message form-message--error">{error}</p> : null}
      {notice ? <p class="form-message form-message--notice">{notice}</p> : null}
      <form class="form form--narrow" method="post" action="/verify">
        <label class="form__label" for="email">Email</label>
        <input
          class="form__input"
          id="email"
          name="email"
          type="email"
          autocomplete="email"
          required
          value={email}
        />
        <label class="form__label" for="otp">Code</label>
        <input
          class="form__input"
          id="otp"
          name="otp"
          type="text"
          inputMode="numeric"
          autocomplete="one-time-code"
          pattern="[0-9]*"
          required
        />
        <button class="form__button" type="submit">Confirm</button>
      </form>
      <form class="form form--narrow" method="post" action="/verify/resend">
        <input type="hidden" name="email" value={email} />
        <button class="form__button form__button--link" type="submit">Send a new code</button>
      </form>
    </div>,
  );
}
