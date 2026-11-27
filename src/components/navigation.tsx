/**
 * Header navigation: renders the main menu items.
 */

import type { JSX } from "hono/jsx/jsx-runtime";

export interface NavItem {
  href: string;
  label: string;
  newTab?: boolean;
  children?: readonly NavItem[];
}

/** Fallback links used only when no dynamic primary menu items are available. */
export const fallbackNavItems: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/contact", label: "Contact" },
];

export interface SiteNavigationProps {
  /** Request pathname, used to mark the active item. */
  path: string;
  /** The items to render; uses fallback items when missing or empty. */
  items?: readonly NavItem[];
}

function hasActiveDescendant(item: NavItem, path: string): boolean {
  return (item.children ?? []).some((child) => child.href === path || hasActiveDescendant(child, path));
}

function slugId(value: string): string {
  const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || "item";
}

function NavList({
  items,
  path,
  depth,
  idPrefix,
}: {
  items: readonly NavItem[];
  path: string;
  depth: number;
  idPrefix: string;
}): JSX.Element {
  const listClass = depth === 0 ? "main-nav__list" : "main-nav__sublist";
  const listId = depth === 0 ? undefined : idPrefix;
  return (
    <ul class={listClass} id={listId}>
      {items.map((item, index) => {
        const children = item.children ?? [];
        const hasChildren = children.length > 0;
        const itemClass = depth === 0 ? "main-nav__item" : "main-nav__subitem";
        const submenuId = `${depth === 0 ? idPrefix : idPrefix}-${index}-${slugId(item.label)}`;
        return (
          <li class={hasChildren ? `${itemClass} main-nav__item--has-children` : itemClass}>
            <a
              class="main-nav__link"
              href={item.href}
              aria-current={item.href === path ? "page" : undefined}
              target={item.newTab ? "_blank" : undefined}
              rel={item.newTab ? "noopener noreferrer" : undefined}
            >
              {item.label}
            </a>
            {hasChildren ? (
              <button
                class="main-nav__toggle"
                type="button"
                aria-expanded="false"
                aria-controls={submenuId}
                aria-label={`Open submenu for ${item.label}`}
              >
                <span class="main-nav__toggle-icon" aria-hidden="true">▾</span>
              </button>
            ) : null}
            {hasChildren ? <NavList items={children} path={path} depth={depth + 1} idPrefix={submenuId} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Header navigation; the item matching `path` carries `aria-current="page"`. */
export function SiteNavigation({ path, items }: SiteNavigationProps): JSX.Element {
  const list = items && items.length > 0 ? items : fallbackNavItems;
  return (
    <nav class="main-nav" aria-label="Main">
      <NavList items={list} path={path} depth={0} idPrefix="main-nav" />
    </nav>
  );
}


