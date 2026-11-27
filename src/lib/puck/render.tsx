import { renderBlogArchive } from "../blog";
import { renderTeasers } from "../teaser";
import { hasContactFormBlock, renderContactFormBlocks } from "../contact-form";
import { hasFormBlock, renderFormBlocks } from "../form-block";
import { applyResponsiveImages } from "../image-presets";
import { sanitizeHtml } from "../sanitize";
import type { AppEnv } from "../../types";
import { heroBackground } from "./colors";
import { migratePuckData } from "./migrate";
import { parsePuckData, type PuckComponent, type PuckData } from "./types";

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function styleAttr(style: Record<string, string | undefined>): string {
  const parts = Object.entries(style)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${k}:${v}`);
  return parts.length ? ` style="${esc(parts.join(";"))}"` : "";
}

function renderRichText(html: unknown): string {
  return sanitizeHtml(String(html ?? ""));
}

function renderChildren(items: PuckComponent[] | undefined, ctx: RenderCtx): string {
  return (items ?? []).map((item) => renderComponent(item, ctx)).join("");
}

function slotItems(value: unknown): PuckComponent[] {
  return Array.isArray(value) ? (value as PuckComponent[]) : [];
}

interface RenderCtx {
  data: PuckData;
  responsiveImages: boolean;
}

function renderComponent(item: PuckComponent, ctx: RenderCtx): string {
  const p = item.props || {};
  switch (item.type) {
    case "Heading": {
      const level = Number(p.level) || 2;
      const tag = level >= 1 && level <= 6 ? `h${level}` : "h2";
      return `<${tag} class="pb-heading pb-block">${esc(p.text)}</${tag}>`;
    }
    case "Text": {
      const raw = String(p.text ?? "");
      if (/<[a-z][\s\S]*>/i.test(raw)) return `<div class="pb-richtext prose pb-block">${renderRichText(raw)}</div>`;
      return `<p class="pb-text pb-block">${esc(raw)}</p>`;
    }
    case "RichText":
      return `<div class="pb-richtext prose pb-block">${renderRichText(p.content ?? p.text)}</div>`;
    case "Button": {
      const label = String(p.label ?? "").trim();
      if (!label) return "";
      const href = esc(String(p.href ?? "#").trim() || "#");
      return `<a class="pb-button pb-block" href="${href}">${esc(label)}</a>`;
    }
    case "Image": {
      const src = String(p.src ?? "").trim();
      if (!src) return "";
      const caption = String(p.caption ?? "").trim();
      const credit = String(p.credit ?? "").trim();
      const img = `<img class="pb-image${caption || credit ? "" : " pb-block"}" src="${esc(src)}" alt="${esc(p.alt ?? "")}" loading="lazy" decoding="async" />`;
      if (!caption && !credit) return img;
      const parts = [
        caption ? `<span class="pb-figcaption-text">${esc(caption)}</span>` : "",
        credit ? `<span class="pb-figcaption-credit">${esc(credit)}</span>` : "",
      ].filter(Boolean).join(" ");
      return `<figure class="pb-image-figure pb-block">${img}<figcaption class="pb-figcaption">${parts}</figcaption></figure>`;
    }
    case "Card": {
      const title = String(p.title ?? "").trim();
      const desc = String(p.description ?? "").trim();
      const dark = String(p.variant ?? "light") === "dark";
      const variant = dark ? " pb-card--dark" : "";
      return `<div class="pb-card pb-block${variant}">${title ? `<div class="pb-card__title">${esc(title)}</div>` : ""}${desc ? `<div class="pb-card__description">${esc(desc)}</div>` : ""}</div>`;
    }
    case "Section": {
      const padding = String(p.padding ?? "48px");
      const maxWidth = String(p.maxWidth ?? "1200px");
      const mw = maxWidth && maxWidth !== "none" ? maxWidth : "none";
      const style = styleAttr({ "--pb-section-padding": padding, "--pb-section-max": mw });
      return `<section class="pb-section pb-block"${style}>${renderChildren(slotItems(p.content), ctx)}</section>`;
    }
    case "Columns": {
      const count = Number(p.columns) === 3 ? 3 : 2;
      const slots = [p.column1, p.column2, p.column3].slice(0, count).map(slotItems);
      const cols = slots.map((slot) => `<div class="pb-columns__col">${renderChildren(slot, ctx)}</div>`).join("");
      return `<div class="pb-columns pb-block" data-columns="${count}"><div class="pb-columns__grid" style="--pb-columns:${count}">${cols}</div></div>`;
    }
    case "Flex": {
      const direction = String(p.direction ?? "row");
      const gap = Math.max(0, Number(p.gap) || 0);
      const wrap = String(p.wrap ?? "wrap");
      const style = styleAttr({ "--pb-flex-direction": direction, "--pb-flex-wrap": wrap, gap: `${gap}px` });
      return `<div class="pb-flex pb-block"${style}>${renderChildren(slotItems(p.items), ctx)}</div>`;
    }
    case "Grid": {
      const cols = Math.max(1, Math.min(Number(p.columns) || 3, 12));
      const gap = Math.max(0, Number(p.gap) || 16);
      const style = styleAttr({ "--pb-grid-cols": String(cols), gap: `${gap}px` });
      return `<div class="pb-grid pb-block"${style}>${renderChildren(slotItems(p.items), ctx)}</div>`;
    }
    case "Space":
      return `<div class="pb-space pb-block"${styleAttr({ height: String(p.size ?? "24px") })}></div>`;
    case "Spacer": {
      const size = Math.min(Math.max(Number(p.size) || 24, 0), 400);
      return `<div class="pb-spacer pb-block"${styleAttr({ height: `${size}px` })}></div>`;
    }
    case "Hero": {
      const align = String(p.align) === "left" ? "left" : "center";
      const title = String(p.title ?? "").trim();
      const desc = String(p.description ?? "").trim();
      const image = String(p.backgroundImage ?? "").trim();
      const palette = heroBackground(p.backgroundColor);
      const bg = image
        ? `linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.45)), url('${esc(image)}') center / cover no-repeat`
        : palette.background;
      const fg = image ? "#ffffff" : palette.color;
      const style = styleAttr({ "--pb-hero-bg": bg, "--pb-hero-fg": fg, "--pb-hero-align": align });
      return `<section class="pb-hero pb-block"${style}>${title ? `<h1 class="pb-hero__title">${esc(title)}</h1>` : ""}${desc ? `<p class="pb-hero__description">${esc(desc)}</p>` : ""}</section>`;
    }
    case "FeatureGrid": {
      const title = String(p.title ?? "").trim();
      const items = Array.isArray(p.items) ? p.items : [];
      const cards = items
        .map((it: any) => `<div class="pb-features__item">${esc(it?.title ?? "") ? `<div class="pb-features__item-title">${esc(it?.title ?? "")}</div>` : ""}${esc(it?.description ?? "") ? `<div class="pb-features__item-text">${esc(it?.description ?? "")}</div>` : ""}</div>`)
        .join("");
      return `<section class="pb-features pb-block">${title ? `<h2 class="pb-features__title">${esc(title)}</h2>` : ""}<div class="pb-features__grid">${cards}</div></section>`;
    }
    case "FeatureSplit": {
      const title = String(p.title ?? "").trim();
      const desc = String(p.description ?? "").trim();
      const image = String(p.image ?? "").trim();
      const text = `<div class="pb-split__text">${title ? `<h2 class="pb-split__title">${esc(title)}</h2>` : ""}${desc ? `<p class="pb-split__description">${esc(desc)}</p>` : ""}</div>`;
      const media = `<div class="pb-split__media">${image ? `<img class="pb-split__image" src="${esc(image)}" alt="" loading="lazy" decoding="async" />` : `<div class="pb-image-empty">No image</div>`}</div>`;
      return `<section class="pb-split pb-block">${text}${media}</section>`;
    }
    case "Logos": {
      const items = Array.isArray(p.items) ? p.items : [];
      const imgs = items
        .map((l: any) => {
          const url = String(l?.imageUrl ?? "").trim();
          return url ? `<img class="pb-logos__item" src="${esc(url)}" alt="${esc(l?.alt ?? "")}" loading="lazy" decoding="async" />` : "";
        })
        .join("");
      return imgs ? `<div class="pb-logos pb-block">${imgs}</div>` : "";
    }
    case "Stats": {
      const items = Array.isArray(p.items) ? p.items : [];
      const inner = items
        .map((it: any) => `<div class="pb-stats__item"><div class="pb-stats__value">${esc(it?.value ?? "")}</div><div class="pb-stats__label">${esc(it?.label ?? "")}</div></div>`)
        .join("");
      return `<div class="pb-stats pb-block">${inner}</div>`;
    }
    case "CTA": {
      const title = String(p.title ?? "").trim();
      const desc = String(p.description ?? "").trim();
      const label = String(p.buttonLabel ?? "").trim();
      const href = esc(String(p.buttonHref ?? "#").trim() || "#");
      const btn = label ? `<a class="pb-button pb-cta__action" href="${href}">${esc(label)}</a>` : "";
      return `<section class="pb-cta pb-block">${title ? `<h2 class="pb-cta__title">${esc(title)}</h2>` : ""}${desc ? `<p class="pb-cta__description">${esc(desc)}</p>` : ""}${btn}</section>`;
    }
    case "Carousel": {
      const slides = Array.isArray(p.slides) ? p.slides : [];
      const inner = slides
        .map((s: any) => {
          const image = String(s?.image ?? "").trim();
          const heading = String(s?.heading ?? "").trim();
          const text = String(s?.text ?? "").trim();
          const buttonLabel = String(s?.buttonLabel ?? "").trim();
          const buttonHref = String(s?.buttonHref ?? "#").trim() || "#";
          const parts: string[] = [];
          if (image) parts.push(`<img src="${esc(image)}" alt="" loading="lazy" decoding="async" />`);
          if (heading) parts.push(`<h3>${esc(heading)}</h3>`);
          if (text) parts.push(`<p>${esc(text)}</p>`);
          if (buttonLabel) parts.push(`<a class="pb-button" href="${esc(buttonHref)}">${esc(buttonLabel)}</a>`);
          return `<div class="pb-carousel__slide"><div class="carousel__slide-inner">${parts.join("")}</div></div>`;
        })
        .join("");
      return `<div class="pb-carousel pb-block"><div class="pb-carousel__viewport"><div class="pb-carousel__slides">${inner}</div></div></div>`;
    }
    case "Template":
      return `<div class="pb-template pb-block">${renderChildren(slotItems(p.content), ctx)}</div>`;
    case "Teaser": {
      const count = Math.min(Math.max(Number(p.count) || 3, 1), 12);
      const title = String(p.title ?? "").trim();
      return `<div class="pb-teaser pb-block" data-teaser="pages" data-count="${count}" data-title="${esc(title)}"></div>`;
    }
    case "ChildPages": {
      const title = String(p.title ?? "").trim();
      return `<div class="pb-teaser pb-block" data-teaser="children" data-title="${esc(title)}"></div>`;
    }
    case "BlogArchive": {
      const count = Math.min(24, Math.max(1, Number(p.perPage) || 6));
      const title = String(p.title ?? "").trim();
      return `<div class="pb-posts pb-block" data-posts data-per-page="${count}" data-title="${esc(title)}"></div>`;
    }
    case "ContactForm": {
      const title = String(p.title ?? "").trim();
      const text = String(p.text ?? "").trim();
      const attrs = [
        title ? ` data-title="${esc(title)}"` : "",
        text ? ` data-text="${esc(text)}"` : "",
      ].join("");
      return `<div class="contact-form-block"${attrs}></div>`;
    }
    case "Form": {
      const payload = encodeURIComponent(JSON.stringify({ submitLabel: p.submitLabel, fields: p.fields }));
      return `<div class="form-block" data-form="${payload}"></div>`;
    }
    default:
      return "";
  }
}

export async function renderPuckContent(
  content: string,
  env: AppEnv["Bindings"],
  options: {
    responsiveImages?: boolean;
    currentPageId?: number;
    page?: number;
    path?: string;
    contactForm?: { siteKey?: string; sent?: boolean; error?: string };
    form?: { siteKey?: string; sent?: boolean; error?: string };
  } = {},
): Promise<{ html: string; hasContact: boolean; hasForm: boolean }> {
  const data = migratePuckData(parsePuckData(content));
  const ctx: RenderCtx = { data, responsiveImages: options.responsiveImages ?? false };
  let html = renderChildren(data.content ?? [], ctx);
  html = await renderTeasers(html, env, { currentPageId: options.currentPageId });
  html = await renderBlogArchive(html, env, { page: options.page ?? 1, path: options.path ?? "/" });
  const hasContact = hasContactFormBlock(html);
  if (hasContact) {
    html = renderContactFormBlocks(html, options.contactForm);
  }
  const hasForm = hasFormBlock(html);
  if (hasForm) {
    html = renderFormBlocks(html, options.form ?? options.contactForm);
  }
  if (options.responsiveImages) {
    html = applyResponsiveImages(html);
  }
  return { html, hasContact, hasForm };
}
