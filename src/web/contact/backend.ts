/**
 * The business logic of the contact page.
 */

import { sendMail, smtpConfig } from "../../lib/mail";
import { checkTurnstile } from "../../lib/turnstile";
import type { AppEnv } from "../../types";

/** One message of the contact form. */
export interface ContactMessage {
  /** The name of the visitor. */
  name: string;
  /** The address of the visitor. */
  email: string;
  /** The text of the message. */
  message: string;
}

/** The result of a submission of the form. */
export type ContactResult = "sent" | "not-confirmed" | "not-configured" | "invalid";

const maxNameLength = 120;
const maxEmailLength = 254;
const maxMessageLength = 5000;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeText(value: string, max: number): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

/** Normalizes and validates a contact message. */
export function normalizeContactMessage(input: Partial<ContactMessage>): ContactMessage | null {
  const name = sanitizeText(String(input.name ?? ""), maxNameLength);
  const email = String(input.email ?? "").trim().slice(0, maxEmailLength).toLowerCase();
  const message = String(input.message ?? "").trim().slice(0, maxMessageLength);
  if (!name || !email || !message) return null;
  if (!emailPattern.test(email)) return null;
  return { name, email, message };
}

/**
 * Checks the form and sends the message.
 *
 * The token of the widget goes to Turnstile, the secret stays in the Worker.
 * The mail goes to the owner of the site: `SMTP_TO`, or the sender of the mail
 * server. Without a mail server the message goes to the log of the dev server.
 */
export async function submitContact(
  env: AppEnv["Bindings"],
  contact: ContactMessage,
  token: string,
  remoteIp?: string,
): Promise<ContactResult> {
  const normalized = normalizeContactMessage(contact);
  if (!normalized) {
    return "invalid";
  }

  const check = await checkTurnstile(env, token, remoteIp);
  if (check === "not-configured") {
    return "not-configured";
  }
  if (check === "failed") {
    return "not-confirmed";
  }

  const config = smtpConfig(env);
  const to = config ? (env.SMTP_TO ?? config.from) : normalized.email;
  await sendMail(env, {
    to,
    subject: `Contact from ${normalized.name}`,
    text: `Name: ${normalized.name}\nEmail: ${normalized.email}\n\n${normalized.message}`,
  });
  return "sent";
}
