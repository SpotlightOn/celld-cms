import { describe, expect, it } from "vitest";
import { renderPagination } from "../src/lib/pagination";

const href = (page: number) => `/blog?page=${page}`;

describe("universal pagination", () => {
  it("returns nothing for a single page", () => {
    expect(renderPagination({ page: 1, perPage: 6, total: 3, href })).toBe("");
  });

  it("renders numbered links with prev and next", () => {
    const html = renderPagination({ page: 2, perPage: 2, total: 7, href });
    expect(html).toContain('href="/blog?page=1"');
    expect(html).toContain('href="/blog?page=3"');
    expect(html).toContain('href="/blog?page=4"');
    expect(html).toContain('aria-current="page">2</span>');
    expect(html).toContain('rel="prev"');
    expect(html).toContain('rel="next"');
  });

  it("uses ellipses for many pages", () => {
    const html = renderPagination({ page: 10, perPage: 1, total: 30, href });
    expect(html).toContain('href="/blog?page=1"');
    expect(html).toContain('href="/blog?page=30"');
    expect(html).toContain('class="pagination__ellipsis"');
  });

  it("omits prev on the first page and next on the last", () => {
    expect(renderPagination({ page: 1, perPage: 2, total: 4, href })).not.toContain('rel="prev"');
    expect(renderPagination({ page: 2, perPage: 2, total: 4, href })).not.toContain('rel="next"');
  });
});
