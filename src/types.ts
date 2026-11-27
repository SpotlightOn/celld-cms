import type { Hono } from "hono";
import type { Auth, Session } from "./lib/auth";

/**
 * Hono environment for every route module. `Bindings` mirrors the bindings that
 * `wrangler.jsonc` declares; `wrangler types` generates them into
 * `worker-configuration.d.ts`.
 */
export interface AppEnv {
  Bindings: Env & {
    /** Better Auth signing secret; set it with `wrangler secret put`. */
    BETTER_AUTH_SECRET: string;
    /** Public origin of the deployment, for links and cookies. */
    BETTER_AUTH_URL?: string;
    /** Comma-separated addresses that get the admin role when they sign up. */
    ADMIN_EMAILS?: string;
    /** Host of the mail server. */
    SMTP_HOST?: string;
    /** Port of the mail server; 465 is TLS from the start, the default is 587. */
    SMTP_PORT?: string;
    /** User of the mail server. */
    SMTP_USER?: string;
    /** Password of the mail server. */
    SMTP_PASSWORD?: string;
    /** Sender of the mails. */
    SMTP_FROM?: string;
    /** Recipient of the contact mails. */
    SMTP_TO?: string;
    /** The site key of Turnstile; it is public and stands in the page. */
    TURNSTILE_SITE_KEY?: string;
    /** The secret of Turnstile; it stays in the Worker. */
    TURNSTILE_SECRET_KEY?: string;
    /** Enable Cloudflare Image Transformations for media images (`1`/`0`). */
    IMAGE_TRANSFORMATIONS?: string;
    /** Global site settings store. */
    SETTINGS: KVNamespace;
  };
  /** Per-request state the auth layer sets. */
  Variables: {
    /** The auth instance of the request, built on first use. */
    auth: Auth;
    /** The session of the signed-in user, set by the access guard. */
    session: Session | null;
    /** Cached global site settings for this request. */
    settings?: import("./lib/settings").SiteSettings;
    /** Cached site shell (menus + settings-derived name) for this request. */
    siteShell?: import("./lib/site-menus").SiteShell;
  };
}

/**
 * The app type that route modules receive. Routes take this type instead of
 * `new Hono()`, so a new binding reaches every route without touching it.
 */
export type App = Hono<AppEnv>;
