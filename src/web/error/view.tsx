import { renderPage } from "../../layout/default";
import type { NavItem } from "../../components/navigation";
import type { Session } from "../../lib/auth";
import type { SiteShell } from "../../layout/default";

/** Error page for the statuses the app answers with. */
export function renderError(
  status: number,
  message: string,
  path: string,
  session: Session | null,
  site?: SiteShell,
): string {
  const title = errorHeading(status);
  const siteName = site?.siteName ?? "celld-hono";
  return renderPage(
    { title: `${siteName} — ${title}`, path, session, site },
    <>
      <h1>{title}</h1>
      <div class="card prose">
        <p>{message}</p>
        {status === 401 ? (
          <p>
            <a href="/login">Sign in</a> to continue.
          </p>
        ) : null}
        <p>
          <a href="/">Go to the home page</a>
          {status !== 401 ? <>{" · "}<a href="/contact">Contact</a></> : null}
        </p>
      </div>
    </>,
  );
}

function errorHeading(status: number): string {
  if (status === 401) {
    return "Sign in required";
  }
  if (status === 403) {
    return "Not allowed";
  }
  return "Something went wrong";
}
