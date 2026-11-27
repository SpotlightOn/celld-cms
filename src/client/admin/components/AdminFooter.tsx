import { usePermissions } from "react-admin";
import { Link } from "react-router-dom";

const linkStyle: React.CSSProperties = {
  color: "#d1d5db",
  textDecoration: "none",
};

export const AdminFooter = () => {
  const { permissions } = usePermissions();
  const host = typeof window !== "undefined" ? window.location.host : "";
  const environment = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "dev" : "live";

  return (
    <footer
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 1200,
        boxSizing: "border-box",
        height: "var(--admin-footer-height)",
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "0 16px",
        background: "#1e1e1e",
        color: "#9ca3af",
        fontSize: 12,
      }}
    >
      <span style={{ color: "#e5e7eb" }}>celld-homo v{__APP_VERSION__}</span>
      <span>
        {environment} · {host}
      </span>
      <nav style={{ marginLeft: "auto", display: "flex", gap: 16 }} aria-label="Admin shortcuts">
        <a href="/" style={linkStyle}>
          View site
        </a>
        <Link to="/account" style={linkStyle}>
          Profile
        </Link>
        {permissions?.isAdmin ? (
          <Link to="/settings" style={linkStyle}>
            Settings
          </Link>
        ) : null}
      </nav>
    </footer>
  );
};
