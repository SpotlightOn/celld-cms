import { useEffect, useMemo, useState } from "react";
import { useInput } from "react-admin";

type Term = { id: number; taxonomyId: number; name: string; slug: string; parentId: number | null; weight: number };
type TermNode = Term & { children: TermNode[] };

function slugify(value: string): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildTree(terms: Term[]): TermNode[] {
  const byId = new Map<number, TermNode>();
  for (const t of terms) byId.set(t.id, { ...t, children: [] });
  const roots: TermNode[] = [];
  for (const node of byId.values()) {
    if (node.parentId != null && byId.has(node.parentId)) byId.get(node.parentId)!.children.push(node);
    else roots.push(node);
  }
  const sortNodes = (nodes: TermNode[]) => {
    nodes.sort((a, b) => a.weight - b.weight || a.name.localeCompare(b.name));
    nodes.forEach((n) => sortNodes(n.children));
  };
  sortNodes(roots);
  return roots;
}

function TreeNodes({
  nodes,
  selected,
  onToggle,
  depth = 0,
}: {
  nodes: TermNode[];
  selected: Set<number>;
  onToggle: (id: number) => void;
  depth?: number;
}) {
  return (
    <>
      {nodes.map((node) => (
        <div key={node.id}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, paddingLeft: depth * 16, paddingTop: 2, paddingBottom: 2, cursor: "pointer", fontSize: 14 }}>
            <input type="checkbox" checked={selected.has(node.id)} onChange={() => onToggle(node.id)} />
            <span>{node.name}</span>
          </label>
          {node.children.length > 0 ? <TreeNodes nodes={node.children} selected={selected} onToggle={onToggle} depth={depth + 1} /> : null}
        </div>
      ))}
    </>
  );
}

async function fetchJson(url: string, init?: RequestInit) {
  const res = await fetch(url, { credentials: "include", ...init });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error((json && (json.error || json.message)) || `Request failed (${res.status})`);
  return json;
}

export interface TaxonomyTermsFieldProps {
  taxonomyId?: number;
  taxonomySlug?: string;
  value: number[];
  onChange: (ids: number[]) => void;
  label?: string;
  allowCreate?: boolean;
  /** Show "No taxonomy" instead of nothing when not found. */
  showEmptyState?: boolean;
}

export function TaxonomyTermsField({
  taxonomyId,
  taxonomySlug,
  value,
  onChange,
  label = "Terms",
  allowCreate = true,
  showEmptyState = true,
}: TaxonomyTermsFieldProps) {
  const [resolvedTaxId, setResolvedTaxId] = useState<number | null>(taxonomyId ?? null);
  const [taxName, setTaxName] = useState<string>("");
  const [terms, setTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selected = useMemo(() => new Set((value ?? []).map(Number).filter(Number.isSafeInteger)), [value]);

  const load = async (opts?: { keepSelection?: boolean }) => {
    setError(null);
    try {
      let tid = taxonomyId ?? null;
      let name = "";
      if (tid == null && taxonomySlug) {
        const tRes = await fetchJson(
          `/api/taxonomies?range=${encodeURIComponent("[0,9]")}&sort=${encodeURIComponent('["name","ASC"]')}&filter=${encodeURIComponent(JSON.stringify({ slug: taxonomySlug }))}`,
        );
        const rows = Array.isArray(tRes) ? tRes : tRes?.data ?? [];
        const found = rows[0];
        if (found) {
          tid = Number(found.id);
          name = String(found.name ?? taxonomySlug);
        }
      } else if (tid != null) {
        try {
          const t = await fetchJson(`/api/taxonomies/${encodeURIComponent(String(tid))}`);
          name = String((t && (t.name ?? t.data?.name)) ?? "");
        } catch {
          name = "";
        }
      }
      setResolvedTaxId(tid);
      setTaxName(name || taxonomySlug || "Terms");
      if (tid == null) {
        setTerms([]);
        return;
      }
      const res = await fetchJson(
        `/api/terms?range=${encodeURIComponent("[0,499]")}&sort=${encodeURIComponent('["weight","ASC"]')}&filter=${encodeURIComponent(JSON.stringify({ taxonomyId: tid }))}`,
      );
      const rows = (Array.isArray(res) ? res : res?.data ?? []) as any[];
      setTerms(
        rows.map((t) => ({
          id: Number(t.id),
          taxonomyId: Number(t.taxonomyId ?? t.taxonomy_id ?? tid),
          name: String(t.name ?? ""),
          slug: String(t.slug ?? ""),
          parentId: t.parentId == null || t.parentId === "" ? null : Number(t.parentId ?? t.parent_id),
          weight: Number(t.weight ?? 0),
        })),
      );
    } catch (e: any) {
      setError(e?.message || "Could not load terms");
      setTerms([]);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      await load();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxonomyId, taxonomySlug]);

  const toggle = (id: number) => {
    const next = new Set(value ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };

  const create = async () => {
    const name = newName.trim();
    if (!name || resolvedTaxId == null) return;
    setCreating(true);
    setError(null);
    try {
      const created = await fetchJson("/api/terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taxonomyId: resolvedTaxId, name, slug: slugify(name), description: "", parentId: null, weight: 0 }),
      });
      const newId = Number(created?.id ?? created?.data?.id);
      setNewName("");
      await load();
      if (Number.isSafeInteger(newId)) {
        onChange([...(value ?? []), newId]);
      }
    } catch (e: any) {
      setError(e?.message || "Could not create term");
    } finally {
      setCreating(false);
    }
  };

  const tree = useMemo(() => buildTree(terms), [terms]);

  if (!loading && resolvedTaxId == null) {
    if (!showEmptyState) return null;
    return (
      <div style={{ display: "grid", gap: 6 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>{label}</div>
        <div style={{ fontSize: 13, color: "#6b7280" }}>No taxonomy found.</div>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>{label || taxName || "Terms"}</div>
      <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 8, background: "#fff" }}>
        {loading ? (
          <div style={{ fontSize: 13, color: "#6b7280" }}>Loading…</div>
        ) : terms.length === 0 ? (
          <div style={{ fontSize: 13, color: "#6b7280", marginBottom: allowCreate ? 8 : 0 }}>No terms.</div>
        ) : (
          <div style={{ maxHeight: 220, overflow: "auto", marginBottom: allowCreate ? 8 : 0 }}>
            <TreeNodes nodes={tree} selected={selected} onToggle={toggle} />
          </div>
        )}
        {allowCreate && resolvedTaxId != null ? (
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void create();
                }
              }}
              placeholder="New term"
              style={{ flex: 1, minWidth: 0, padding: "6px 8px", border: "1px solid #d0d7de", borderRadius: 6, fontSize: 13 }}
              disabled={creating}
            />
            <button
              type="button"
              onClick={() => void create()}
              disabled={creating || !newName.trim()}
              style={{ padding: "6px 10px", border: "1px solid #d0d7de", borderRadius: 6, background: "#fff", cursor: creating || !newName.trim() ? "default" : "pointer", fontSize: 13 }}
            >
              {creating ? "Adding…" : "Add"}
            </button>
          </div>
        ) : null}
        {error ? <div style={{ marginTop: 6, fontSize: 12, color: "#b42318" }}>{error}</div> : null}
      </div>
    </div>
  );
}

export function TaxonomyTermsInput(props: { source?: string; taxonomyId?: number; taxonomySlug?: string; label?: string; allowCreate?: boolean }) {
  const { field } = useInput({ source: props.source ?? "termIds" });
  const value = Array.isArray(field.value) ? field.value.map((v: any) => Number(v)).filter(Number.isSafeInteger) : [];
  return (
    <TaxonomyTermsField
      taxonomyId={props.taxonomyId}
      taxonomySlug={props.taxonomySlug}
      value={value}
      onChange={field.onChange}
      label={props.label}
      allowCreate={props.allowCreate}
      showEmptyState
    />
  );
}
