/**
 * The server-side check of a Turnstile token.
 *
 * The widget runs in the browser and hands a token to the form; the Worker
 * checks the token with the secret. The secret never leaves the Worker. The
 * widget itself lives in `src/components/turnstile.tsx`.
 */

import type { AppEnv } from "../types";

/** The endpoint that checks a token. */
const verifyUrl = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** The answer of the check. */
export interface TurnstileResult {
  /** True when the token belongs to a solved challenge of this site. */
  success: boolean;
  /** The codes of the failure, if there was one. */
  errors: string[];
}

/**
 * Checks the token of the widget.
 *
 * The address of the visitor goes with the request; the mail server of the
 * deployment does not need it.
 */
export async function verifyTurnstile(
  secret: string,
  token: string,
  remoteIp?: string,
): Promise<TurnstileResult> {
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) {
    body.set("remoteip", remoteIp);
  }
  const response = await fetch(verifyUrl, { method: "POST", body });
  if (!response.ok) {
    throw new Error(`Turnstile answered with ${response.status}.`);
  }
  const result = (await response.json()) as { success?: boolean; "error-codes"?: string[] };
  return { success: result.success === true, errors: result["error-codes"] ?? [] };
}

/** The result of the check of a form. */
export type TurnstileCheck = "passed" | "failed" | "not-configured";

/**
 * Checks the token of a form against the secret of the deployment.
 *
 * Without a secret the check cannot run: the deployment has to configure one.
 * The remote address of the visitor is not needed by the check, it only helps
 * Turnstile to judge the token.
 */
export async function checkTurnstile(
  env: AppEnv["Bindings"],
  token: string,
  remoteIp?: string,
): Promise<TurnstileCheck> {
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return "not-configured";
  }
  const result = await verifyTurnstile(secret, token, remoteIp);
  return result.success ? "passed" : "failed";
}
