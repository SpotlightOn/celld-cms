import { sendMail, smtpConfig } from "../../lib/mail";
import { checkTurnstile } from "../../lib/turnstile";
import type { AppEnv } from "../../types";

export type FormSubmitResult = "sent" | "not-confirmed" | "not-configured" | "invalid";

const maxFieldLength = 5000;
const maxFields = 50;

function clean(value: unknown): string {
  return String(value ?? "").trim().slice(0, maxFieldLength);
}

export async function submitForm(
  env: AppEnv["Bindings"],
  fields: Record<string, string>,
  token: string,
  remoteIp?: string,
): Promise<FormSubmitResult> {
  const entries = Object.entries(fields)
    .map(([k, v]) => [clean(k).slice(0, 120), clean(v)] as const)
    .filter(([k, v]) => k && k !== "cf-turnstile-response" && k !== "token" && v !== "")
    .slice(0, maxFields);
  if (entries.length === 0) return "invalid";

  const check = await checkTurnstile(env, token, remoteIp);
  if (check === "not-configured") return "not-configured";
  if (check === "failed") return "not-confirmed";

  const config = smtpConfig(env);
  const emailField = entries.find(([k]) => /email/i.test(k))?.[1] ?? "";
  const to = config ? (env.SMTP_TO ?? config.from) : emailField;
  const body = entries.map(([k, v]) => `${k}: ${v}`).join("\n");
  await sendMail(env, { to, subject: "Form submission", text: body });
  return "sent";
}
