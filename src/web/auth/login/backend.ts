/**
 * The business logic of the login page.
 */

import { APIError } from "better-auth/api";
import type { Auth } from "../../../lib/auth";

/** The result of a sign-in. */
export type SignInResult =
  | { ok: true; headers: Headers }
  | { ok: false; reason: "wrong-credentials" | "not-confirmed" };

/**
 * Signs the user in.
 *
 * The headers of the answer carry the cookie of the session. An address that
 * is not confirmed yet fails with `not-confirmed`; Better Auth sends a new
 * code with it.
 */
export async function signIn(
  auth: Auth,
  email: string,
  password: string,
  headers: Headers,
): Promise<SignInResult> {
  try {
    const answer = await auth.api.signInEmail({
      body: { email, password },
      headers,
      returnHeaders: true,
    });
    return { ok: true, headers: answer.headers };
  } catch (error) {
    if (error instanceof APIError && error.body?.code === "EMAIL_NOT_VERIFIED") {
      return { ok: false, reason: "not-confirmed" };
    }
    return { ok: false, reason: "wrong-credentials" };
  }
}
