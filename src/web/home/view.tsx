import { renderPage } from "../../layout/default";
import type { NavItem } from "../../components/navigation";
import { PageLinks } from "../../components/page-links";
import { visiblePages } from "../../components/user-menu";
import type { Session } from "../../lib/auth";
import type { SiteShell } from "../../layout/default";

/** `/` — hello world and the session panel. */
export function renderHome(
  path: string,
  session: Session | null,
  site?: SiteShell,
  canonical?: string,
): string {
  return renderPage(
    { title: `${site?.siteName ?? "celld-hono"} — Home`, description: `${site?.siteName ?? "celld-hono"} starter: a Hono app rendered in a Worker on Cloudflare.`, path, canonical, session, site },
    <>
      <h1>Hello, world</h1>
      <div class="card prose">
        <p>This is the celld-hono starter: a Hono app that renders its HTML in a
        Worker and runs on Cloudflare, or on a celld fleet without changes.</p>
        <p>Pick a page from the header navigation to continue.</p>
        {session ? (
          <p>
            Signed in as <strong>{session.user.name}</strong> ·{" "}
            <PageLinks pages={visiblePages(session)} />
          </p>
        ) : (
          <p>
            <a href="/login">Sign in</a> or <a href="/register">create an account</a>.
          </p>
        )}
      </div>
    </>,
  );
}
