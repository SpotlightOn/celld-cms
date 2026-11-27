import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ADMIN_PER_PAGE, ADMIN_PER_PAGE_OPTIONS, adminListStoreKey } from "../config/pagination";
import { GalleryFoldersManager } from "./galleryFolders";
import { TaxonomyTermsInput } from "../components/TaxonomyTermsField";
import { SortableTree, flattenTree, type TreeFlatItem } from "../components/SortableTree";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { OrderSaveProvider, useOrderSaveActions, useOrderSaveContext } from "../components/OrderSaveContext";
import { useSaveContext } from "react-admin";
import {
  ArrayInput,
  BooleanField,
  BooleanInput,
  Create,
  Datagrid,
  DateField,
  Edit,
  ExportButton,
  FunctionField,
  Labeled,
  List,
  ListButton,
  Pagination,
  NumberField,
  NumberInput,
  ReferenceField,
  ReferenceInput,
  ReferenceManyField,
  ReferenceArrayInput,
  SelectArrayInput,
  SelectInput,
  SimpleForm,
  SimpleFormIterator,
  SaveButton,
  TextField,
  TextInput,
  Toolbar,
  TopToolbar,
  CreateButton,
  Button,
  ImageField,
  FileInput,
  FileField,
  useDataProvider,
  useGetList,
  useListContext,
  useNotify,
  useRecordContext,
  useRedirect,
  useRefresh,
} from "react-admin";

function slugifyValue(value: string): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const SlugInput = ({ sourceField = "name", source = "slug", label = "Slug", helperText }: { sourceField?: string; source?: string; label?: string; helperText?: string }) => {
  const { setValue, getFieldState, formState } = useFormContext();
  const watched = useWatch({ name: sourceField }) as string | undefined;
  const slugValue = useWatch({ name: source }) as string | undefined;
  const lastAuto = useRef<string>("");

  useEffect(() => {
    const current = String(slugValue ?? "");
    const auto = slugifyValue(String(watched ?? ""));
    const dirty = !!getFieldState(source, formState).isDirty;
    const canAuto = !dirty || current === "" || current === lastAuto.current;
    if (canAuto) {
      if (current !== auto) {
        setValue(source, auto, { shouldDirty: false, shouldTouch: false, shouldValidate: true });
      }
      lastAuto.current = auto;
    }
  }, [watched, slugValue, source, setValue, getFieldState, formState]);

  return <TextInput source={source} label={label} helperText={helperText ?? "Auto-generated from title/name; can be edited"} />;
};

const ViewToggleButton = ({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: any }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: 32,
      height: 32,
      border: "1px solid #d0d7de",
      borderRadius: 4,
      background: active ? "#e7f3ff" : "#fff",
      color: active ? "#0969da" : "#57606a",
      cursor: "pointer",
      padding: 0,
    }}
  >
    {children}
  </button>
);

function isImageMedia(record: any): boolean {
  const name = String(record?.filename ?? record?.url ?? "").toLowerCase();
  return /\.(png|jpe?g|jxl|gif|webp|avif|svg|bmp|ico)(\?|#|$)/.test(name);
}

const ListIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
);
const GridIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
);

const MediaGrid = () => {
  const { data = [], isPending } = useListContext();
  const redirect = useRedirect();
  if (isPending) return null;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 16, padding: "8px 0" }}>
      {data.map((record: any) => {
        const image = record.url && isImageMedia(record);
        return (
          <button
            key={record.id}
            type="button"
            onClick={() => redirect("edit", "media", record.id)}
            style={{ textAlign: "left", border: "1px solid #e5e7eb", borderRadius: 8, padding: 8, background: "#fff", cursor: "pointer" }}
          >
            {image ? (
              <img src={record.url} alt={record.alt || ""} style={{ width: "100%", height: 120, objectFit: "cover", borderRadius: 4, display: "block", marginBottom: 8, background: "#f3f4f6" }} />
            ) : (
              <div style={{ width: "100%", height: 120, borderRadius: 4, marginBottom: 8, background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", color: "#6b7280", fontSize: 12, fontWeight: 600 }}>
                FILE
              </div>
            )}
            <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{record.filename || `#${record.id}`}</div>
            {record.alt ? <div style={{ fontSize: 12, color: "#6b7280", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{record.alt}</div> : null}
          </button>
        );
      })}
    </div>
  );
};

const MediaFolderFilterInput = (props: any) => {
  const { data: bySlug } = useGetList("taxonomies", { pagination: { page: 1, perPage: 10 }, sort: { field: "name", order: "ASC" }, filter: { slug: "gallery" } });
  const { data: bySlugAlt } = useGetList("taxonomies", { pagination: { page: 1, perPage: 10 }, sort: { field: "name", order: "ASC" }, filter: { slug: "gallerie" } });
  const taxonomy = bySlug?.[0] ?? bySlugAlt?.[0];
  const { data: terms = [] } = useGetList(
    "terms",
    taxonomy
      ? { pagination: { page: 1, perPage: 500 }, sort: { field: "weight", order: "ASC" }, filter: { taxonomyId: taxonomy.id } }
      : { pagination: { page: 1, perPage: 1 }, sort: { field: "id", order: "ASC" } },
  );
  if (!taxonomy) return null;
  const byId = new Map<number, any>();
  for (const t of terms as any[]) byId.set(Number(t.id), t);
  const depth = (id: any, seen = new Set<number>()): number => {
    if (id == null) return 0;
    const n = Number(id);
    if (!Number.isFinite(n) || seen.has(n)) return 0;
    seen.add(n);
    const t = byId.get(n);
    if (!t || t.parentId == null) return 1;
    return 1 + depth(t.parentId, seen);
  };
  const options = (terms as any[]).map((t: any) => ({
    id: t.id,
    name: `${"\u00A0\u00A0".repeat(Math.max(0, depth(t.id) - 1))}${t.name}`,
  }));
  return <SelectInput {...props} source={props.source ?? "termId"} label={props.label ?? "Folder"} choices={options} alwaysOn />;
};

const mediaFilters = [<MediaFolderFilterInput key="folder" />];

export const MediaList = () => {
  const [view, setView] = useState<"list" | "grid">("grid");
  const Actions = () => (
    <TopToolbar sx={{ alignItems: "center", gap: 0.5 }}>
      <ViewToggleButton active={view === "grid"} label="Grid view" onClick={() => setView("grid")}><GridIcon /></ViewToggleButton>
      <ViewToggleButton active={view === "list"} label="List view" onClick={() => setView("list")}><ListIcon /></ViewToggleButton>
      <CreateButton />
      <ExportButton />
    </TopToolbar>
  );
  return (
    <List
      actions={<Actions />}
      filters={mediaFilters}
      perPage={ADMIN_PER_PAGE}
      storeKey={adminListStoreKey("media")}
      disableSyncWithLocation
      pagination={<Pagination rowsPerPageOptions={ADMIN_PER_PAGE_OPTIONS} />}
    >
      {view === "grid" ? (
        <MediaGrid />
      ) : (
        <Datagrid rowClick="edit">
          <TextField source="id" />
          <FunctionField
            label="Preview"
            render={(record: any) =>
              record?.url && isImageMedia(record) ? (
                <img src={record.url} alt={record.alt || ""} style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 4, background: "#f3f4f6" }} />
              ) : (
                <span style={{ fontSize: 12, color: "#6b7280" }}>File</span>
              )
            }
          />
          <TextField source="filename" />
          <TextField source="alt" />
          <NumberField source="size" />
          <DateField source="uploadedAt" showTime />
        </Datagrid>
      )}
    </List>
  );
};


const MediaTermsInput = () => <TaxonomyTermsInput source="termIds" taxonomySlug="gallery" label="Gallery" allowCreate />;

const DetailActions = () => (
  <TopToolbar sx={{ justifyContent: "flex-start" }}>
    <ListButton />
  </TopToolbar>
);

export const MediaCreate = () => (
  <Create redirect="list" actions={<DetailActions />}>
    <SimpleForm>
      <FileInput source="files" label="Files" multiple>
        <FileField source="src" title="title" />
      </FileInput>
      <TextInput source="alt" label="Alt text" helperText="Applied to all uploaded files" />
      <TextInput source="caption" label="Caption" helperText="Applied to all uploaded files" />
      <TextInput source="credit" label="Credit" helperText="Applied to all uploaded files" />
      <NumberInput source="focalX" label="Focal point X (0–1)" min={0} max={1} step={0.01} helperText="Applied to all uploaded files" />
      <NumberInput source="focalY" label="Focal point Y (0–1)" min={0} max={1} step={0.01} helperText="Applied to all uploaded files" />
      <MediaTermsInput />
    </SimpleForm>
  </Create>
);

const MediaPreview = () => {
  const record = useRecordContext();
  const form = useFormContext();
  const watchedX = useWatch({ control: form.control, name: "focalX" }) as number | string | null | undefined;
  const watchedY = useWatch({ control: form.control, name: "focalY" }) as number | string | null | undefined;
  const toNum = (value: unknown, fallback: unknown): number | null => {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "") {
      const n = Number(value);
      if (Number.isFinite(n)) return n;
    }
    if (typeof fallback === "number" && Number.isFinite(fallback)) return fallback;
    return null;
  };
  const focalX = toNum(watchedX, record?.focalX);
  const focalY = toNum(watchedY, record?.focalY);
  if (!record?.url) return null;
  if (isImageMedia(record)) {
    const onPick = (e: any) => {
      const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      const rx = Math.round(x * 100) / 100;
      const ry = Math.round(y * 100) / 100;
      form.setValue("focalX", rx, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
      form.setValue("focalY", ry, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
    };
    return (
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Preview (click image to set focal point)</div>
        <div
          onClick={onPick}
          role="button"
          tabIndex={0}
          aria-label="Set focal point"
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
            const x = 0.5;
            const y = 0.5;
            form.setValue("focalX", x, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
            form.setValue("focalY", y, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
          }}
          style={{
            position: "relative",
            display: "inline-block",
            maxWidth: 960,
            width: "100%",
            cursor: "crosshair",
            borderRadius: 8,
            overflow: "hidden",
            background: "#f3f4f6",
          }}
        >
          <img
            src={record.url}
            alt={record.alt || ""}
            style={{ display: "block", width: "100%", maxHeight: "70vh", height: "auto", objectFit: "contain", background: "#f3f4f6" }}
          />
          {focalX != null && focalY != null ? (
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                left: `${focalX * 100}%`,
                top: `${focalY * 100}%`,
                width: 14,
                height: 14,
                marginLeft: -7,
                marginTop: -7,
                borderRadius: "50%",
                border: "2px solid #fff",
                boxShadow: "0 0 0 1px rgba(0,0,0,0.5), 0 1px 4px rgba(0,0,0,0.4)",
                background: "rgba(47,91,215,0.9)",
                pointerEvents: "none",
              }}
            />
          ) : null}
        </div>
      </div>
    );
  }
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>File</div>
      <a href={record.url} target="_blank" rel="noreferrer">{record.filename || "Open file"}</a>
    </div>
  );
};

const BackToMedia = () => {
  const redirect = useRedirect();
  return (
    <div style={{ marginBottom: 8 }}>
      <Button label="Back to media" onClick={() => redirect("list", "media")} />
    </div>
  );
};

export const MediaEdit = () => (
  <Edit actions={<DetailActions />}>
    <SimpleForm>
      <BackToMedia />
      <MediaPreview />
      <TextInput source="filename" disabled />
      <TextInput source="url" disabled fullWidth />
      <TextInput source="alt" label="Alt text" />
      <TextInput source="caption" label="Caption" />
      <TextInput source="credit" label="Credit" />
      <NumberInput source="focalX" label="Focal point X (0–1)" min={0} max={1} step={0.01} helperText="0 = left, 1 = right" />
      <NumberInput source="focalY" label="Focal point Y (0–1)" min={0} max={1} step={0.01} helperText="0 = top, 1 = bottom" />
      <MediaTermsInput />
    </SimpleForm>
  </Edit>
);

function depthOf(items: any[], id: number | null | undefined, byId: Map<number, any>, seen = new Set<number>()): number {
  if (id == null) return 0;
  if (seen.has(id)) return 0;
  seen.add(id);
  const item = byId.get(Number(id));
  if (!item || item.parentId == null) return 1;
  return 1 + depthOf(items, item.parentId, byId, seen);
}

export const TaxonomyList = () => (
  <List>
    <Datagrid rowClick="edit">
      <TextField source="id" />
      <TextField source="name" />
      <TextField source="slug" />
      <TextField source="entityTypes" />
    </Datagrid>
  </List>
);
export const TaxonomyCreate = () => (
  <Create actions={<DetailActions />}>
    <SimpleForm>
      <TextInput source="name" required />
      <SlugInput sourceField="name" />
      <TextInput source="entityTypes" defaultValue="page" helperText="Comma-separated, e.g. page" />
      <TextInput source="description" multiline />
    </SimpleForm>
  </Create>
);
const AddTermButton = () => {
  const taxonomy = useRecordContext();
  const navigate = useNavigate();
  const id = taxonomy?.id;
  return (
    <Button
      label="Add term"
      onClick={() => {
        if (id != null) navigate(`/terms/create?taxonomyId=${encodeURIComponent(String(id))}`);
      }}
    />
  );
};

const TermsTree = () => {
  const { data, isPending } = useListContext();
  const dataProvider = useDataProvider();
  const navigate = useNavigate();
  const notify = useNotify();
  const refresh = useRefresh();
  const form = useFormContext();
  const orderCtx = useOrderSaveActions();
  const [saving, setSaving] = useState(false);
  const [localItems, setLocalItems] = useState<any[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const source = (data ?? []) as any[];

  useEffect(() => {
    if (!dirty) setLocalItems(source);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, dirty]);

  const items = localItems ?? source;

  const onReorder = (updates: { id: number; parentId: number | null; weight: number }[], nextItems: any[]) => {
    if (!updates.length) return;
    setLocalItems(nextItems);
    setDirty(true);
    try { form?.setValue("__dndDirty", Date.now(), { shouldDirty: true, shouldTouch: false }); } catch {}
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
        await dataProvider.update("terms", {
          id: item.id,
          data: {
            name: prev.name,
            slug: prev.slug,
            description: prev.description ?? "",
            parentId: item.parentId ?? null,
            weight: item.weight ?? 0,
          },
          previousData: prev,
        });
      }
      setDirty(false);
      try { form?.setValue("__dndDirty", undefined, { shouldDirty: false }); } catch {}
      refresh();
    } catch (e: any) {
      notify(e?.message || "Could not save order", { type: "error" });
      throw e;
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setLocalItems(source);
    setDirty(false);
    try { form?.setValue("__dndDirty", undefined, { shouldDirty: false }); } catch {}
  };

  useEffect(() => {
    if (!orderCtx) return;
    orderCtx.register("terms", { hasPending: dirty, saving, save: saveOrder, discard });
    return () => orderCtx.unregister("terms");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCtx, dirty, saving, items, source]);

  if (isPending) return <div style={{ fontSize: 13, color: "#6b7280" }}>Loading…</div>;
  if (items.length === 0) return <div style={{ fontSize: 13, color: "#6b7280" }}>No terms.</div>;
  return (
    <div>
      {dirty ? <div style={{ fontSize: 12, color: "#92400e", marginBottom: 6 }}>Order changed. Save to apply.</div> : null}
      <SortableTree
        items={items as TreeFlatItem[]}
        onReorder={onReorder}
        onRowClick={(item) => navigate(`/terms/${item.id}`)}
        renderLabel={(item) => (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(200px, 2fr) 1fr 80px", gap: 8, alignItems: "center" }}>
            <div style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(item as any).name}</div>
            <div style={{ color: "#4b5563", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(item as any).slug}</div>
            <div style={{ color: "#4b5563" }}>{item.weight ?? 0}</div>
          </div>
        )}
        emptyText="No terms."
        disabled={saving}
      />
    </div>
  );
};

const TaxonomyTerms = () => (
  <ReferenceManyField label="Terms" reference="terms" target="taxonomyId" perPage={1000} sort={{ field: "weight", order: "ASC" }}>
    <div style={{ marginTop: 8 }}>
      <TopToolbar sx={{ justifyContent: "flex-start", minHeight: 0, p: 0, mb: 1 }}>
        <AddTermButton />
      </TopToolbar>
      <TermsTree />
    </div>
  </ReferenceManyField>
);

const TaxonomyTermsOrGallery = () => {
  const record = useRecordContext();
  if (record?.slug === "gallery") {
    return <GalleryFoldersManager />;
  }
  return <TaxonomyTerms />;
};

export const TaxonomyEdit = () => (
  <Edit actions={<DetailActions />}>
    <OrderSaveProvider>
      <SimpleForm toolbar={<OrderAwareToolbar />} warnWhenUnsavedChanges={false}>
        <TextInput source="name" required />
        <SlugInput sourceField="name" />
        <TextInput source="entityTypes" />
        <TextInput source="description" multiline />
        <TaxonomyTermsOrGallery />
      </SimpleForm>
    </OrderSaveProvider>
  </Edit>
);

export const TermList = () => (
  <List>
    <Datagrid rowClick="edit">
      <TextField source="id" />
      <TextField source="name" />
      <TextField source="slug" />
      <ReferenceField source="taxonomyId" reference="taxonomies" label="Taxonomy">
        <TextField source="name" />
      </ReferenceField>
      <ReferenceField source="parentId" reference="terms" label="Parent" emptyText="—">
        <TextField source="name" />
      </ReferenceField>
      <NumberField source="weight" />
    </Datagrid>
  </List>
);
const TermFormFields = ({ fixedTaxonomyId }: { fixedTaxonomyId?: number }) => {
  const record = useRecordContext();
  const taxonomyId = fixedTaxonomyId ?? record?.taxonomyId;
  return (
    <>
      <ReferenceInput source="taxonomyId" reference="taxonomies">
        <SelectInput optionText="name" required readOnly={fixedTaxonomyId != null} helperText={fixedTaxonomyId != null ? "Set by taxonomy context" : undefined} />
      </ReferenceInput>
      <TextInput source="name" required />
      <SlugInput sourceField="name" />
      <ReferenceInput source="parentId" reference="terms" filter={taxonomyId ? { taxonomyId } : undefined}>
        <SelectInput optionText="name" />
      </ReferenceInput>
      <NumberInput source="weight" defaultValue={0} />
      <TextInput source="description" multiline />
    </>
  );
};
const TermCreateToolbar = ({ fixedTaxonomyId }: { fixedTaxonomyId?: number }) => {
  const redirect = useRedirect();
  const notify = useNotify();
  return (
    <Toolbar sx={{ gap: 1, flexWrap: "wrap" }}>
      <SaveButton />
      {fixedTaxonomyId != null ? (
        <SaveButton
          type="button"
          label="Save and add another"
          variant="outlined"
          mutationOptions={{
            onSuccess: () => {
              notify("Term created");
              redirect(`/terms/create?taxonomyId=${encodeURIComponent(String(fixedTaxonomyId))}&refresh=${Date.now()}`);
            },
          }}
        />
      ) : null}
      {fixedTaxonomyId != null ? (
        <Button
          label="Back to taxonomy"
          onClick={() => redirect("edit", "taxonomies", fixedTaxonomyId)}
        />
      ) : null}
    </Toolbar>
  );
};

export const TermCreate = () => {
  const [searchParams] = useSearchParams();
  const raw = searchParams.get("taxonomyId");
  const fixedTaxonomyId = raw != null && raw !== "" && Number.isSafeInteger(Number(raw)) ? Number(raw) : undefined;
  return (
    <Create redirect={fixedTaxonomyId != null ? () => `/taxonomies/${fixedTaxonomyId}` : "edit"} actions={<DetailActions />}>
      <SimpleForm
        defaultValues={fixedTaxonomyId != null ? { taxonomyId: fixedTaxonomyId } : undefined}
        toolbar={<TermCreateToolbar fixedTaxonomyId={fixedTaxonomyId} />}
      >
        <TermFormFields fixedTaxonomyId={fixedTaxonomyId} />
      </SimpleForm>
    </Create>
  );
};

export const TermEdit = () => {
  const record = useRecordContext();
  const redirect = useRedirect();
  const toolbar = (
    <Toolbar sx={{ gap: 1, flexWrap: "wrap" }}>
      <SaveButton />
      {record?.taxonomyId != null ? (
        <Button label="Back to taxonomy" onClick={() => redirect("edit", "taxonomies", record.taxonomyId)} />
      ) : null}
    </Toolbar>
  );
  return (
    <Edit actions={<DetailActions />}>
      <SimpleForm toolbar={toolbar}>
        <TermFormFields />
      </SimpleForm>
    </Edit>
  );
};

export const MenuList = () => (
  <List>
    <Datagrid rowClick="edit">
      <TextField source="id" />
      <TextField source="name" />
      <TextField source="slug" />
      <TextField source="description" />
    </Datagrid>
  </List>
);
export const MenuCreate = () => (
  <Create actions={<DetailActions />}>
    <SimpleForm>
      <TextInput source="name" required />
      <SlugInput sourceField="name" />
      <TextInput source="description" multiline />
    </SimpleForm>
  </Create>
);
const MenuItemsTree = () => {
  const { data, isPending } = useListContext();
  const dataProvider = useDataProvider();
  const navigate = useNavigate();
  const notify = useNotify();
  const refresh = useRefresh();
  const form = useFormContext();
  const orderCtx = useOrderSaveActions();
  const [saving, setSaving] = useState(false);
  const [localItems, setLocalItems] = useState<any[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const source = (data ?? []) as any[];

  useEffect(() => {
    if (!dirty) setLocalItems(source);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, dirty]);

  const items = localItems ?? source;

  const onReorder = (updates: { id: number; parentId: number | null; weight: number }[], nextItems: any[]) => {
    if (!updates.length) return;
    setLocalItems(nextItems);
    setDirty(true);
    try { form?.setValue("__dndDirty", Date.now(), { shouldDirty: true, shouldTouch: false }); } catch {}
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
        await dataProvider.update("menu-items", {
          id: item.id,
          data: {
            menuId: prev.menuId,
            parentId: item.parentId ?? null,
            label: prev.label,
            type: prev.type,
            url: prev.url ?? "",
            entryType: prev.entryType ?? null,
            entryId: prev.entryId ?? null,
            termId: prev.termId ?? null,
            weight: item.weight ?? 0,
            newTab: !!prev.newTab,
          },
          previousData: prev,
        });
      }
      setDirty(false);
      try { form?.setValue("__dndDirty", undefined, { shouldDirty: false }); } catch {}
      refresh();
    } catch (e: any) {
      notify(e?.message || "Could not save order", { type: "error" });
      throw e;
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setLocalItems(source);
    setDirty(false);
    try { form?.setValue("__dndDirty", undefined, { shouldDirty: false }); } catch {}
  };

  useEffect(() => {
    if (!orderCtx) return;
    orderCtx.register("menu-items", { hasPending: dirty, saving, save: saveOrder, discard });
    return () => orderCtx.unregister("menu-items");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCtx, dirty, saving, items, source]);

  if (isPending) return <div style={{ fontSize: 13, color: "#6b7280" }}>Loading…</div>;
  if (items.length === 0) return <div style={{ fontSize: 13, color: "#6b7280" }}>No menu items.</div>;
  return (
    <div>
      {dirty ? <div style={{ fontSize: 12, color: "#92400e", marginBottom: 6 }}>Order changed. Save to apply.</div> : null}
      <SortableTree
        items={items as TreeFlatItem[]}
        onReorder={onReorder}
        onRowClick={(item) => navigate(`/menu-items/${item.id}`)}
        renderLabel={(item) => (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 2fr) 120px 1fr 70px", gap: 8, alignItems: "center" }}>
            <div style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(item as any).label}</div>
            <div style={{ color: "#4b5563" }}>{(item as any).type}</div>
            <div style={{ color: "#4b5563", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(item as any).url || ""}</div>
            <div style={{ color: "#4b5563" }}>{item.weight ?? 0}</div>
          </div>
        )}
        emptyText="No menu items."
        disabled={saving}
      />
    </div>
  );
};

const AddMenuItemButton = () => {
  const menu = useRecordContext();
  const navigate = useNavigate();
  const id = menu?.id;
  return (
    <Button
      label="Add item"
      onClick={() => {
        if (id != null) navigate(`/menu-items/create?menuId=${encodeURIComponent(String(id))}`);
      }}
    />
  );
};


const OrderAwareToolbar = () => {
  const orderCtx = useOrderSaveContext();
  const { save, saving } = useSaveContext();
  const { isDirty } = useFormState();
  const { handleSubmit } = useFormContext();
  const orderPending = !!orderCtx?.hasPending;
  const orderSaving = !!orderCtx?.saving;
  const disabled = (!isDirty && !orderPending) || !!saving || orderSaving;

  const onClick = handleSubmit(async (values) => {
    if (orderPending && orderCtx) {
      await orderCtx.saveAll();
    }
    const { __dndDirty, ...rest } = (values || {}) as any;
    if (save) await save(rest);
  });

  return (
    <Toolbar sx={{ gap: 1, flexWrap: "wrap" }}>
      <SaveButton disabled={disabled} onClick={onClick} type="button" alwaysEnable={orderPending} />
      {orderPending ? <span style={{ fontSize: 12, color: "#92400e", alignSelf: "center" }}>Order changed</span> : null}
    </Toolbar>
  );
};

export const MenuEdit = () => (
  <Edit actions={<DetailActions />}>
    <OrderSaveProvider>
      <SimpleForm toolbar={<OrderAwareToolbar />} warnWhenUnsavedChanges={false}>
        <TextInput source="name" required />
        <SlugInput sourceField="name" />
        <TextInput source="description" multiline />
        <ReferenceManyField label="Menu items" reference="menu-items" target="menuId" perPage={1000} sort={{ field: "weight", order: "ASC" }}>
          <div style={{ marginTop: 8 }}>
            <TopToolbar sx={{ justifyContent: "flex-start", minHeight: 0, p: 0, mb: 1 }}>
              <AddMenuItemButton />
            </TopToolbar>
            <MenuItemsTree />
          </div>
        </ReferenceManyField>
      </SimpleForm>
    </OrderSaveProvider>
  </Edit>
);

export const MenuItemList = () => (
  <List>
    <Datagrid rowClick="edit">
      <TextField source="id" />
      <TextField source="label" />
      <TextField source="type" />
      <ReferenceField source="menuId" reference="menus" label="Menu">
        <TextField source="name" />
      </ReferenceField>
      <ReferenceField source="parentId" reference="menu-items" label="Parent" emptyText="—">
        <TextField source="label" />
      </ReferenceField>
      <NumberField source="weight" />
      <BooleanField source="newTab" />
    </Datagrid>
  </List>
);
const MenuItemEntryPicker = ({ entryType }: { entryType: string }) => {
  const type = entryType === "post" ? "post" : "page";
  const reference = type === "post" ? "posts" : "pages";
  return (
    <ReferenceInput key={reference} source="entryId" reference={reference} label={type === "post" ? "Post" : "Page"}>
      <SelectInput optionText="title" helperText={`Select the ${type} to link to`} />
    </ReferenceInput>
  );
};

const MenuItemFormFields = ({ fixedMenuId }: { fixedMenuId?: number }) => {
  const record = useRecordContext();
  const menuId = fixedMenuId ?? record?.menuId;
  const rawType = (useWatch({ name: "type" }) as string | undefined) ?? String((record as any)?.type ?? "custom");
  // Normalize legacy "page" type to "entry" for the form UI
  const type = rawType === "page" ? "entry" : rawType;
  const watchedEntryType = useWatch({ name: "entryType" }) as string | undefined;
  const recordEntryType = (record as any)?.entryType ?? (rawType === "page" ? "page" : undefined);
  const entryType = (watchedEntryType ?? recordEntryType ?? "page") || "page";
  const { setValue, getValues } = useFormContext();

  useEffect(() => {
    // Normalize legacy "page" items for editing
    const currentType = getValues("type");
    if (currentType === "page") {
      setValue("type", "entry", { shouldDirty: false });
      if (!getValues("entryType")) setValue("entryType", "page", { shouldDirty: false });
    }
  }, [getValues, setValue]);

  useEffect(() => {
    if (type === "entry" && !watchedEntryType && !recordEntryType) {
      setValue("entryType", "page", { shouldDirty: false });
    }
  }, [type, watchedEntryType, recordEntryType, setValue]);

  return (
    <>
      <ReferenceInput source="menuId" reference="menus">
        <SelectInput optionText="name" required readOnly={fixedMenuId != null} helperText={fixedMenuId != null ? "Set by menu context" : undefined} />
      </ReferenceInput>
      <TextInput source="label" required fullWidth />
      <SelectInput
        source="type"
        label="Link type"
        choices={[
          { id: "custom", name: "Custom URL" },
          { id: "entry", name: "Page or post" },
          { id: "term", name: "Term" },
        ]}
        defaultValue="custom"
        required
      />

      {type === "custom" ? (
        <TextInput source="url" label="URL" fullWidth helperText="External URL or site path (e.g. /contact)" />
      ) : null}

      {type === "entry" ? (
        <>
          <SelectInput
            source="entryType"
            label="Content type"
            choices={[
              { id: "page", name: "Page" },
              { id: "post", name: "Post" },
            ]}
            defaultValue="page"
          />
          <MenuItemEntryPicker entryType={entryType} />
        </>
      ) : null}

      {type === "term" ? (
        <ReferenceInput source="termId" reference="terms" label="Term">
          <SelectInput optionText="name" helperText="Select the term to link to" />
        </ReferenceInput>
      ) : null}

      <ReferenceInput source="parentId" reference="menu-items" filter={menuId ? { menuId } : undefined}>
        <SelectInput optionText="label" label="Parent item" helperText="Optional — nest under another menu item" />
      </ReferenceInput>
      <NumberInput source="weight" defaultValue={0} helperText="Lower values appear first" />
      <BooleanInput source="newTab" label="Open in new tab" />
    </>
  );
};
export const MenuItemCreate = () => {
  const [searchParams] = useSearchParams();
  const raw = searchParams.get("menuId");
  const fixedMenuId = raw != null && raw !== "" && Number.isSafeInteger(Number(raw)) ? Number(raw) : undefined;
  return (
    <Create redirect="edit" actions={<DetailActions />}>
      <SimpleForm defaultValues={fixedMenuId != null ? { menuId: fixedMenuId } : undefined}>
        <MenuItemFormFields fixedMenuId={fixedMenuId} />
      </SimpleForm>
    </Create>
  );
};
export const MenuItemEdit = () => (
  <Edit actions={<DetailActions />}>
    <SimpleForm>
      <MenuItemFormFields />
    </SimpleForm>
  </Edit>
);

export const SettingsEdit = () => (
  <Edit id="global" resource="settings" title="Settings" mutationMode="pessimistic" redirect={false}>
    <SimpleForm toolbar={false}>
      <Toolbar sx={{ background: "transparent", p: 0, mb: 2, minHeight: 0 }}>
        <SaveButton />
      </Toolbar>
      <TextInput source="siteName" label="Website name" required fullWidth />
      <ArrayInput source="entries" label="Key-value settings">
        <SimpleFormIterator inline>
          <TextInput source="key" label="Key" helperText="a-z, A-Z, 0-9, _, ., -" />
          <TextInput source="value" label="Value" />
        </SimpleFormIterator>
      </ArrayInput>
    </SimpleForm>
  </Edit>
);

export const UserList = () => (
  <List>
    <Datagrid rowClick="edit">
      <TextField source="id" />
      <TextField source="name" />
      <TextField source="email" />
      <TextField source="role" />
      <BooleanField source="banned" />
      <DateField source="createdAt" showTime />
    </Datagrid>
  </List>
);

export const UserEdit = () => (
  <Edit actions={<DetailActions />}>
    <SimpleForm>
      <TextInput source="id" disabled />
      <TextInput source="name" />
      <TextInput source="email" />
      <SelectInput
        source="role"
        choices={[
          { id: "user", name: "user" },
          { id: "editor", name: "editor" },
          { id: "admin", name: "admin" },
        ]}
      />
      <BooleanInput source="banned" />
      <TextInput source="banReason" />
    </SimpleForm>
  </Edit>
);

export const UserCreate = () => (
  <Create actions={<DetailActions />}>
    <SimpleForm>
      <TextInput source="name" required />
      <TextInput source="email" required />
      <TextInput source="password" type="password" />
      <SelectInput
        source="role"
        defaultValue="user"
        choices={[
          { id: "user", name: "user" },
          { id: "editor", name: "editor" },
          { id: "admin", name: "admin" },
        ]}
      />
    </SimpleForm>
  </Create>
);
