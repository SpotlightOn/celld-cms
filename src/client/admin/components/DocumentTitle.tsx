import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const appTitle = "Admin";

const resourceLabels: Record<string, string> = {
  pages: "Pages",
  posts: "Posts",
  media: "Media",
  taxonomies: "Taxonomies",
  terms: "Terms",
  menus: "Menus",
  "menu-items": "Menu items",
  "content-types": "Content types",
  users: "Users",
  settings: "Settings",
};

function titleForPath(pathname: string): string {
  if (!pathname || pathname === "/") return `Dashboard | ${appTitle}`;
  if (pathname === "/account") return `Profile | ${appTitle}`;

  const parts = pathname.split("/").filter(Boolean);
  const resource = parts[0];
  if (!resource) return `Dashboard | ${appTitle}`;
  const label = resourceLabels[resource] ?? resource;
  const singular = label.endsWith("s") ? label.slice(0, -1) : label;

  if (parts[1] === "create") return `Create ${singular} | ${appTitle}`;
  if (parts[1] && parts[2] === "show") return `${singular} | ${appTitle}`;
  if (parts[1]) return `Edit ${singular} | ${appTitle}`;
  return `${label} | ${appTitle}`;
}

export function DocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titleForPath(pathname);
  }, [pathname]);
  return null;
}

export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    if (typeof title === "string" && title.trim()) {
      document.title = title.includes(appTitle) ? title : `${title} | ${appTitle}`;
    }
  }, [title]);
}
