import { useEffect, useMemo, useState } from "react";
import { useDataProvider, useNotify, useRecordContext, useRefresh } from "react-admin";
import { useFormContext } from "react-hook-form";
import { useOrderSaveActions } from "../components/OrderSaveContext";
import { SortableTree, type TreeFlatItem } from "../components/SortableTree";

type Term = {
  id: number;
  taxonomyId: number;
  name: string;
  slug: string;
  description?: string;
  parentId: number | null;
  weight: number;
};

function slugify(value: string): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function GalleryFoldersManager() {
  const taxonomy = useRecordContext();
  const taxonomyId = Number(taxonomy?.id);
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const refresh = useRefresh();
  const form = useFormContext();
  const orderCtx = useOrderSaveActions();
  const [terms, setTerms] = useState<Term[]>([]);
  const [serverTerms, setServerTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [orderDirty, setOrderDirty] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);

  const load = async () => {
    if (!Number.isSafeInteger(taxonomyId)) return;
    setLoading(true);
    try {
      const res = await dataProvider.getList("terms", {
        pagination: { page: 1, perPage: 500 },
        sort: { field: "weight", order: "ASC" },
        filter: { taxonomyId },
      });
      const loaded = (res.data as any[]).map((t) => ({ ...t, id: Number(t.id), taxonomyId: Number(t.taxonomyId), parentId: t.parentId == null ? null : Number(t.parentId), weight: Number(t.weight ?? 0) })) as Term[];
      setServerTerms(loaded);
      setTerms(loaded);
      setOrderDirty(false);
    } catch (e: any) {
      notify(e?.message || "Could not load folders", { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxonomyId]);

  const byId = useMemo(() => new Map(terms.map((t) => [Number(t.id), t])), [terms]);
  const selected = selectedId != null ? byId.get(selectedId) ?? null : null;

  useEffect(() => {
    setName(selected?.name ?? "");
  }, [selected?.id, selected?.name]);

  const onReorder = (updates: { id: number; parentId: number | null; weight: number }[], nextItems: any[]) => {
    if (updates.length === 0) return;
    setTerms(nextItems as Term[]);
    setOrderDirty(true);
    try { form?.setValue("__dndDirty", Date.now(), { shouldDirty: true, shouldTouch: false }); } catch {}
  };

  const saveOrder = async () => {
    if (!orderDirty) return;
    setSavingOrder(true);
    try {
      const origById = new Map(serverTerms.map((i) => [Number(i.id), i]));
      for (const item of terms) {
        const prev = origById.get(Number(item.id));
        if (!prev) continue;
        if (Number(prev.parentId ?? 0) === Number(item.parentId ?? 0) && Number(prev.weight ?? 0) === Number(item.weight ?? 0)) continue;
        await dataProvider.update("terms", {
          id: item.id,
          data: {
            name: prev.name,
            slug: prev.slug,
            description: prev.description ?? "",
            parentId: item.parentId,
            weight: item.weight ?? 0,
          },
          previousData: prev as any,
        });
      }
      setOrderDirty(false);
      try { form?.setValue("__dndDirty", undefined, { shouldDirty: false }); } catch {}
      await load();
      refresh();
    } catch (e: any) {
      notify(e?.message || "Could not save order", { type: "error" });
      throw e;
    } finally {
      setSavingOrder(false);
    }
  };

  const discardOrder = () => {
    setTerms(serverTerms);
    setOrderDirty(false);
    try { form?.setValue("__dndDirty", undefined, { shouldDirty: false }); } catch {}
  };

  useEffect(() => {
    if (!orderCtx) return;
    orderCtx.register("gallery-terms", { hasPending: orderDirty, saving: savingOrder, save: saveOrder, discard: discardOrder });
    return () => orderCtx.unregister("gallery-terms");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCtx, orderDirty, savingOrder, terms, serverTerms]);

  const createFolder = async (parentId: number | null) => {
    const label = parentId == null ? "New folder" : "New subfolder";
    const base = "new-folder";
    setBusy(true);
    try {
      const res = await dataProvider.create("terms", {
        data: { taxonomyId, parentId, name: label, slug: `${base}-${Date.now()}`, description: "", weight: 0 },
      });
      await load();
      refresh();
      setSelectedId(Number((res.data as any).id));
      notify("Folder created");
    } catch (e: any) {
      notify(e?.message || "Could not create folder", { type: "error" });
    } finally {
      setBusy(false);
    }
  };

  const renameSelected = async () => {
    if (!selected) return;
    const newName = name.trim();
    if (!newName) {
      notify("Name is required", { type: "warning" });
      return;
    }
    if (newName === selected.name) return;
    setBusy(true);
    try {
      await dataProvider.update("terms", {
        id: selected.id,
        data: { name: newName, slug: slugify(newName) || selected.slug, description: selected.description ?? "", parentId: selected.parentId, weight: selected.weight ?? 0 },
        previousData: selected as any,
      });
      await load();
      refresh();
      notify("Folder renamed");
    } catch (e: any) {
      notify(e?.message || "Could not rename folder", { type: "error" });
    } finally {
      setBusy(false);
    }
  };

  const deleteSelected = async () => {
    if (!selected) return;
    if (!window.confirm(`Delete folder "${selected.name}"?`)) return;
    setBusy(true);
    try {
      await dataProvider.delete("terms", { id: selected.id, previousData: selected as any });
      setSelectedId(null);
      await load();
      refresh();
      notify("Folder deleted");
    } catch (e: any) {
      notify(e?.message || "Could not delete folder", { type: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (!Number.isSafeInteger(taxonomyId)) return null;

  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Gallery folders</div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 360px) 1fr", gap: 16, alignItems: "start" }}>
        <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 8, minHeight: 320, background: "#fff" }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" onClick={() => void createFolder(null)} disabled={busy || savingOrder} style={{ padding: "4px 8px" }}>New folder</button>
            <button type="button" onClick={() => void load()} disabled={busy || loading || savingOrder} style={{ padding: "4px 8px" }}>Refresh</button>
            {orderDirty ? <span style={{ fontSize: 12, color: "#92400e" }}>Order changed. Save to apply.</span> : null}
          </div>
          {loading ? (
            <div style={{ fontSize: 13, color: "#6b7280", padding: 8 }}>Loading…</div>
          ) : (
            <SortableTree
              items={terms as any as TreeFlatItem[]}
              onReorder={onReorder}
              onRowClick={(item) => setSelectedId(Number(item.id))}
              renderLabel={(item) => (
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, background: selectedId === item.id ? "#e7f3ff" : "transparent", borderRadius: 4, padding: "2px 4px" }}>
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(item as any).name}</span>
                </div>
              )}
              emptyText="No folders."
              disabled={busy || savingOrder}
            />
          )}
        </div>
        <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 12, minHeight: 320, background: "#fff" }}>
          {selected ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 420 }}>
              <div style={{ fontSize: 12, color: "#6b7280" }}>Selected folder</div>
              <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => void renameSelected()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void renameSelected();
                    }
                  }}
                  disabled={busy}
                  style={{ padding: "6px 8px", border: "1px solid #d0d7de", borderRadius: 4 }}
                />
              </label>
              <div style={{ fontSize: 12, color: "#6b7280" }}>Slug: {selected.slug}</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={() => void createFolder(selected.id)} disabled={busy} style={{ padding: "6px 10px" }}>New subfolder</button>
                <button type="button" onClick={() => void renameSelected()} disabled={busy} style={{ padding: "6px 10px" }}>Save name</button>
                <button type="button" onClick={() => void deleteSelected()} disabled={busy} style={{ padding: "6px 10px", color: "#b42318" }}>Delete</button>
              </div>
              <div style={{ fontSize: 12, color: "#6b7280" }}>Rename saves on blur/Enter or via "Save name".</div>
            </div>
          ) : (
            <div style={{ fontSize: 13, color: "#6b7280" }}>Select a folder on the left, or create a new one.</div>
          )}
        </div>
      </div>
    </div>
  );
}
