/** Shared page navigation for server-rendered lists. `href` decides the URL shape. */
export interface PaginationOptions {
  page: number;
  perPage: number;
  total: number;
  href: (page: number) => string;
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pageSequence(current: number, totalPages: number): (number | "…")[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);

  const pages = new Set<number>([1, totalPages, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (current >= totalPages - 2) [totalPages - 3, totalPages - 2, totalPages - 1].forEach((p) => pages.add(p));

  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const result: (number | "…")[] = [];
  let previous = 0;
  for (const p of sorted) {
    if (previous && p - previous > 1) result.push("…");
    result.push(p);
    previous = p;
  }
  return result;
}

/** Renders `<nav class="pagination">` with numbered links and prev/next. Empty if one page. */
export function renderPagination({ page, perPage, total, href }: PaginationOptions): string {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, perPage)));
  if (totalPages <= 1) return "";

  const current = Math.min(Math.max(1, page), totalPages);
  const prev = current > 1
    ? `<a class="pagination__link" href="${esc(href(current - 1))}" rel="prev" aria-label="Previous page">‹</a>`
    : "";
  const next = current < totalPages
    ? `<a class="pagination__link" href="${esc(href(current + 1))}" rel="next" aria-label="Next page">›</a>`
    : "";
  const numbers = pageSequence(current, totalPages)
    .map((p) => {
      if (p === "…") return '<span class="pagination__ellipsis">…</span>';
      if (p === current) return `<span class="pagination__link pagination__link--current" aria-current="page">${p}</span>`;
      return `<a class="pagination__link" href="${esc(href(p))}">${p}</a>`;
    })
    .join("");

  return `<nav class="pagination" aria-label="Pagination">${prev}${numbers}${next}</nav>`;
}
