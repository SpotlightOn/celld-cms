import { submitForm } from "../form/backend";
import { checkRateLimit, contactRateLimitKey } from "../../lib/rate-limit";
import type { Route } from "../route";

export const formApiSubmitRoute: Route = {
  path: "/api/form",
  method: "POST",
  handler: async (c) => {
    const rate = await checkRateLimit(c.env, contactRateLimitKey(c.req.header("cf-connecting-ip")), {
      limit: 5,
      windowSeconds: 600,
    });
    if (!rate.allowed) {
      return c.json(
        { ok: false, error: "Too many requests. Please try again later." },
        429,
        { "Retry-After": String(rate.retryAfter) },
      );
    }

    const contentType = c.req.header("content-type") ?? "";
    let payload: Record<string, unknown> = {};
    if (contentType.includes("application/json")) {
      payload = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    } else {
      payload = (await c.req.parseBody()) as Record<string, unknown>;
    }

    const token = String(payload["cf-turnstile-response"] ?? payload.token ?? "");
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (typeof v === "string") fields[k] = v;
      else if (v != null && typeof v !== "object") fields[k] = String(v);
    }

    const result = await submitForm(c.env, fields, token, c.req.header("cf-connecting-ip"));
    if (result === "sent") return c.json({ ok: true, message: "Thanks — your submission was sent." });
    if (result === "invalid") return c.json({ ok: false, error: "Please fill out the form." }, 400);
    if (result === "not-configured") return c.json({ ok: false, error: "The form is not configured." }, 500);
    return c.json({ ok: false, error: "The check of the form did not pass. Please try again." }, 400);
  },
};
