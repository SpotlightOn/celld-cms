import { describe, expect, it } from "vitest";
import { Breadcrumbs } from "../src/components/breadcrumbs";
import { fallbackNavItems, SiteNavigation } from "../src/components/navigation";
import { UserMenu } from "../src/components/user-menu";
import type { Session } from "../src/lib/auth";
import { renderToString } from "../src/lib/render";
import { renderPage } from "../src/layout/default";

/** A session of a signed-in user; the views only read the name and the mail. */
const session = {
  session: { id: "session-id", token: "token", userId: "user-id" },
  user: { id: "user-id", name: "Ada Min", email: "ada@example.com", role: "user" },
} as unknown as Session;

/** The same user with the admin role. */
const adminSession = {
  session: { id: "session-id", token: "token", userId: "user-id" },
  user: { id: "user-id", name: "Ada Min", email: "ada@example.com", role: "admin" },
} as unknown as Session;

describe("SiteNavigation", () => {
  it("marks the item that matches the path as current", () => {
    const html = renderToString(<SiteNavigation path="/contact" />);
    expect(html).toContain('href="/contact" aria-current="page"');
    expect(html).not.toContain('href="/" aria-current="page"');
  });

  it("renders every fallback item when no dynamic items are provided", () => {
    const html = renderToString(<SiteNavigation path="/" />);
    for (const { href, label } of fallbackNavItems) {
      expect(html).toContain(`href="${href}"`);
      expect(html).toContain(`>${label}</a>`);
    }
  });

  it("renders provided dynamic items instead of the fallback", () => {
    const html = renderToString(
      <SiteNavigation path="/about" items={[{ href: "/about", label: "About" }, { href: "/blog", label: "Blog" }]} />,
    );
    expect(html).toContain('href="/about" aria-current="page"');
    expect(html).toContain(">Blog</a>");
    expect(html).not.toContain('href="/contact"');
  });
});

describe("UserMenu", () => {
  it("offers the sign-in link without a session", () => {
    const html = renderToString(<UserMenu session={null} />);
    expect(html).toContain('href="/login"');
    expect(html).toContain(">Login<");
    expect(html).not.toContain("Ada Min");
  });

  it("shows the user and the pages of the account with a session", () => {
    const html = renderToString(<UserMenu session={session} />);
    expect(html).toContain("Ada Min");
    expect(html).toContain("ada@example.com");
    expect(html).toContain('href="/account"');
    expect(html).toContain('action="/logout"');
    expect(html).not.toContain('href="/login"');
  });

  it("hides the pages the user may not open", () => {
    const user = renderToString(<UserMenu session={session} />);
    expect(user).toContain('href="/account"');
    expect(user).not.toContain('href="/editor"');
    expect(user).not.toContain('href="/admin"');

    const admin = renderToString(<UserMenu session={adminSession} />);
    expect(admin).toContain('href="/account"');
    expect(admin).not.toContain('href="/editor"');
    expect(admin).toContain('href="/admin"');
  });
});

describe("Breadcrumbs", () => {
  it("links the way back and marks the page itself", () => {
    const html = renderToString(
      <Breadcrumbs items={[{ href: "/admin/pages", label: "Pages" }, { label: "New page" }]} />,
    );
    expect(html).toContain('class="breadcrumbs"');
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('href="/admin/pages">Pages</a>');
    expect(html).toContain('<span aria-current="page">New page</span>');
  });

  it("renders nothing without items", () => {
    expect(renderToString(<Breadcrumbs items={[]} />)).toBe("");
  });
});

describe("renderPage", () => {
  it("renders a full document around the content", () => {
    const html = renderPage({ title: "T", path: "/", session: null }, <><h1>H</h1><p>c</p></>);
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<title>T</title>");
    expect(html).toContain("<h1>H</h1>");
    expect(html).toContain("<p>c</p>");
    expect(html).toContain('class="main-nav"');
    expect(html).toContain("<footer");
  });

  it("does not force a heading", () => {
    const html = renderPage({ title: "T", path: "/", session: null }, <p>c</p>);
    expect(html).not.toContain("<h1>");
  });

  it("links the shared stylesheet on every page", () => {
    const html = renderPage({ title: "T", path: "/", session: null }, <p />);
    expect(html).toContain('<link rel="stylesheet" href="/styles/shared.css"/>');
  });

  it("appends page stylesheets after the shared ones", () => {
    const html = renderPage(
      { title: "T", path: "/hi", styles: ["emoji.css"], session: null },
      <p />,
    );
    expect(html).toContain('<link rel="stylesheet" href="/styles/emoji.css"/>');
    expect(html.indexOf("/styles/base.css")).toBeLessThan(html.indexOf("/styles/emoji.css"));
  });

  it("escapes dynamic values", () => {
    const html = renderPage(
      { title: "<script>", path: "/", session: null },
      <><h1>&amp;</h1><p>{"<em>raw</em>"}</p></>,
    );
    expect(html).toContain("<title>&lt;script&gt;</title>");
    expect(html).toContain("<h1>&amp;</h1>");
    expect(html).toContain("<p>&lt;em&gt;raw&lt;/em&gt;</p>");
  });

  it("puts the user menu into the header", () => {
    const anonymous = renderPage({ title: "T", path: "/", session: null }, <p />);
    expect(anonymous).toContain('class="user-menu"');
    expect(anonymous).toContain('href="/login"');

    const signedIn = renderPage({ title: "T", path: "/", session }, <p />);
    expect(signedIn).toContain("Ada Min");
  });

  it("puts the breadcrumb above the content", () => {
    const html = renderPage(
      {
        title: "T",
        path: "/admin",
        crumbs: [{ href: "/admin/pages", label: "Pages" }, { label: "New page" }],
        session: null,
      },
      <h1>H</h1>,
    );
    expect(html).toContain('class="breadcrumbs"');
    expect(html.indexOf('class="breadcrumbs"')).toBeLessThan(html.indexOf("<h1>H</h1>"));
  });
});
