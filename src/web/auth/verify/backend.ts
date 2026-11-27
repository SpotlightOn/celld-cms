/**
 * The business logic of the verify page.
 */

import type { Auth } from "../../../lib/auth";

/**
 * Checks the code of the confirmation mail.
 *
 * The headers of the answer carry the cookie of the session: the confirmed
 * address is signed in at once.
 */
export async function confirmWithCode(
  auth: Auth,
  email: string,
  otp: string,
  headers: Headers,
): Promise<Headers | null> {
  try {
    const answer = await auth.api.verifyEmailOTP({
      body: { email, otp },
      headers,
      returnHeaders: true,
    });
    return answer.headers;
  } catch {
    return null;
  }
}

/** Sends a new code to the address. */
export async function sendNewCode(auth: Auth, email: string, headers: Headers): Promise<void> {
  await auth.api.sendVerificationOTP({
    body: { email, type: "email-verification" },
    headers,
  });
}
