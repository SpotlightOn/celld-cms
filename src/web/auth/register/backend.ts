/**
 * The business logic of the register page.
 */

import type { Auth } from "../../../lib/auth";
import { sendCode } from "../../../lib/auth/code";
import { checkTurnstile } from "../../../lib/turnstile";
import type { AppEnv } from "../../../types";

/** What the sign-up form holds. */
export interface SignUp {
  /** The name of the new user. */
  name: string;
  /** The address of the new user. */
  email: string;
  /** The password of the new user. */
  password: string;
  /** The token of the challenge of the form. */
  token: string;
  /** The address of the visitor, for the check of the challenge. */
  remoteIp?: string;
}

/** The result of a sign-up. */
export type RegisterResult = "created" | "not-confirmed" | "not-configured" | "failed" | "no-mail";

/**
 * Checks the form, creates the account and sends the code.
 *
 * The token of the widget goes to Turnstile, the secret stays in the Worker.
 * The address stays unconfirmed: the sign-up creates no session, and the
 * sign-in of an unconfirmed address fails until the code of the mail is
 * entered.
 */
export async function register(
  auth: Auth,
  env: AppEnv["Bindings"],
  signUp: SignUp,
  headers: Headers,
): Promise<RegisterResult> {
  const check = await checkTurnstile(env, signUp.token, signUp.remoteIp);
  if (check === "not-configured") {
    return "not-configured";
  }
  if (check === "failed") {
    return "not-confirmed";
  }

  try {
    await auth.api.signUpEmail({
      body: { name: signUp.name, email: signUp.email, password: signUp.password },
      headers,
    });
  } catch {
    return "failed";
  }

  // The code goes out through the same mail function as every other mail.
  const sent = await sendCode(auth, env, signUp.email);
  return sent === "sent" ? "created" : "no-mail";
}
