import { renderPage } from "../../layout/default";
import type { NavItem } from "../../components/navigation";
import type { Session } from "../../lib/auth";
import type { SiteShell } from "../../layout/default";

/** Fallback view for routes the app does not define. */
export function renderNotFound(
  path: string,
  session: Session | null,
  site?: SiteShell,
): string {
  const siteName = site?.siteName ?? "celld-hono";
  return renderPage(
    { title: `${siteName} — Page not found`, path, session, site },
    <>
      <h1>Page not found</h1>
      <div class="card prose">
        <p>The page you requested could not be found.</p>
        <p><code>{path}</code></p>
        <p>
          <a href="/">Go to the home page</a>
          {" · "}
          <a href="/contact">Contact</a>
        </p>
      </div>
    </>,
  );
}
