/**
 * The code of the confirmation.
 *
 * The plugin of Better Auth stores the code, the app sends the mail: every
 * mail of the app goes through `sendMail` — the same sender, the same
 * dialogue — and a refusal of the mail server reaches the visitor instead of
 * a line in the log alone.
 */

import { sendMail } from "../mail";
import type { AppEnv } from "../../types";
import type { Auth } from "./index";

/**
 * The result of the sending of a code.
 *
 * `no-account` and `sent` say the same thing to the visitor, so an address
 * cannot be probed.
 */
export type CodeResult = "sent" | "no-account" | "failed";

/**
 * Sends the code of an address to it.
 *
 * Without a stored code nothing goes out: the address does not belong to an
 * account.
 *
 * A refusal of the mail server is logged and reported as `failed`, so the
 * caller can tell the visitor that the code did not go out.
 */
export async function sendCode(
  auth: Auth,
  env: AppEnv["Bindings"],
  email: string,
): Promise<CodeResult> {
  const { otp } = await auth.api.getVerificationOTP({
    query: { email, type: "email-verification" },
  });
  if (!otp) {
    return "no-account";
  }
  try {
    await sendMail(env, {
      to: email,
      subject: "Confirm your address",
      text: `Your code is ${otp}. It is valid for 5 minutes.`,
    });
  } catch (error) {
    console.error(`[mail] the code of ${email} did not go out:`, error);
    return "failed";
  }
  return "sent";
}
