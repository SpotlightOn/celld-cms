/**
 * The mail transport.
 *
 * The mails go out through the SMTP server of the deployment. Without its
 * configuration they go to the log, which is the way to develop the sign-up
 * flow: the code of the confirmation stands in the output of the dev server.
 */

import type { AppEnv } from "../types";
import { sendMail as sendSmtpMail, type SmtpConfig } from "./smtp";

/** One mail. */
export interface Mail {
  /** The address of the recipient. */
  to: string;
  /** The subject line. */
  subject: string;
  /** The body, as plain text. */
  text: string;
}

/** The variables the mail server needs. */
const requiredVariables = ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD"] as const;

/** The mail server of the deployment, if it has one. */
export function smtpConfig(env: AppEnv["Bindings"]): SmtpConfig | null {
  const host = env.SMTP_HOST;
  const user = env.SMTP_USER;
  const password = env.SMTP_PASSWORD;
  if (!host || !user || !password) {
    return null;
  }
  return {
    host,
    port: Number(env.SMTP_PORT ?? 587),
    user,
    password,
    from: env.SMTP_FROM ?? user,
  };
}

/** The names of the variables the mail server misses. */
export function missingMailVariables(env: AppEnv["Bindings"]): string[] {
  return requiredVariables.filter((name) => !env[name]);
}

/**
 * Sends a mail.
 *
 * The mail server needs `SMTP_HOST`, `SMTP_USER` and `SMTP_PASSWORD`;
 * `SMTP_PORT` (587), `SMTP_FROM` and `SMTP_TO` are optional.
 */
export async function sendMail(env: AppEnv["Bindings"], mail: Mail): Promise<void> {
  const config = smtpConfig(env);
  if (!config) {
    const missing = missingMailVariables(env);
    console.warn(
      `[mail] the mail server is not configured (missing: ${missing.join(", ") || "none"}), ` +
        "the mail goes to the log.",
    );
    console.log(`[mail] to=${mail.to} subject=${mail.subject}\n${mail.text}`);
    return;
  }
  await sendSmtpMail(config, mail);
  console.log(`[mail] sent to ${mail.to}: ${mail.subject}`);
}
