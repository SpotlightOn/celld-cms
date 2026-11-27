import { submitContact } from "../contact/backend";
import { checkRateLimit, contactRateLimitKey } from "../../lib/rate-limit";
import type { Route } from "../route";

/** `POST /api/contact` — sends a contact message. */
export const contactApiSubmitRoute: Route = {
  path: "/api/contact",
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
      const form = await c.req.parseBody();
      payload = form as Record<string, unknown>;
    }

    const name = String(payload.name ?? "").trim();
    const email = String(payload.email ?? "").trim();
    const message = String(payload.message ?? "").trim();
    const token = String(payload["cf-turnstile-response"] ?? payload.token ?? "");

    const result = await submitContact(
      c.env,
      { name, email, message },
      token,
      c.req.header("cf-connecting-ip"),
    );

    if (result === "sent") {
      return c.json({ ok: true, message: "Thanks — your message is on its way." });
    }
    if (result === "invalid") {
      return c.json({ ok: false, error: "Please provide a valid name, email, and message." }, 400);
    }
    if (result === "not-configured") {
      return c.json({ ok: false, error: "The contact form is not configured." }, 500);
    }
    return c.json({ ok: false, error: "The check of the form did not pass. Please try again." }, 400);
  },
};
