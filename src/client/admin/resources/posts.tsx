import { makeEntryCreate, makeEntryEdit, makeEntryList } from "./entry-editor";

const config = {
  label: "Post",
  viewPath: (slug: string) => `/post/${encodeURIComponent(slug)}`,
  listPath: "/posts",
};

export const PostList = makeEntryList();
export const PostEdit = makeEntryEdit(config, "Edit post");
export const PostCreate = makeEntryCreate(config, "New post");
