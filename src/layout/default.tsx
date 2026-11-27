/**
 * Default document shell: head, header, footer.
 */

import type { JSX } from "hono/jsx/jsx-runtime";
import type { Session } from "../lib/auth";
import { renderToString } from "../lib/render";
import { Breadcrumbs, type Crumb } from "../components/breadcrumbs";
import { SiteNavigation, type NavItem } from "../components/navigation";
import { UserMenu } from "../components/user-menu";
import { ui } from "../lib/ui-strings";


/** The menus and identity of the site shell. */
export interface SiteShell {
  navItems: readonly NavItem[];
  footerItems: readonly NavItem[];
  /** Public name of the site. */
  siteName: string;
}

/** Stylesheets every page loads, ahead of the page-specific ones. */
const sharedStyles = ["shared.css"];

/** One asset of a page, served by the Worker. */
export interface Asset {
  /** The path of the asset. */
  href: string;
  /** What the browser does with it. */
  kind: "style" | "script";
  /** The script is a module; modules are deferred by themselves. */
  module?: boolean;
}

export interface PageProps {
  /** Document title. */
  title: string;
  /** Meta description for search engines. */
  description?: string;
  /** Request pathname, marks the active navigation item. */
  path: string;
  /** Canonical URL of the page (absolute). */
  canonical?: string;
  /** Robots directive for this page. */
  robots?: string;
  /** Open Graph image path or URL. */
  ogImage?: string;
  /** JSON-LD structured data object. */
  jsonLd?: Record<string, unknown> | readonly Record<string, unknown>[];
  /** Optional page heading rendered by the layout. */
  heading?: string;
  /** Component stylesheets from `public/styles` this page needs, after the shared ones. */
  styles?: readonly string[];
  /** The way through the pages, above the heading. */
  crumbs?: readonly Crumb[];
  /** The assets of the page itself, served by the Worker. */
  assets?: readonly Asset[];
  /** Scripts from the head of the page, e.g. the widget of a form. */
  scripts?: readonly string[];
  /** The session of the request; the header shows the user menu from it. */
  session: Session | null;
  /** The menus of the site shell. */
  site?: SiteShell;
}

export function renderPage(
  { title, description, path, canonical, robots, ogImage, jsonLd, heading, styles = [], crumbs, assets = [], scripts = [], session, site }: PageProps,
  content: JSX.Element,
): string {
  const navItems = site?.navItems;
  const footerItems = site?.footerItems ?? [];
  const siteName = site?.siteName ?? "celld-hono";
  const metaDescription = (description ?? "").trim() || siteName;
  const ogTitle = title;
  const document = (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta name="description" content={metaDescription} />
        {canonical ? <link rel="canonical" href={canonical} /> : null}
        {robots ? <meta name="robots" content={robots} /> : null}
        <meta property="og:title" content={ogTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:site_name" content={siteName} />
        {canonical ? <meta property="og:url" content={canonical} /> : null}
        {ogImage ? <meta property="og:image" content={ogImage} /> : null}
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content={ogImage ? "summary_large_image" : "summary"} />
        {ogImage ? <meta name="twitter:image" content={ogImage} /> : null}
        {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} /> : null}
        <meta name="theme-color" content="#2f5bd7" />
        <link rel="alternate" type="application/rss+xml" title={`${siteName} feed`} href="/feed.xml" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="alternate icon" href="/favicon.ico" sizes="16x16" />
        <link rel="manifest" href="/site.webmanifest" />
        {[...sharedStyles, ...styles].map((file) => (
          <link rel="stylesheet" href={`/styles/${file}`} />
        ))}
        {assets.map((asset) =>
          asset.kind === "style" ? (
            <link rel="stylesheet" href={asset.href} />
          ) : asset.module ? (
            <script src={asset.href} type="module" />
          ) : (
            <script src={asset.href} defer />
          ),
        )}
        <script src="/scripts/main-nav.js" defer />
        {scripts.map((source) => (
          <script src={source} async defer />
        ))}
      </head>
      <body>
        <a class="skip-link" href="#content">{ui.common.skipToContent}</a>
        <header class="header">
          <div class="header__inner">
            <a class="header__brand" href="/">{siteName}</a>
            <div class="header__tools">
              <SiteNavigation path={path} items={navItems} />
              <UserMenu session={session} />
            </div>
          </div>
        </header>
        <main id="content" tabIndex={-1}>
          {crumbs ? <Breadcrumbs items={crumbs} /> : null}
          {heading ? <h1>{heading}</h1> : null}
          {content}
        </main>
        <footer class="footer">
          <div class="footer__inner">
            <span class="footer__copy">{ui.layout.footerNote}</span>
            {footerItems.length > 0 ? (
              <nav class="footer__nav" aria-label="Footer">
                <ul class="footer__list">
                  {footerItems.map(({ href, label, newTab }) => (
                    <li>
                      <a
                        class="footer__link"
                        href={href}
                        target={newTab ? "_blank" : undefined}
                        rel={newTab ? "noopener noreferrer" : undefined}
                      >
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
          </div>
        </footer>
      </body>
    </html>
  );
  return `<!doctype html>\n${renderToString(document)}`;
}
