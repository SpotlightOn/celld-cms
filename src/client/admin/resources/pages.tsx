import { makeEntryCreate, makeEntryEdit, makeEntryList } from "./entry-editor";

const config = {
  label: "Page",
  viewPath: (slug: string) => `/page/${encodeURIComponent(slug)}`,
  listPath: "/pages",
};

export const PageList = makeEntryList();
export const PageEdit = makeEntryEdit(config, "Edit page");
export const PageCreate = makeEntryCreate(config, "New page");
