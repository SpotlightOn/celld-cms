/**
 * Redirects that carry the cookies of an auth response.
 *
 * Better Auth answers a sign-in with its own response, cookie included. The
 * route turns that response into a redirect, and the session cookie travels
 * with it.
 */

/** Redirects to `location` and carries the cookies of the auth response. */
export function redirectWithCookies(headers: Headers, location: string): Response {
  const responseHeaders = new Headers({ location });
  for (const cookie of headers.getSetCookie()) {
    responseHeaders.append("set-cookie", cookie);
  }
  return new Response(null, { status: 303, headers: responseHeaders });
}
