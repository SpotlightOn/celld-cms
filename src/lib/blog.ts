import { renderPagination } from "./pagination";
import { countBlogPosts, queryBlogPosts, type BlogPost } from "../web/blog/backend";
import type { AppEnv } from "../types";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function blogCard(post: BlogPost): string {
  const focal = post.thumbnailUrl && typeof post.thumbnailFocalX === "number" && typeof post.thumbnailFocalY === "number"
    ? ` style="object-position:${(post.thumbnailFocalX * 100).toFixed(2)}% ${(post.thumbnailFocalY * 100).toFixed(2)}%"`
    : "";
  const image = post.thumbnailUrl
    ? `<img class="pb-posts__card-image" src="${esc(post.thumbnailUrl)}" alt="" loading="lazy" decoding="async"${focal} />`
    : "";
  const date = post.date
    ? `<time class="pb-posts__card-date" datetime="${esc(post.date)}">${esc(post.date)}</time>`
    : "";
  return `<a class="pb-posts__card" href="${esc(post.href)}">${image}${date}<span class="pb-posts__card-title">${esc(post.title)}</span></a>`;
}

/** Replaces blog archive placeholders with a paginated list of posts. */
export async function renderBlogArchive(
  html: string,
  env: AppEnv["Bindings"],
  options: { page: number; path: string },
): Promise<string> {
  const pattern = /<div class="pb-posts pb-block" data-posts data-per-page="(\d+)" data-title="([^"]*)"><\/div>/g;
  const matches = [...html.matchAll(pattern)];
  if (matches.length === 0) return html;

  const total = await countBlogPosts(env);
  let result = html;
  for (const match of matches) {
    const perPage = Math.min(24, Math.max(1, Number(match[1]) || 6));
    const title = String(match[2] ?? "").trim();
    const page = Math.max(1, options.page);
    const posts = await queryBlogPosts(env, page, perPage);
    const heading = title ? `<h2 class="pb-posts__title">${esc(title)}</h2>` : "";
    const grid = posts.length
      ? `<div class="pb-posts__grid">${posts.map(blogCard).join("")}</div>`
      : `<p class="pb-posts__empty">No posts yet.</p>`;
    const pagination = renderPagination({
      page,
      perPage,
      total,
      href: (p) => `${options.path}?page=${p}`,
    });
    const replacement = `<section class="pb-posts pb-block" data-posts data-per-page="${perPage}">${heading}${grid}${pagination}</section>`;
    result = result.replace(match[0], replacement);
  }
  return result;
}
