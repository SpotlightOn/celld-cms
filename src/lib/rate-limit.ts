import type { AppEnv } from "../types";

export interface RateLimitOptions {
  /** Maximum requests allowed in the window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}

/** Fixed-window rate limit stored atomically in D1. */
export async function checkRateLimit(
  env: AppEnv["Bindings"],
  key: string,
  { limit, windowSeconds }: RateLimitOptions,
): Promise<RateLimitResult> {
  const now = Math.floor(Date.now() / 1000);
  const resetAt = now + windowSeconds;
  const row = await env.DB.prepare(
    `INSERT INTO rate_limit (key, count, reset_at)
     VALUES (?1, 1, ?2)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN reset_at <= ?3 THEN 1 ELSE count + 1 END,
       reset_at = CASE WHEN reset_at <= ?3 THEN ?2 ELSE reset_at END
     RETURNING count, reset_at`,
  )
    .bind(key, resetAt, now)
    .first<{ count: number; reset_at: number }>();

  const count = Number(row?.count ?? 1);
  const windowReset = Number(row?.reset_at ?? resetAt);
  const retryAfter = Math.max(windowReset - now, 1);
  if (count > limit) {
    return { allowed: false, remaining: 0, retryAfter };
  }
  return { allowed: true, remaining: Math.max(limit - count, 0), retryAfter };
}

/** Returns a rate-limit key for a named action and IP. */
export function rateLimitKey(action: string, ip?: string | null): string {
  const value = (ip || "unknown").trim() || "unknown";
  return `${action}:${value}`;
}

/** Returns a rate-limit key for contact/form submissions by IP. */
export function contactRateLimitKey(ip?: string | null): string {
  return rateLimitKey("contact", ip);
}
