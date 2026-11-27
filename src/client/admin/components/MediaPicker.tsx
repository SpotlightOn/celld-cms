import { useEffect, useMemo, useState } from "react";

export type MediaItem = { id: string; url: string; filename?: string; alt?: string; mime?: string | null };

function isImageItem(item: MediaItem): boolean {
  const name = String(item.filename || item.url || "").toLowerCase();
  const mime = String(item.mime || "").toLowerCase();
  return mime.startsWith("image/") || /\.(png|jpe?g|gif|webp|avif|svg|bmp|jxl)$/i.test(name);
}

type MediaPickerProps = {
  value?: string;
  onChange: (v: string) => void;
  label?: string;
  mode?: "url" | "id";
  variant?: "field" | "thumbnail";
  placeholder?: string;
};

function MediaDialog({
  open,
  value,
  mode,
  onClose,
  onSelect,
}: {
  open: boolean;
  value: string;
  mode: "url" | "id";
  onClose: () => void;
  onSelect: (item: MediaItem) => void;
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    const filter = query.trim() ? `&filter=${encodeURIComponent(JSON.stringify({ q: query.trim() }))}` : "";
    fetch(`/api/media?range=${encodeURIComponent("[0,49]")}&sort=${encodeURIComponent('["uploadedAt","DESC"]')}${filter}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((json) => {
        if (cancelled) return;
        const data = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
        setItems(data.filter((i: any) => i?.url));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, query]);

  const images = useMemo(() => items.filter(isImageItem), [items]);
  if (!open) return null;
  const selectedValue = (item: MediaItem) => (mode === "id" ? item.id : item.url);

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
      onClick={onClose}
    >
      <div
        style={{ background: "#fff", borderRadius: 8, width: "min(900px, 100%)", maxHeight: "80vh", display: "flex", flexDirection: "column", overflow: "hidden" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: 12, borderBottom: "1px solid #e5e7eb", display: "flex", gap: 8, alignItems: "center" }}>
          <strong style={{ flex: 1 }}>Select image</strong>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search filename"
            style={{ padding: 6, border: "1px solid #d0d7de", borderRadius: 4, width: 220 }}
          />
          <button type="button" onClick={onClose} style={{ padding: "6px 10px", border: "1px solid #d0d7de", borderRadius: 4, background: "#fff", cursor: "pointer" }}>
            Close
          </button>
        </div>
        <div style={{ padding: 12, overflow: "auto" }}>
          {loading ? (
            <div>Loading…</div>
          ) : images.length === 0 ? (
            <div>No images found.</div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 }}>
              {images.map((item) => {
                const v = selectedValue(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                    title={item.filename || item.url}
                    style={{ border: v === value ? "2px solid #2563eb" : "1px solid #e5e7eb", borderRadius: 6, padding: 6, background: "#fff", cursor: "pointer", textAlign: "left" }}
                  >
                    <img src={item.url} alt={item.alt || ""} style={{ width: "100%", height: 100, objectFit: "cover", borderRadius: 4, background: "#f3f4f6", display: "block" }} />
                    <div style={{ fontSize: 12, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.filename || item.id}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function MediaPicker({ value = "", onChange, label, mode = "url", variant = "field", placeholder }: MediaPickerProps) {
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    if (!value) {
      setPreviewUrl("");
      return;
    }
    if (mode === "url") {
      setPreviewUrl(value);
      return;
    }
    // mode === "id": resolve media url for preview
    fetch(`/api/media/${encodeURIComponent(value)}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled) return;
        const url = json?.url || json?.data?.url || "";
        setPreviewUrl(typeof url === "string" ? url : "");
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [value, mode]);

  const onSelect = (item: MediaItem) => {
    const next = mode === "id" ? item.id : item.url;
    setPreviewUrl(item.url);
    onChange(next);
  };

  if (variant === "thumbnail") {
    return (
      <div style={{ display: "grid", gap: 6 }}>
        {label ? <div style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>{label}</div> : null}
        <div style={{ position: "relative", width: 120, height: 75 }}>
          <button
            type="button"
            onClick={() => setOpen(true)}
            title={value ? "Change featured image" : "Set featured image"}
            style={{
              width: "100%",
              height: "100%",
              border: "1px dashed #cbd5e1",
              borderRadius: 8,
              padding: 0,
              overflow: "hidden",
              background: "#f8fafc",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {previewUrl ? (
              <img src={previewUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            ) : (
              <span style={{ fontSize: 12, color: "#64748b", padding: 8, textAlign: "center" }}>{placeholder || "Set featured image"}</span>
            )}
          </button>
          {value ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setPreviewUrl("");
              }}
              aria-label="Remove featured image"
              title="Remove featured image"
              style={{
                position: "absolute",
                top: 4,
                right: 4,
                width: 22,
                height: 22,
                borderRadius: 999,
                border: "1px solid rgba(0,0,0,0.15)",
                background: "rgba(255,255,255,0.92)",
                color: "#374151",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 0,
                lineHeight: 1,
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          ) : null}
        </div>
        <MediaDialog open={open} value={value} mode={mode} onClose={() => setOpen(false)} onSelect={onSelect} />
      </div>
    );
  }

  // field variant
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {label ? <div style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>{label}</div> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <input
          type="text"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={mode === "id" ? "Media ID" : "Image URL"}
          style={{ flex: 1, padding: 6, border: "1px solid #d0d7de", borderRadius: 4 }}
        />
        <button type="button" onClick={() => setOpen(true)} style={{ padding: "6px 10px", border: "1px solid #d0d7de", borderRadius: 4, background: "#fff", cursor: "pointer" }}>
          Browse
        </button>
        {value ? (
          <button type="button" onClick={() => { onChange(""); setPreviewUrl(""); }} style={{ padding: "6px 10px", border: "1px solid #d0d7de", borderRadius: 4, background: "#fff", cursor: "pointer" }}>
            Clear
          </button>
        ) : null}
      </div>
      {previewUrl ? <img src={previewUrl} alt="" style={{ maxWidth: "100%", maxHeight: 140, objectFit: "contain", background: "#f6f8fa", borderRadius: 4 }} /> : null}
      <MediaDialog open={open} value={value} mode={mode} onClose={() => setOpen(false)} onSelect={onSelect} />
    </div>
  );
}
