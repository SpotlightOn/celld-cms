import { useEffect } from "react";
import { Title, useGetList, useRedirect } from "react-admin";

function Widget({ title, children }: { title: string; children: any }) {
  return (
    <section
      className="dashboard-widget RaCard-root"
      style={{
        background: "#fff",
        border: "1px solid #e5e7eb",
        borderRadius: 4,
        minWidth: 260,
        minHeight: 180,
        resize: "both",
        overflow: "auto",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
      }}
    >
      <div style={{ padding: "16px 16px 0", fontSize: 16, fontWeight: 600 }}>{title}</div>
      <div style={{ padding: 16, flex: 1, minHeight: 0, overflow: "auto" }}>{children}</div>
    </section>
  );
}

function RecentPagesWidget() {
  const redirect = useRedirect();
  const { data, isPending } = useGetList("pages", {
    pagination: { page: 1, perPage: 6 },
    sort: { field: "modifiedAt", order: "DESC" },
    filter: {},
  });
  if (isPending) return <div>Loading…</div>;
  const pages = data ?? [];
  if (pages.length === 0) return <div style={{ color: "#6b7280" }}>No pages yet.</div>;
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
      {pages.map((page: any) => (
        <li key={page.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
          <button
            type="button"
            onClick={() => redirect("edit", "pages", page.id)}
            style={{ background: "none", border: 0, padding: 0, color: "#2563eb", cursor: "pointer", textAlign: "left" }}
          >
            {page.title || "(untitled)"}
          </button>
          <span style={{ fontSize: 12, color: "#6b7280", whiteSpace: "nowrap" }}>
            {page.modifiedAt ? new Date(page.modifiedAt).toLocaleString() : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

function StatsWidget() {
  const stats = [
    { label: "Visits (7d)", value: "1,284" },
    { label: "Unique visitors", value: "842" },
    { label: "Avg. time", value: "2m 14s" },
    { label: "Bounce rate", value: "38%" },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 12 }}>
      {stats.map((s) => (
        <div key={s.label} style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 6, padding: 12 }}>
          <div style={{ fontSize: 12, color: "#6b7280" }}>{s.label}</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{s.value}</div>
        </div>
      ))}
      <div style={{ gridColumn: "1 / -1", fontSize: 12, color: "#9ca3af" }}>Demo data</div>
    </div>
  );
}

function QuickLinksWidget() {
  const redirect = useRedirect();
  const links: Array<{ label: string; to: () => void }> = [
    { label: "New page", to: () => redirect("create", "pages") },
    { label: "Pages", to: () => redirect("list", "pages") },
    { label: "Media library", to: () => redirect("list", "media") },
    { label: "Menus", to: () => redirect("list", "menus") },
    { label: "Taxonomies", to: () => redirect("list", "taxonomies") },
  ];
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {links.map((l) => (
        <button
          key={l.label}
          type="button"
          onClick={l.to}
          style={{ padding: "8px 12px", border: "1px solid #d0d7de", borderRadius: 6, background: "#fff", cursor: "pointer" }}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

function ContentOverviewWidget() {
  const { total: pagesTotal } = useGetList("pages", { pagination: { page: 1, perPage: 1 }, sort: { field: "id", order: "ASC" }, filter: {} }, { enabled: true });
  const { total: mediaTotal } = useGetList("media", { pagination: { page: 1, perPage: 1 }, sort: { field: "id", order: "ASC" }, filter: {} }, { enabled: true });
  const items = [
    { label: "Pages", value: pagesTotal ?? "—" },
    { label: "Media files", value: mediaTotal ?? "—" },
    { label: "Drafts", value: "—" },
    { label: "Comments", value: "0 (demo)" },
  ];
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {items.map((i) => (
        <div key={i.label} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "6px 0", borderBottom: "1px solid #f3f4f6" }}>
          <span>{i.label}</span>
          <strong>{String(i.value)}</strong>
        </div>
      ))}
    </div>
  );
}

export function Dashboard() {
  useEffect(() => {
    document.title = "Dashboard | Admin";
  }, []);

  return (
    <div style={{ padding: 24 }}>
      <Title title="Dashboard" />
      <h1 style={{ margin: "0 0 16px", fontSize: 24 }}>Dashboard</h1>
      <div
        className="dashboard-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: 16,
          alignItems: "start",
        }}
      >
        <Widget title="Recently edited pages">
          <RecentPagesWidget />
        </Widget>
        <Widget title="Statistics">
          <StatsWidget />
        </Widget>
        <Widget title="Quick links">
          <QuickLinksWidget />
        </Widget>
        <Widget title="Content overview">
          <ContentOverviewWidget />
        </Widget>
      </div>
    </div>
  );
}
