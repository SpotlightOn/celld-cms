import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BooleanField,
  Button,
  Create,
  Datagrid,
  DateField,
  DeleteButton,
  Edit,
  List,
  ListButton,
  TextField,
  TextInput,
  Title,
  TopToolbar,
  useDataProvider,
  useGetList,
  useNotify,
  useRecordContext,
  useRedirect,
  useRefresh,
  useResourceContext,
} from "react-admin";
import { Puck, createUsePuck } from "@puckeditor/core";
import { migratePuckData } from "../../../lib/puck/migrate";
import "@puckeditor/core/puck.css";
import { MediaPicker } from "../components/MediaPicker";
import { TaxonomyTermsField } from "../components/TaxonomyTermsField";
import { SortableTree, flattenTree, type TreeFlatItem } from "../components/SortableTree";
import { puckConfig } from "../puck/config";

const usePuck = createUsePuck();

function slugifyValue(value: string): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Slots are the data model; legacy `zones` keys must never reach Puck. */
function withoutZones(value: any): any {
  if (!value || typeof value !== "object") return value;
  const { zones: _zones, ...rest } = value;
  return rest;
}

function parseContent(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return { content: [], zones: {}, root: { props: {} } };
  try {
    const parsed = JSON.parse(value);
    if (parsed && (Array.isArray(parsed.content) || parsed.zones)) {
      return { content: parsed.content ?? [], zones: parsed.zones ?? {}, root: parsed.root ?? { props: {} } };
    }
  } catch {}
  return { content: [], zones: {}, root: { props: {} } };
}

export interface EntryEditorConfig {
  label: string;
  viewPath: (slug: string) => string;
  taxonomy?: { slug: string; label: string };
  listPath?: string;
}

function collectDescendantIds(items: any[], id: number): Set<number> {
  const byParent = new Map<number, number[]>();
  for (const item of items) {
    const pid = item?.parentId == null ? null : Number(item.parentId);
    if (pid == null || !Number.isSafeInteger(pid)) continue;
    const list = byParent.get(pid) ?? [];
    list.push(Number(item.id));
    byParent.set(pid, list);
  }
  const out = new Set<number>();
  const stack = [...(byParent.get(id) ?? [])];
  while (stack.length) {
    const cur = stack.shift()!;
    if (out.has(cur)) continue;
    out.add(cur);
    for (const child of byParent.get(cur) ?? []) stack.push(child);
  }
  return out;
}

function toLocalDateTimeInput(value: unknown): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function entryTypeFromResource(resource: string | undefined): string {
  if (resource === "pages") return "page";
  if (resource === "posts") return "post";
  return resource || "page";
}

function HeaderOverride({
  actions,
  children,
  metaOpen,
  onToggleMeta,
  label,
}: {
  actions: ReactNode;
  children: ReactNode;
  metaOpen: boolean;
  onToggleMeta: () => void;
  label: string;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        {children}
        <button
          type="button"
          onClick={onToggleMeta}
          aria-expanded={metaOpen}
          aria-controls="entry-meta-panel"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            border: "1px solid #cbd5e1",
            background: metaOpen ? "#e7f3ff" : "#fff",
            color: "#1f2937",
            cursor: "pointer",
            padding: "8px 14px",
            fontSize: 13,
            fontWeight: 600,
            borderRadius: 4,
            whiteSpace: "nowrap",
          }}
        >
          <span aria-hidden="true" style={{ fontSize: 11, lineHeight: 1 }}>{metaOpen ? "▾" : "▸"}</span>
          <span>{label} data</span>
        </button>
      </div>
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center" }}>{actions}</div>
    </div>
  );
}

function EntryEditorInner({ mode, config }: { mode: "create" | "edit"; config: EntryEditorConfig }) {
  const record = useRecordContext();
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const redirect = useRedirect();
  const resource = useResourceContext();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [published, setPublished] = useState(false);
  const [thumbnailId, setThumbnailId] = useState("");
  const [ogImageId, setOgImageId] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [noindex, setNoindex] = useState(false);
  const [publishAt, setPublishAt] = useState("");
  const [termIds, setTermIds] = useState<number[]>([]);
  const [parentId, setParentId] = useState<string>("");
  const [weight, setWeight] = useState<number>(0);
  const [data, setData] = useState<any>({ content: [], zones: {}, root: { props: {} } });
  const [ready, setReady] = useState(mode === "create");
  const [saving, setSaving] = useState(false);
  const [metaOpen, setMetaOpen] = useState(mode !== "edit");
  const [revisions, setRevisions] = useState<any[]>([]);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [loadingRevisions, setLoadingRevisions] = useState(false);
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const slugManual = useRef(false);
  const lastAutoSlug = useRef("");

  const { data: allItems = [] } = useGetList(
    resource || "",
    { pagination: { page: 1, perPage: 1000 }, sort: { field: "weight", order: "ASC" }, filter: { tree: "1" } },
    { enabled: !!resource },
  );

  useEffect(() => {
    if (mode === "edit" && record) {
      const nextTitle = record.title ?? "";
      const nextSlug = record.slug ?? "";
      setTitle(nextTitle);
      setSlug(nextSlug);
      setPublished(!!record.published);
      setThumbnailId(String(record.thumbnailId ?? record.thumbnail_id ?? ""));
      setOgImageId(String((record as any).ogImageId ?? (record as any).og_image_id ?? ""));
      setExcerpt(String((record as any).excerpt ?? ""));
      setMetaDescription(String((record as any).metaDescription ?? (record as any).meta_description ?? ""));
      setNoindex(!!((record as any).noindex));
      setPublishAt(toLocalDateTimeInput((record as any).publishAt ?? (record as any).publish_at));
      const rawTermIds = (record as any).termIds ?? (record as any).term_ids;
      setTermIds(Array.isArray(rawTermIds) ? rawTermIds.map((v: any) => Number(v)).filter(Number.isSafeInteger) : []);
      const pid = (record as any).parentId ?? (record as any).parent_id;
      setParentId(pid == null || pid === "" ? "" : String(Number(pid)));
      const w = Number((record as any).weight ?? 0);
      setWeight(Number.isFinite(w) ? w : 0);
      setData(migratePuckData(parseContent(record.content)));
      slugManual.current = !!nextSlug && nextSlug !== slugifyValue(nextTitle);
      lastAutoSlug.current = slugifyValue(nextTitle);
      setReady(true);
    }
  }, [mode, record]);

  const onTitleChange = (value: string) => {
    setTitle(value);
    const auto = slugifyValue(value);
    if (!slugManual.current || slug.trim() === "" || slug === lastAutoSlug.current) {
      setSlug(auto);
      slugManual.current = false;
    }
    lastAutoSlug.current = auto;
  };

  const onSlugChange = (value: string) => {
    setSlug(value);
    slugManual.current = value.trim() !== "" && value !== slugifyValue(title);
    if (value.trim() === "") slugManual.current = false;
  };

  const listPath = config.listPath ?? `/${resource}`;
  const entryType = entryTypeFromResource(resource);

  const loadRevisions = async () => {
    if (mode !== "edit" || record?.id == null) return;
    setLoadingRevisions(true);
    try {
      const res = await fetch(`/api/entries/${record.id}/revisions?type=${encodeURIComponent(entryType)}`, { credentials: "same-origin" });
      if (!res.ok) throw new Error("Could not load revisions");
      const rows = await res.json();
      setRevisions(Array.isArray(rows) ? rows : []);
    } catch (e: any) {
      notify(e?.message || "Could not load revisions", { type: "warning" });
    } finally {
      setLoadingRevisions(false);
    }
  };

  const restoreRevision = async (revisionId: number) => {
    if (mode !== "edit" || record?.id == null) return;
    if (!window.confirm("Restore this revision? Current content will be replaced (a new revision will be saved).")) return;
    setRestoringId(revisionId);
    try {
      const res = await fetch(`/api/entries/${record.id}/revisions/${revisionId}/restore?type=${encodeURIComponent(entryType)}`, {
        method: "POST",
        credentials: "same-origin",
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || "Could not restore revision");
      notify("Revision restored");
      setRevisionsOpen(false);
      redirect(`${listPath}/${record.id}`);
      setTimeout(() => window.location.reload(), 50);
    } catch (e: any) {
      notify(e?.message || "Could not restore revision", { type: "error" });
    } finally {
      setRestoringId(null);
    }
  };

  const parentOptions = useMemo(() => {
    const selfId = mode === "edit" && record?.id != null ? Number(record.id) : null;
    const blocked = new Set<number>();
    if (selfId != null) {
      blocked.add(selfId);
      for (const id of collectDescendantIds(allItems as any[], selfId)) blocked.add(id);
    }
    const flat = flattenTree(allItems as TreeFlatItem[]);
    return flat.filter((item) => !blocked.has(Number(item.id)));
  }, [allItems, mode, record?.id]);

  const save = async (puckData: any) => {
    if (!title.trim()) {
      notify("Title is required", { type: "warning" });
      return;
    }
    setSaving(true);
    try {
      const publishDate = publishAt ? new Date(publishAt) : null;
      const payload: any = {
        title: title.trim(),
        slug: slug.trim(),
        published,
        thumbnailId: thumbnailId.trim() || null,
        ogImageId: ogImageId.trim() || null,
        excerpt: excerpt,
        metaDescription: metaDescription,
        noindex,
        publishAt: publishDate && !Number.isNaN(publishDate.getTime()) ? publishDate.toISOString() : null,
        termIds,
        parentId: parentId === "" ? null : Number(parentId),
        weight: Number.isFinite(weight) ? weight : 0,
        content: JSON.stringify(puckData),
      };
      if (mode === "create") {
        const res = await dataProvider.create(resource!, { data: payload });
        notify(`${config.label} created`);
        redirect(`${listPath}/${res.data.id}`);
      } else if (record?.id != null) {
        await dataProvider.update(resource!, { id: record.id, data: payload, previousData: record });
        const savedSlug = slug.trim() || String((record as any)?.slug ?? "").trim();
        const href = savedSlug ? config.viewPath(savedSlug) : null;
        notify(
          href ? (
            <span>
              {config.label} saved.{" "}
              <a href={href} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>
                View
              </a>
            </span>
          ) : (
            `${config.label} saved`
          ),
        );
      }
    } catch (e: any) {
      notify(e?.message || "Save failed", { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const HeaderActions = () => {
    const puckData = usePuck((s) => s.appState.data);
    return (
      <button
        type="button"
        onClick={() => void save(puckData)}
        disabled={saving}
        style={{
          background: "#0170d2",
          color: "#fff",
          border: "none",
          borderRadius: 4,
          padding: "8px 14px",
          fontWeight: 600,
          cursor: saving ? "default" : "pointer",
        }}
      >
        {saving ? "Saving…" : "Save"}
      </button>
    );
  };

  const viewHref = slug.trim() ? config.viewPath(slug.trim()) : null;
  const pageTitle = mode === "edit" ? `Edit ${config.label}${title ? `: ${title}` : ""}` : `New ${config.label}`;

  useEffect(() => {
    document.title = `${pageTitle} | Admin`;
  }, [pageTitle]);

  const metaCols = config.taxonomy ? "140px minmax(0, 1fr) minmax(260px, 320px)" : "140px minmax(0, 1fr)";

  return (
    <div style={{ height: "calc(100vh - 48px - var(--admin-footer-height))", display: "flex", flexDirection: "column" }}>
      <Title title={pageTitle} />
      <div style={{ borderBottom: "1px solid #e5e7eb", background: "#fff" }}>
        <div
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 12px",
            background: "#f8fafc",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <Button label="Back" onClick={() => window.history.back()} />
            <ListButton />
            {mode === "edit" ? <DeleteButton redirect="list" /> : null}
          </div>
          {viewHref ? (
            <a
              href={viewHref}
              target="_blank"
              rel="noreferrer"
              style={{
                marginLeft: "auto",
                display: "inline-flex",
                alignItems: "center",
                padding: "4px 12px",
                border: "1px solid #2563eb",
                borderRadius: 4,
                color: "#2563eb",
                background: "#fff",
                fontSize: 14,
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              View
            </a>
          ) : null}
        </div>
        {metaOpen ? (
          <div
            id="entry-meta-panel"
            style={{
              padding: 16,
              display: "grid",
              gridTemplateColumns: metaCols,
              gap: 20,
              alignItems: "start",
            }}
          >
            <MediaPicker value={thumbnailId} onChange={setThumbnailId} mode="id" variant="thumbnail" label="Featured image" placeholder="Set featured image" />
            <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(12, minmax(0, 1fr))", alignItems: "start" }}>
              <label style={{ display: "grid", gap: 6, gridColumn: "span 8" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>Title</span>
                <input
                  value={title}
                  onChange={(e) => onTitleChange(e.target.value)}
                  style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, fontSize: 14, width: "100%", boxSizing: "border-box" }}
                />
              </label>
              <label style={{ display: "grid", gap: 6, gridColumn: "span 4" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>Slug</span>
                <input
                  value={slug}
                  onChange={(e) => onSlugChange(e.target.value)}
                  placeholder="Auto from title"
                  style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, fontSize: 14, width: "100%", boxSizing: "border-box" }}
                />
              </label>
              <label style={{ display: "grid", gap: 6, gridColumn: "span 8" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>Parent</span>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, fontSize: 14, width: "100%", boxSizing: "border-box", background: "#fff" }}
                >
                  <option value="">— None (top level) —</option>
                  {parentOptions.map((item: any) => (
                    <option key={item.id} value={String(item.id)}>
                      {"— ".repeat(Math.max(0, Number(item.depth ?? 0)))}{String(item.title ?? item.slug ?? `#${item.id}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "grid", gap: 6, gridColumn: "span 4" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>Order</span>
                <input
                  type="number"
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value || 0))}
                  style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, fontSize: 14, width: "100%", boxSizing: "border-box" }}
                />
              </label>
              <label style={{ display: "grid", gap: 6, gridColumn: "span 12" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>Excerpt</span>
                <textarea
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  rows={3}
                  placeholder="Short summary for listings, feeds and search engines"
                  style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, fontSize: 14, width: "100%", boxSizing: "border-box", resize: "vertical", fontFamily: "inherit" }}
                />
              </label>
              <label style={{ display: "grid", gap: 6, gridColumn: "span 8" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>Meta description</span>
                <textarea
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  rows={2}
                  placeholder="Search/social description (falls back to excerpt or title)"
                  style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, fontSize: 14, width: "100%", boxSizing: "border-box", resize: "vertical", fontFamily: "inherit" }}
                />
              </label>
              <label style={{ display: "grid", gap: 6, gridColumn: "span 4" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>Publish at</span>
                <input
                  type="datetime-local"
                  value={publishAt}
                  onChange={(e) => setPublishAt(e.target.value)}
                  style={{ padding: "8px 10px", border: "1px solid #d0d7de", borderRadius: 6, fontSize: 14, width: "100%", boxSizing: "border-box" }}
                />
                <span style={{ fontSize: 12, color: "#6b7280" }}>Optional schedule (local time)</span>
              </label>
              <div style={{ gridColumn: "span 6" }}>
                <MediaPicker value={ogImageId} onChange={setOgImageId} mode="id" variant="thumbnail" label="Social image" placeholder="Use featured image if empty" />
              </div>
              <div style={{ gridColumn: "span 6", display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", paddingTop: 22 }}>
                <label style={{ display: "inline-flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
                  <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
                  <span style={{ fontSize: 14 }}>Published</span>
                </label>
                <label style={{ display: "inline-flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
                  <input type="checkbox" checked={noindex} onChange={(e) => setNoindex(e.target.checked)} />
                  <span style={{ fontSize: 14 }}>Hide from search engines</span>
                </label>
              </div>
              {mode === "edit" ? (
                <div style={{ gridColumn: "1 / -1", borderTop: "1px solid #e5e7eb", paddingTop: 12 }}>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !revisionsOpen;
                      setRevisionsOpen(next);
                      if (next && revisions.length === 0) void loadRevisions();
                    }}
                    style={{ border: "none", background: "transparent", cursor: "pointer", fontWeight: 600, padding: 0, color: "#374151" }}
                  >
                    {revisionsOpen ? "▾" : "▸"} History
                  </button>
                  {revisionsOpen ? (
                    <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <button type="button" onClick={() => void loadRevisions()} disabled={loadingRevisions} style={{ padding: "4px 8px", border: "1px solid #d0d7de", borderRadius: 4, background: "#fff", cursor: loadingRevisions ? "default" : "pointer" }}>
                          {loadingRevisions ? "Loading…" : "Refresh"}
                        </button>
                        <span style={{ fontSize: 12, color: "#6b7280" }}>Restoring creates a new revision.</span>
                      </div>
                      {revisions.length === 0 && !loadingRevisions ? <div style={{ fontSize: 13, color: "#6b7280" }}>No revisions yet.</div> : null}
                      {revisions.map((rev) => (
                        <div key={rev.id} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", border: "1px solid #e5e7eb", borderRadius: 6, padding: "6px 8px", background: "#fff" }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{rev.title || "(untitled)"}</div>
                            <div style={{ fontSize: 12, color: "#6b7280" }}>{rev.createdAt ? new Date(rev.createdAt).toLocaleString() : ""}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void restoreRevision(Number(rev.id))}
                            disabled={restoringId === Number(rev.id)}
                            style={{ padding: "4px 10px", border: "1px solid #d0d7de", borderRadius: 4, background: "#fff", cursor: restoringId === Number(rev.id) ? "default" : "pointer", whiteSpace: "nowrap" }}
                          >
                            {restoringId === Number(rev.id) ? "Restoring…" : "Restore"}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
            {config.taxonomy ? (
              <TaxonomyTermsField taxonomySlug={config.taxonomy.slug} value={termIds} onChange={setTermIds} label={config.taxonomy.label} allowCreate />
            ) : null}
          </div>
        ) : null}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
        {ready ? (
          <Puck
            key={mode === "edit" ? String(record?.id ?? "edit") : "create"}
            config={puckConfig as any}
            data={withoutZones(data)}
            onPublish={save}
            onChange={(next) => setData(withoutZones(next))}
            height="100%"
            headerTitle={title.trim() || config.label}
            overrides={{
              headerActions: HeaderActions,
              header: (props: any) => (
                <HeaderOverride
                  {...props}
                  metaOpen={metaOpen}
                  onToggleMeta={() => setMetaOpen((v) => !v)}
                  label={config.label}
                />
              ),
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

const entryFilters = [<TextInput key="q" source="q" label="Search" alwaysOn resettable />];

function EntryTreePanel({ resource, listPath }: { resource: string; listPath: string }) {
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const redirect = useRedirect();
  const refresh = useRefresh();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [source, setSource] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [dirty, setDirty] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await dataProvider.getList(resource, {
        pagination: { page: 1, perPage: 1000 },
        sort: { field: "weight", order: "ASC" },
        filter: { tree: "1" },
      } as any);
      const data = (res as any).data ?? [];
      setSource(data);
      setItems(data);
      setDirty(false);
    } catch (e: any) {
      notify(e?.message || "Could not load tree", { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource]);

  const onReorder = (updates: { id: number; parentId: number | null; weight: number }[], nextItems: any[]) => {
    if (!updates.length) return;
    setItems(nextItems);
    setDirty(true);
  };

  const saveOrder = async () => {
    if (!dirty) return;
    setSaving(true);
    try {
      const origById = new Map(source.map((i) => [Number(i.id), i]));
      for (const item of items) {
        const prev = origById.get(Number(item.id));
        if (!prev) continue;
        if (Number(prev.parentId ?? 0) === Number(item.parentId ?? 0) && Number(prev.weight ?? 0) === Number(item.weight ?? 0)) continue;
        await dataProvider.update(resource, {
          id: item.id,
          data: {
            title: prev.title,
            slug: prev.slug,
            published: !!prev.published,
            thumbnailId: prev.thumbnailId ?? null,
            ogImageId: prev.ogImageId ?? null,
            excerpt: prev.excerpt ?? "",
            metaDescription: prev.metaDescription ?? "",
            noindex: !!prev.noindex,
            publishAt: prev.publishAt ?? null,
            parentId: item.parentId ?? null,
            weight: item.weight ?? 0,
            termIds: Array.isArray(prev.termIds) ? prev.termIds : [],
            content: prev.content ?? "",
          },
          previousData: prev,
        });
      }
      notify("Order saved");
      await load();
      refresh();
    } catch (e: any) {
      notify(e?.message || "Could not save order", { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setItems(source);
    setDirty(false);
  };

  if (loading) return <div style={{ padding: 16, color: "#6b7280" }}>Loading…</div>;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => void saveOrder()}
          disabled={!dirty || saving}
          style={{
            padding: "6px 12px",
            borderRadius: 6,
            border: "1px solid #1976d2",
            background: !dirty || saving ? "#e5e7eb" : "#1976d2",
            color: !dirty || saving ? "#6b7280" : "#fff",
            cursor: !dirty || saving ? "default" : "pointer",
            fontWeight: 600,
          }}
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {dirty ? (
          <button
            type="button"
            onClick={discard}
            disabled={saving}
            style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #d0d7de", background: "#fff", cursor: saving ? "default" : "pointer" }}
          >
            Discard
          </button>
        ) : null}
        {dirty ? <span style={{ fontSize: 12, color: "#92400e" }}>Order changed — click Save to apply.</span> : null}
      </div>
      <SortableTree
        items={items as TreeFlatItem[]}
        onReorder={onReorder}
        onRowClick={(item) => redirect(`${listPath}/${item.id}`)}
        renderLabel={(item) => (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 2fr) 1fr 90px 120px", gap: 8, alignItems: "center" }}>
            <div style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 500 }}>{String((item as any).title ?? "")}</div>
            <div style={{ color: "#4b5563", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{String((item as any).slug ?? "")}</div>
            <div style={{ color: "#4b5563" }}>{(item as any).published ? "Published" : "Draft"}</div>
            <div style={{ color: "#4b5563" }}>{item.weight ?? 0}</div>
          </div>
        )}
        emptyText="No entries."
        disabled={saving}
      />
    </div>
  );
}

export function makeEntryList() {
  return () => {
    const resource = useResourceContext() || "";
    const [mode, setMode] = useState<"list" | "tree">("list");
    const toggle = (
      <div style={{ display: "inline-flex", gap: 6, margin: "8px 0" }}>
        <button
          type="button"
          onClick={() => setMode("list")}
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid #d0d7de",
            background: mode === "list" ? "#e7f3ff" : "#fff",
            color: mode === "list" ? "#0969da" : "#374151",
            cursor: "pointer",
            fontWeight: mode === "list" ? 600 : 400,
          }}
        >
          List
        </button>
        <button
          type="button"
          onClick={() => setMode("tree")}
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid #d0d7de",
            background: mode === "tree" ? "#e7f3ff" : "#fff",
            color: mode === "tree" ? "#0969da" : "#374151",
            cursor: "pointer",
            fontWeight: mode === "tree" ? 600 : 400,
          }}
        >
          Tree
        </button>
      </div>
    );

    if (mode === "tree") {
      return (
        <div style={{ paddingTop: 8 }}>
          {toggle}
          <EntryTreePanel resource={resource} listPath={`/${resource}`} />
        </div>
      );
    }

    return (
      <div>
        {toggle}
        <List filters={entryFilters}>
          <Datagrid
            rowClick="edit"
            sx={{
              "& td, & th": { whiteSpace: "nowrap", width: "1%" },
              "& td:nth-of-type(3), & th:nth-of-type(3)": { width: "100%", whiteSpace: "normal" },
            }}
          >
            <TextField source="id" />
            <TextField source="title" />
            <TextField source="slug" />
            <BooleanField source="published" />
            <DateField source="modifiedAt" showTime />
          </Datagrid>
        </List>
      </div>
    );
  };
}

export function makeEntryEdit(config: EntryEditorConfig, title: string) {
  return () => (
    <Edit title={title} actions={false} mutationMode="pessimistic">
      <EntryEditorInner mode="edit" config={config} />
    </Edit>
  );
}

export function makeEntryCreate(config: EntryEditorConfig, title: string) {
  return () => (
    <Create title={title} actions={false} redirect="edit">
      <EntryEditorInner mode="create" config={config} />
    </Create>
  );
}
