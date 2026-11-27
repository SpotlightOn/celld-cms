/**
 * The widget of Turnstile, shared by every form that asks for it.
 *
 * The component renders the box of the challenge, the page loads the script of
 * the widget. The Worker checks the token with the secret — the secret never
 * reaches the browser.
 */

import type { JSX } from "hono/jsx/jsx-runtime";

/** The script of the widget; the head of the page loads it. */
export const turnstileScript = "https://challenges.cloudflare.com/turnstile/v0/api.js";

export interface TurnstileProps {
  /** The site key of the widget; without it the box is left out. */
  siteKey?: string;
}

/**
 * The scripts the head of a page needs for the widget.
 *
 * Without a site key there is no widget, so the page loads nothing.
 */
export function turnstileScripts(siteKey?: string): string[] {
  return siteKey ? [turnstileScript] : [];
}

/**
 * The box of the challenge.
 *
 * The script of the widget finds the box by its class and writes the token
 * into the surrounding form as a hidden field.
 */
export function TurnstileWidget({ siteKey }: TurnstileProps): JSX.Element | null {
  if (!siteKey) {
    return null;
  }
  return <div class="cf-turnstile" data-sitekey={siteKey} />;
}
