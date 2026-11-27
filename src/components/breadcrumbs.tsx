/**
 * The breadcrumb of a page.
 *
 * The last item is the page itself and has no link; the others lead back.
 */

import type { JSX } from "hono/jsx/jsx-runtime";

export interface Crumb {
  /** The label of the item. */
  label: string;
  /** Where the item leads; the page itself has none. */
  href?: string;
}

export interface BreadcrumbsProps {
  /** The way through the pages, the page itself last. */
  items: readonly Crumb[];
}

/** The breadcrumb of a page. */
export function Breadcrumbs({ items }: BreadcrumbsProps): JSX.Element | null {
  if (items.length === 0) {
    return null;
  }
  return (
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <ol class="breadcrumbs__list">
        {items.map((item, index) => (
          <li class="breadcrumbs__item">
            {item.href && index < items.length - 1 ? (
              <a class="breadcrumbs__link" href={item.href}>{item.label}</a>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
