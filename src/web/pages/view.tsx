import type { Session } from "../../lib/auth";
import { editorAccess, isAdmin, mayAccess } from "../../lib/auth/access";
import type { Crumb } from "../../components/breadcrumbs";
import { renderPuckContent } from "../../lib/puck/render";
import { turnstileScripts } from "../../components/turnstile";
import { renderPage } from "../../layout/default";
import type { Asset } from "../../layout/default";
import type { SiteShell } from "../../layout/default";
import type { AppEnv } from "../../types";

const blockAssets: readonly Asset[] = [{ href: "/scripts/carousel.js", kind: "script" }];

/** One content entry rendered as a page. */
export interface ContentPage {
  id: number;
  title: string;
  content: string;
  authorId?: string | null;
  type?: string;
}

export interface RenderContentPageOptions {
  site?: SiteShell;
  responsiveImages?: boolean;
  env?: AppEnv["Bindings"];
  contactForm?: { siteKey?: string; sent?: boolean; error?: string };
  page?: number;
  canonical?: string;
  crumbs?: readonly Crumb[];
  robots?: string;
  notice?: string;
  description?: string;
  ogImageId?: string | null;
  createdAt?: Date;
  modifiedAt?: Date;
  editHref?: string;
}

function defaultEditHref(content: ContentPage): string {
  const type = content.type ?? "page";
  if (type === "page") return `/editor#/pages/${content.id}`;
  if (type === "post") return `/editor#/posts/${content.id}`;
  return `/editor#/entries/${content.id}`;
}

/** Renders a content entry (Puck body) as a public page. */
export async function renderContentPage(
  path: string,
  session: Session | null,
  content: ContentPage,
  { site, responsiveImages = false, env, contactForm, page = 1, canonical, crumbs, robots, notice, description, ogImageId, createdAt, modifiedAt, editHref }: RenderContentPageOptions = {},
): Promise<string> {
  const canEdit = session
    ? isAdmin(session.user) || (mayAccess(session.user, editorAccess) && content.authorId === session.user.id)
    : false;

  const rendered = env
    ? await renderPuckContent(content.content, env, {
        responsiveImages,
        currentPageId: content.type === "page" || content.type == null ? content.id : undefined,
        page,
        path,
        contactForm: {
          siteKey: contactForm?.siteKey ?? env.TURNSTILE_SITE_KEY,
          sent: contactForm?.sent,
          error: contactForm?.error,
        },
        form: {
          siteKey: contactForm?.siteKey ?? env.TURNSTILE_SITE_KEY,
          sent: contactForm?.sent,
          error: contactForm?.error,
        },
      })
    : { html: "", hasContact: false, hasForm: false };

  const needsFormAssets = rendered.hasContact || rendered.hasForm;
  const siteKey = contactForm?.siteKey ?? env?.TURNSTILE_SITE_KEY;
  const metaDesc = description || content.title;
  const isPost = content.type === "post";
  const mainJsonLd = canonical
    ? {
        "@context": "https://schema.org",
        "@type": isPost ? "BlogPosting" : "WebPage",
        headline: content.title,
        name: content.title,
        description: metaDesc,
        url: canonical,
        ...(ogImageId ? { image: `${new URL(canonical).origin}/media/file/${ogImageId}` } : {}),
        ...(createdAt instanceof Date ? { datePublished: createdAt.toISOString() } : {}),
        ...(modifiedAt instanceof Date ? { dateModified: modifiedAt.toISOString() } : {}),
        ...(site?.siteName ? { isPartOf: { "@type": "WebSite", name: site.siteName } } : {}),
      }
    : undefined;
  const breadcrumbJsonLd =
    canonical && crumbs && crumbs.length > 1
      ? {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((crumb, index) => {
            const itemUrl = crumb.href
              ? crumb.href.startsWith("http://") || crumb.href.startsWith("https://")
                ? crumb.href
                : `${new URL(canonical).origin}${crumb.href.startsWith("/") ? crumb.href : `/${crumb.href}`}`
              : canonical;
            return {
              "@type": "ListItem",
              position: index + 1,
              name: crumb.label,
              item: itemUrl,
            };
          }),
        }
      : undefined;
  const jsonLd = mainJsonLd && breadcrumbJsonLd ? [mainJsonLd, breadcrumbJsonLd] : mainJsonLd ?? breadcrumbJsonLd;

  return renderPage(
    {
      title: `${notice ? `[Preview] ${content.title}` : content.title} — ${site?.siteName ?? "celld-hono"}`,
      description: description || content.title,
      path,
      canonical,
      crumbs,
      robots,
      ogImage: ogImageId ? (canonical ? `${new URL(canonical).origin}/media/file/${ogImageId}` : `/media/file/${ogImageId}`) : undefined,
      jsonLd,
      styles: [
        "puck-blocks.css",
        "page.css",
        ...(needsFormAssets ? ["form.css", "form-message.css"] : []),
      ],
      assets: blockAssets,
      scripts: needsFormAssets
        ? [
            ...turnstileScripts(siteKey),
            ...(rendered.hasContact ? ["/scripts/contact-form.js"] : []),
            ...(rendered.hasForm ? ["/scripts/form.js"] : []),
          ]
        : [],
      session,
      site,
    },
    <article class="page prose">
      {notice ? <p class="page__notice" role="status">{notice}</p> : null}
      <h1>{content.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: rendered.html }} />
      {canEdit ? (
        <p class="page__edit">
          <a class="page__edit-link" href={editHref ?? defaultEditHref(content)} aria-label="Edit page" title="Edit page">
            ✎
          </a>
        </p>
      ) : null}
    </article>,
  );
}
